import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LanguageProvider } from './Language'
import App from './App'
import './styles.css'

// Preserve published booking links and payment-link return URLs.
const oldPath = location.pathname.replace(/\/$/, '')
if (oldPath === '/book/event' || oldPath === '/book/darshan') {
  const slot = new URLSearchParams(location.search).get('slot')
  const suffix = oldPath.endsWith('darshan') && slot ? '/' + encodeURIComponent(slot) : ''
  history.replaceState(null, '', '/#' + oldPath.slice(1) + suffix)
} else if (oldPath.startsWith('/booking/')) {
  history.replaceState(null, '', '/#' + oldPath.slice(1))
}

// Keeps the page and any ticket already opened usable without signal at the
// temple (see public/sw.js). Production only: in development it would cache
// Vite's modules and serve stale code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* optional */ }) })
}

createRoot(document.getElementById('root')!).render(<StrictMode><LanguageProvider><App /></LanguageProvider></StrictMode>)
