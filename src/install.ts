import { useEffect, useState } from 'react'

/**
 * "Add to home screen", offered from the ticket.
 *
 * Chrome on Android fires `beforeinstallprompt` once the site qualifies
 * (manifest + service worker). It is held here so the ticket screen can show
 * its own button at the moment it is useful, instead of the browser's banner
 * appearing at a random point in the booking. iOS Safari never fires it, so
 * there the button simply does not appear.
 */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let held: InstallPrompt | null = null
const watchers = new Set<() => void>()
const tell = () => watchers.forEach(watch => watch())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    held = event as InstallPrompt
    tell()
  })
  window.addEventListener('appinstalled', () => { held = null; tell() })
}

/** A function that shows the install prompt, or null when the browser offers none. */
export function useInstall(): (() => Promise<void>) | null {
  const [, redraw] = useState(0)
  useEffect(() => {
    const watch = () => redraw(value => value + 1)
    watchers.add(watch)
    return () => { watchers.delete(watch) }
  }, [])
  if (!held) return null
  return async () => {
    const prompt = held
    if (!prompt) return
    held = null
    tell()
    await prompt.prompt()
  }
}
