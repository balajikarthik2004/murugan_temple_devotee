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

createRoot(document.getElementById('root')!).render(<StrictMode><LanguageProvider><App /></LanguageProvider></StrictMode>)
