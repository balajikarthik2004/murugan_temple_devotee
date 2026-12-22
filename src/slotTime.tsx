import { Clock3, Flame, Moon, Sunrise, type LucideIcon } from 'lucide-react'
import type { Slot } from './festival'

/**
 * A clock time in Tamil, the way the site's Tamil copy writes it: 12-hour,
 * with the part of the day in front (அதிகாலை 4:00, மதியம் 1:30, இரவு 9:00).
 * Never 24-hour "railway" time — most devotees do not read it that way.
 */
function tamilPart(minutes: number) {
  if (minutes < 5 * 60 + 30) return 'அதிகாலை'
  if (minutes < 12 * 60) return 'காலை'
  if (minutes === 12 * 60) return 'நண்பகல்'
  if (minutes < 15 * 60) return 'மதியம்'
  if (minutes < 19 * 60) return 'மாலை'
  return 'இரவு'
}

/** "4:00 AM – 1:30 PM" → "அதிகாலை 4:00 – மதியம் 1:30"; null if it is not a time range. */
function tamilRange(range: string): string | null {
  const match = range.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?\s*–\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/)
  if (!match) return null
  const [, sh, sm, sp, eh, em, ep] = match
  const minutes = (hour: string, minute: string, period: string) => (Number(hour) % 12 + (period === 'PM' ? 12 : 0)) * 60 + Number(minute)
  const start = minutes(sh, sm, sp ?? ep)
  const end = minutes(eh, em, ep)
  const from = tamilPart(start)
  const to = tamilPart(end)
  return `${from} ${Number(sh)}:${sm} – ${to === from ? '' : to + ' '}${Number(eh)}:${em}`
}

export function cardTime(time: string, language: string, t: (s: string) => string) {
  if (language !== 'ta') return t(time)
  // The site's own Tamil wording first; the same style worked out for any time it lacks.
  if (t(time) !== time) return t(time)
  return time.split('·').map(range => {
    const part = range.trim()
    return t(part) !== part ? t(part) : tamilRange(part) ?? t(part)
  }).join(' · ')
}

/** A session's hours: each range stays whole, so a line breaks only at the "·". */
export function Ranges({ text }: { text: string }) {
  const parts = text.split(' · ')
  return <>{parts.map((part, i) => <span key={i}>{i > 0 && ' · '}<span className="slot-time-side">{part}</span></span>)}</>
}

/**
 * A slot button's time. A Tamil time leads with the part of the day
 * ("அதிகாலை 4:00 – 5:30"); it goes on its own small line above the numbers,
 * so every button breaks in the same place instead of mid-range.
 */
export function SlotTime({ text }: { text: string }) {
  const split = text.match(/^(\D+?)\s+(\d.*)$/)
  const range = (value: string) => {
    const [from, to] = value.split(' – ')
    if (to === undefined) return value
    return <><span className="slot-time-side">{from} –</span> <span className="slot-time-side">{to}</span></>
  }
  if (!split) return <span className="free-slot-time">{range(text)}</span>
  return <span className="free-slot-time"><small className="free-slot-part">{split[1]}</small>{range(split[2])}</span>
}

/** Icon for a main slot or time slot, from its name. */
export function slotIcon(label: string): LucideIcon {
  if (label === 'Evening') return Moon
  if (label === 'Morning' || label === 'Brahma Muhurtham') return Sunrise
  if (label === 'Homam') return Flame
  return Clock3
}

/** Whether a time slot such as "3:30 – 5:00 PM" starts after the afternoon break. */
export function isEvening(slot: Slot) {
  const match = slot.time.match(/^(\d{1,2}):\d{2}\s*(AM|PM)?\s*–\s*\d{1,2}:\d{2}\s*(AM|PM)$/)
  if (!match) return false
  const hour = Number(match[1]) % 12
  return (match[2] ?? match[3]) === 'PM' && hour >= 3
}
