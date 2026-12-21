import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { createApiProxy } from './apiProxy.mjs'

/**
 * The proxy is the boundary between the public devotee site and the admin
 * service. These tests pin down what may cross it: the three booking calls and
 * nothing else — not the staff booking list, not sign-in, not user management.
 */

let upstream
let origin
/** Every request the admin service actually received. */
let received = []

before(async () => {
  upstream = createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      received.push({
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString()
      })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, saw: req.url }))
    })
  })
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${upstream.address().port}`
})

after(async () => {
  await new Promise((resolve) => upstream.close(resolve))
})

/** Runs one request through the proxy and returns what the browser would see. */
async function through(method, path, { body, headers = {} } = {}) {
  received = []
  const proxy = createApiProxy({ env: { BOOKING_API_ORIGIN: origin } })
  const site = createServer((req, res) => {
    proxy(req, res, () => {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ message: 'static' }))
    })
  })
  await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve))
  const port = site.address().port
  try {
    const sendsBody = method !== 'GET' && method !== 'HEAD'
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: sendsBody && body !== undefined ? JSON.stringify(body) : undefined
    })
    return {
      status: response.status,
      json: await response.json().catch(() => null),
      upstream: received
    }
  } finally {
    await new Promise((resolve) => site.close(resolve))
  }
}

const REFERENCE = randomUUID()

test('forwards creating a booking to the public route', async () => {
  const result = await through('POST', '/api/bookings', {
    body: { ticket: 'brahma', requestKey: REFERENCE }
  })
  assert.equal(result.status, 200)
  assert.equal(result.upstream.length, 1)
  assert.equal(result.upstream[0].url, '/public/bookings')
  assert.equal(result.upstream[0].method, 'POST')
  assert.deepEqual(JSON.parse(result.upstream[0].body), {
    ticket: 'brahma',
    requestKey: REFERENCE
  })
})

test('forwards reading and verifying one booking', async () => {
  const read = await through('GET', `/api/bookings/${REFERENCE}`)
  assert.equal(read.upstream[0].url, `/public/bookings/${REFERENCE}`)

  const verify = await through('POST', `/api/bookings/${REFERENCE}/verify`, {
    body: { razorpay_payment_id: 'pay_1' }
  })
  assert.equal(verify.upstream[0].url, `/public/bookings/${REFERENCE}/verify`)
})

test('forwards the ticket picture, GET only, and labels a non-image answer JSON', async () => {
  const read = await through('GET', `/api/bookings/${REFERENCE}/ticket.png`)
  assert.equal(read.upstream[0].url, `/public/bookings/${REFERENCE}/ticket.png`)
  assert.equal(read.upstream[0].headers.accept, 'image/png')
  // The stub answers JSON, so the proxy must not call it an image.
  assert.deepEqual(read.json, { ok: true, saw: `/public/bookings/${REFERENCE}/ticket.png` })

  const posted = await through('POST', `/api/bookings/${REFERENCE}/ticket.png`, { body: {} })
  assert.equal(posted.status, 404)
  assert.equal(posted.upstream.length, 0)
})

test('forwards slot availability, GET only, for a plain ticket id', async () => {
  const read = await through('GET', '/api/bookings/availability/free')
  assert.equal(read.upstream[0].url, '/public/bookings/availability/free')

  for (const [method, path] of [
    ['POST', '/api/bookings/availability/free'],
    ['GET', '/api/bookings/availability/../../bookings'],
    ['GET', '/api/bookings/availability/free/extra'],
    ['GET', '/api/bookings/availability/']
  ]) {
    const answer = await through(method, path, method === 'POST' ? { body: {} } : {})
    assert.equal(answer.status, 404, `${method} ${path}`)
    assert.equal(answer.upstream.length, 0, `${method} ${path}`)
  }
})

test('refuses every staff and auth route', async () => {
  const forbidden = [
    ['GET', '/api/bookings'],
    ['POST', '/api/auth/login'],
    ['GET', '/api/users'],
    ['GET', '/api/roles'],
    ['GET', '/api/permissions'],
    ['POST', '/api/pubsub/publish'],
    ['PUT', `/api/bookings/${REFERENCE}/status`],
    ['DELETE', `/api/bookings/${REFERENCE}`]
  ]
  for (const [method, path] of forbidden) {
    const result = await through(method, path, { body: {} })
    assert.equal(result.status, 404, `${method} ${path} should not be proxied`)
    assert.equal(
      result.upstream.length,
      0,
      `${method} ${path} reached the admin service`
    )
  }
})

test('refuses a path that only looks like a booking reference', async () => {
  for (const path of [
    '/api/bookings/not-a-uuid',
    '/api/bookings/../users',
    `/api/bookings/${REFERENCE}/../../users`,
    `/api/bookings/${REFERENCE}x`
  ]) {
    const result = await through('GET', path)
    assert.equal(result.upstream.length, 0, `${path} reached the admin service`)
  }
})

test('does not pass the browser\'s own headers through', async () => {
  const result = await through('POST', '/api/bookings', {
    body: { ticket: 'general' },
    headers: {
      Authorization: 'Bearer stolen-token',
      Cookie: 'session=secret',
      'X-Forwarded-For': '10.0.0.1'
    }
  })
  const sent = result.upstream[0].headers
  assert.equal(sent.authorization, undefined)
  assert.equal(sent.cookie, undefined)
  // The proxy sets this itself, from the real socket, so a client cannot
  // claim a fresh address and walk around the service's rate limits.
  assert.notEqual(sent['x-forwarded-for'], '10.0.0.1')
})

test('refuses a body larger than a booking could ever be', async () => {
  const result = await through('POST', '/api/bookings', {
    body: { ticket: 'general', padding: 'x'.repeat(40 * 1024) }
  })
  assert.equal(result.status, 413)
  assert.equal(result.upstream.length, 0)
})

test('reports a dead admin service as 503 rather than hanging', async () => {
  const proxy = createApiProxy({
    env: { BOOKING_API_ORIGIN: 'http://127.0.0.1:1' }
  })
  const site = createServer((req, res) => proxy(req, res, () => res.end()))
  await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve))
  try {
    const response = await fetch(
      `http://127.0.0.1:${site.address().port}/api/bookings`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      }
    )
    assert.equal(response.status, 503)
  } finally {
    await new Promise((resolve) => site.close(resolve))
  }
})

test('leaves anything that is not /api/ to the static site', async () => {
  const result = await through('GET', '/index.html')
  assert.equal(result.json.message, 'static')
  assert.equal(result.upstream.length, 0)
})
