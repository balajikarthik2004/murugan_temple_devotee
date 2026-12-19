import catalogue from '../shared/tickets.json'
import kavadi from './assets/kavadi.png'
import abhishekam from './assets/abhishekam.webp'
import annadanam from './assets/annadanam.webp'

// Google Calendar uses an exclusive end date for an all-day event.
export const festivalCalendarUrl = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
  action: 'TEMPLATE',
  text: 'Thaipusam at Azhagan Murugan Temple',
  dates: '20270122/20270123',
  ctz: 'Asia/Kolkata',
  location: 'Azhagan Murugan Temple, Azhagan Malai, Bagalur Road, Hosur, Tamil Nadu',
  details: 'Temple hours (IST): 4:00 AM to 1:30 PM and 3:30 PM to 9:00 PM.',
}).toString()

export type Slot = { id: string; label: string; time: string }

export type Ticket = {
  id: string
  name: string
  price: number
  subtitle?: string
  tamil?: string
  time?: string
  /** `ticket`: one flat price covers the whole family. `person`: price × devotees. */
  unit?: 'ticket' | 'person'
  /** Overrides MAX_PEOPLE for this booking, e.g. a family ticket of four. */
  maxPeople?: number
  /** Time slots the devotee picks between; the first is the default. */
  slots?: Slot[]
  benefits?: string[]
}

/**
 * The three bookings the temple sells, and nothing else. One catalogue, shared
 * with the booking API so prices can never drift apart.
 *
 * A booking is one of these — priced per person or per family ticket — plus an
 * optional donation. Free darshan is walk-up and is not booked here.
 */
export const bookings = catalogue as unknown as Ticket[]
export const byId = (id: string) => bookings.find(ticket => ticket.id === id)

/** One booking covers at most this many devotees; the API enforces the same. */
export const MAX_PEOPLE = 20

export const maxPeopleFor = (ticket: Ticket) => ticket.maxPeople ?? MAX_PEOPLE
export const isFamilyTicket = (ticket: Ticket) => ticket.unit === 'ticket'
/** Price in rupees for this many devotees. */
export const priceFor = (ticket: Ticket, people: number) =>
  isFamilyTicket(ticket) ? ticket.price : ticket.price * people
export const slotFor = (ticket: Ticket, id?: string) =>
  ticket.slots?.find(slot => slot.id === id) ?? ticket.slots?.[0]

/** Donation amounts offered as chips, in rupees. Any of them is optional. */
export const DONATIONS = [101, 501, 1001]

/** The booking most devotees take — flagged in the booking popup. */
export const RECOMMENDED = 'brahma'

export const highlights = [
  { name: 'Kavadi & Paal Kudam procession', tamil: 'காவடி ஊர்வலம்', image: kavadi, alt: 'A devotee carries a decorated kavadi up the temple steps' },
  { name: 'Abhishekam & Deeparadhana', tamil: 'அபிஷேகம்', image: abhishekam, alt: 'Murugan adorned with garlands in a lamp-lit shrine' },
  { name: 'Annadanam', tamil: 'அன்னதானம்', image: annadanam, alt: 'A meal being served on a banana leaf' },
]

export const programme = [
  ['4:00 AM', 'Temple opens with auspicious music'],
  ['4:30 AM', 'Maha Deeparadhana'],
  ['9:00 AM', 'Moola Mantra Homam'],
  ['11:30 AM', 'Vishesha Dravya Abhishekam'],
  ['12:00 PM', 'Maha Poornahuti, Deeparadhana and Kalasam procession'],
  ['12:30 PM', 'Thaipusam Maha Abhishekam and prasadam'],
  ['1:30 PM', 'Temple closes for the afternoon'],
  ['3:30 PM', 'Temple reopens'],
  ['6:00 PM', 'Maha Deeparadhana'],
  ['9:00 PM', 'Temple closes'],
] as const

/** Murugan's mula mantra and the devotees' call, shown in the band under the hero. */
export const chant = {
  mantra: 'ஓம் சரவணபவ',
  mantraRoman: 'Om Saravana Bhava',
  call: 'வெற்றி வேல்! வீர வேல்!',
  callRoman: 'Vetri Vel! Veera Vel!',
}
