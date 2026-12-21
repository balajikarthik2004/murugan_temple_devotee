import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'

/**
 * Forwards the devotee site's /api/* calls to the admin service's /public/* routes.
 *
 * This site no longer keeps bookings of its own. The admin service is the one
 * system of record: it prices every booking from the catalogue, opens the
 * Razorpay order, verifies the payment and is what temple staff read in the
 * dashboard. Keeping that behind a same-origin proxy means the browser makes no
 * cross-origin request, so there is no CORS preflight to get wrong and no
 * second origin to allow-list.
 *
 * Only the routes below are forwarded. Nothing else on the admin service —
 * sign-in, users, roles, or the staff booking list with its contact details — is
 * reachable from this site.
 */

/** The only paths a devotee's browser may reach through this proxy. */
const ALLOWED = [
  { method: 'POST', pattern: /^\/api\/bookings$/, to: () => '/public/bookings' },
  {
    method: 'GET',
    pattern: /^\/api\/bookings\/([0-9a-f-]{36})$/i,
    to: (m) => `/public/bookings/${m[1]}`
  },
  {
    method: 'POST',
    pattern: /^\/api\/bookings\/([0-9a-f-]{36})\/verify$/i,
    to: (m) => `/public/bookings/${m[1]}/verify`
  },
  // The ticket card, the same picture the devotee gets on WhatsApp. The site
  // wraps it in a PDF for "Download ticket". The admin service only draws it
  // for a confirmed booking.
  {
    method: 'GET',
    pattern: /^\/api\/bookings\/([0-9a-f-]{36})\/ticket\.png$/i,
    to: (m) => `/public/bookings/${m[1]}/ticket.png`,
    image: true
  },
  // Places left per Free Darshan slot. Counts only; no booking is named.
  {
    method: 'GET',
    pattern: /^\/api\/bookings\/availability\/([a-z]{1,20})$/,
    to: (m) => `/public/bookings/availability/${m[1]}`
  }
]

const MAX_BODY = 32 * 1024

/**
 * Reads the request body, refusing anything larger than a booking could be.
 *
 * An oversized body is drained rather than cut off mid-flight: destroying the
 * socket would leave the browser with a connection error instead of the 413
 * that tells it what actually happened.
 */
function readBody(req) {
  return new Promise((resolve) => {
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > MAX_BODY) {
      req.resume()
      req.on('end', () => resolve({ ok: false, tooLarge: true }))
      return
    }

    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      size += chunk.length
      if (size > MAX_BODY) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () =>
      resolve(
        tooLarge
          ? { ok: false, tooLarge: true }
          : { ok: true, body: Buffer.concat(chunks) }
      )
    )
    req.on('error', () => resolve({ ok: false, tooLarge: false }))
  })
}

export function createApiProxy({
  env = process.env,
  // Where the devotee's address comes from. Behind a trusted edge (Vercel) the
  // socket is the edge's, so the host passes a reader for its own header.
  clientAddress = (req) => req.socket.remoteAddress || ''
} = {}) {
  const target = new URL(env.BOOKING_API_ORIGIN || 'http://localhost:8080')
  const send = (res, status, value) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    })
    res.end(JSON.stringify(value))
  }

  return async (req, res, next) => {
    const path = (req.url || '').split('?')[0]
    if (!path.startsWith('/api/')) return next()

    const route = ALLOWED.map((entry) => ({
      entry,
      match: entry.method === req.method ? entry.pattern.exec(path) : null
    })).find((candidate) => candidate.match)

    if (!route) return send(res, 404, { message: 'Endpoint not found' })

    const read = await readBody(req)
    if (!read.ok) {
      return read.tooLarge
        ? send(res, 413, { message: 'Request is too large.' })
        : send(res, 400, { message: 'Could not read the request.' })
    }
    const body = read.body

    const upstream = target.protocol === 'https:' ? httpsRequest : httpRequest
    const forwarded = clientAddress(req)
    const proxied = upstream(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port,
        path: route.entry.to(route.match),
        method: req.method,
        timeout: 15000,
        headers: {
          // A fixed, minimal set: nothing the browser sends is passed straight
          // through, so a header cannot be smuggled to the admin service.
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Accept: route.entry.image ? 'image/png' : 'application/json',
          // The admin service rate limits per client address, so it has to see
          // the devotee's address rather than this proxy's.
          'X-Forwarded-For': forwarded,
          'X-Forwarded-Proto': req.headers['x-forwarded-proto'] || 'http'
        }
      },
      (answer) => {
        // Only a PNG from the image route goes back as an image; everything
        // else, that route's errors included, is labelled JSON as before.
        const png =
          route.entry.image &&
          String(answer.headers['content-type'] || '').startsWith('image/png')
        res.writeHead(answer.statusCode || 502, {
          'Content-Type': png ? 'image/png' : 'application/json',
          'Cache-Control': 'no-store'
        })
        answer.pipe(res)
      }
    )

    proxied.on('timeout', () => proxied.destroy(new Error('upstream timeout')))
    proxied.on('error', () => {
      if (!res.headersSent) {
        send(res, 503, {
          message: 'Booking service temporarily unavailable. Please retry.'
        })
      }
    })
    proxied.end(body)
  }
}
