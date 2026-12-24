/*
 * The devotee site's service worker: just enough offline support that a
 * ticket opens at the temple gate, where the signal is weakest on festival day.
 *
 * - The page itself (index.html) is network-first, falling back to the copy
 *   saved on the last visit.
 * - Built assets under /assets/ carry a content hash, so once saved they are
 *   served from the cache.
 * - A booking's status (GET /api/bookings/<uuid>) is network-first, so a live
 *   answer always wins, but the last answer seen is kept for offline. That
 *   answer holds no name, phone or email (see the backend's publicView).
 *
 * Nothing else is touched: creating a booking, payment, Razorpay, the
 * availability counts and anything on another origin always go to the network.
 */
const VERSION = 'amt-v1'
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png']
const BOOKING = /^\/api\/bookings\/[0-9a-f-]{36}$/i

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION)
    await cache.addAll(SHELL)
    // Also save the scripts and styles the current page needs, so it can start offline.
    const html = await (await cache.match('/'))?.text()
    const assets = [...new Set(html?.match(/\/assets\/[^"'\s)]+/g) ?? [])]
    await Promise.all(assets.map(url => cache.add(url).catch(() => undefined)))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key)
    await self.clients.claim()
  })())
})

async function networkFirst(request, key) {
  const cache = await caches.open(VERSION)
  try {
    const response = await fetch(request)
    if (response.ok) await cache.put(key ?? request, response.clone())
    return response
  } catch (offline) {
    const saved = await cache.match(key ?? request)
    if (saved) return saved
    throw offline
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION)
  const saved = await cache.match(request)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    // Every page of the site is index.html plus a #fragment; /new-year is the same file.
    event.respondWith(networkFirst(request, '/'))
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(cacheFirst(request))
  } else if (BOOKING.test(url.pathname)) {
    event.respondWith(networkFirst(request))
  }
})
