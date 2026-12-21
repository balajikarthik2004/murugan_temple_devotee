import { useEffect, useState } from 'react'

/** Places still open in each slot of a capacity-limited booking, by slot id. */
export type Availability = Record<string, number>

/**
 * Reads how many places are left in each slot, and reads again every minute.
 * Returns null until the service answers (or if it cannot), so the page shows
 * the slot's full capacity rather than a count it does not have.
 *
 * Expected answer from GET /api/bookings/availability/<ticket>:
 *   { "ticket": "free", "capacity": 200, "slots": { "s0400": 152, ... } }
 */
export function useAvailability(ticket: string | undefined): Availability | null {
  const [left, setLeft] = useState<Availability | null>(null)
  useEffect(() => {
    if (!ticket) return
    let stopped = false
    const load = () => fetch('/api/bookings/availability/' + encodeURIComponent(ticket))
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (!stopped && data?.slots) setLeft(data.slots) })
      .catch(() => { /* No count yet; the page falls back to capacity. */ })
    void load()
    const timer = setInterval(load, 60_000)
    return () => { stopped = true; clearInterval(timer) }
  }, [ticket])
  return left
}
