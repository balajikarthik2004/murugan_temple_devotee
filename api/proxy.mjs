import { createApiProxy } from '../server/apiProxy.mjs'

/**
 * Vercel entry point for the booking proxy.
 *
 * Vercel serves `dist` as static files, so `server/start.mjs` never runs there.
 * `vercel.json` rewrites `/api/bookings` and `/api/bookings/*` to this function,
 * passing the part after `/api/bookings` as `?route=`. The URL is rebuilt from
 * that and handed to the same proxy the dev server and `npm start` use, so its
 * allow-list still decides what reaches the admin service.
 *
 * Set BOOKING_API_ORIGIN in the Vercel project's environment variables.
 */
const proxy = createApiProxy({
  // Vercel sets x-real-ip itself and does not take it from the client.
  clientAddress: (req) =>
    String(req.headers['x-real-ip'] || req.socket.remoteAddress || '')
})

export default function handler(req, res) {
  const url = new URL(req.url || '/', 'http://local')
  const route = url.searchParams.get('route') || ''
  req.url = '/api/bookings' + (route ? '/' + route : '')
  return proxy(req, res, () => {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ message: 'Endpoint not found' }))
  })
}
