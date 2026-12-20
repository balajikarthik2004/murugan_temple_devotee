import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import sirv from 'sirv'
import { createApiProxy } from './apiProxy.mjs'

if (!existsSync('dist/index.html')) {
  throw new Error('Run npm run build before starting the devotee server.')
}

const api = createApiProxy()
const frontend = sirv('dist', { single: true, etag: true, maxAge: 3600 })
const port = Number(process.env.PORT || 3000)

/**
 * Security headers for the devotee site.
 *
 * The content security policy has to leave room for exactly three outside
 * things and nothing else: Razorpay's checkout script and the frame it opens,
 * and Google Fonts. `frame-src` is what lets the payment sheet appear at all,
 * so narrowing it further would break checkout.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://checkout.razorpay.com",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "connect-src 'self' https://lumberjack.razorpay.com https://api.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://cdn.razorpay.com",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join('; ')

createServer((req, res) => {
  res.setHeader('Content-Security-Policy', CSP)
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  // Not plain `same-origin`: that severs the link between this page and the
  // popup Razorpay opens for the bank's page, so after "Success" the popup
  // cannot report back and the devotee is never returned to their booking.
  // `same-origin-allow-popups` keeps this page isolated from other sites while
  // letting the popups it opens itself talk back to it.
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()')
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains'
    )
  }
  api(req, res, () => frontend(req, res))
}).listen(port, () => console.log('Devotee site listening on port', port))
