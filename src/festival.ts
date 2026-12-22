import catalogue from '../shared/tickets.json'
import kavadiDance from './assets/kavadi-dance.webp'
import sorpozhivu from './assets/murugan-sorpozhivu.webp'
import bhajan from './assets/bhajan-jamming.webp'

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
/** A main slot shown on a card; its time slots are the ones whose `label` matches. */
export type Session = { label: string; time: string }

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
  /** Main slots shown on the card. One with several time slots opens them to choose from. */
  sessions?: Session[]
  /** Devotees each slot can take (Free Darshan). Places left come from the service. */
  capacity?: number
  benefits?: string[]
}

/**
 * The three paid bookings and the free, slot-limited darshan. One catalogue,
 * shared with the booking API so prices can never drift apart.
 *
 * A booking is one of these, priced per person or per family ticket. There is
 * no donation. Free Darshan costs nothing and is booked by time slot, each slot
 * holding `capacity` devotees.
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
/**
 * How a time slot reads: "Morning · 5:30 – 7:00 AM". In Tamil the time already
 * names the part of the day ("காலை 5:30 – 7:00"), so a plain Morning/Evening
 * label would only repeat it and is left out.
 */
export function slotText(slot: { label: string; time: string }, t: (text: string) => string): string {
  const time = t(slot.time)
  const repeats = (slot.label === 'Morning' || slot.label === 'Evening') && time !== slot.time
  return repeats ? time : `${t(slot.label)} · ${time}`
}

/** The time slots inside one main slot. */
export const slotsIn = (ticket: Ticket, session: string) =>
  ticket.slots?.filter(slot => slot.label === session) ?? []

/** The booking most devotees take — flagged in the booking popup. */
export const RECOMMENDED = 'brahma'

export const highlights = [
  { name: 'Kavadi Dance', tamil: 'காவடி ஆட்டம்', time: '7 AM – 12 PM', image: kavadiDance, alt: 'A dancer balances a flower-decked kavadi on his shoulder' },
  { name: 'Murugan Sorpozhivu', tamil: 'முருகன் சொற்பொழிவு', time: '4 PM – 6:30 PM', image: sorpozhivu, alt: 'A seated speaker at a microphone with musicians on stage' },
  { name: 'Bhajan Jamming', tamil: 'கூட்டு பஜனை', time: '6:30 PM – 7:30 PM', image: bhajan, alt: 'Bhajan musicians pose with a guitar in front of a crowded hall' },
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
