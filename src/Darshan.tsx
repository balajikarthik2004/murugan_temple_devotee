import { useLanguage } from './Language'
import { useEffect, useState } from 'react'
import {
  ArrowRight, BadgePercent, Check, ChevronDown, ChevronRight, Clock3, Flame, Flower2, HandHeart, Headphones, Info, Landmark, Minus, Moon, Plus, Sparkles, Sunrise, Ticket as TicketIcon, UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { useAvailability, type Availability } from './availability'
import { bookings, isFamilyTicket, maxPeopleFor, priceFor, slotsIn, slotText, type Slot, type Ticket } from './festival'
import { useSavedTickets } from './MyTickets'
import './darshan.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const ICON: Record<string, LucideIcon> = { brahma: Sunrise, homam: Flame, special: Sparkles, free: HandHeart }
const BADGE: Record<string, string> = { brahma: 'Family ticket', homam: 'Includes Special Darshan' }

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

function cardTime(time: string, language: string, t: (s: string) => string) {
  if (language !== 'ta') return t(time)
  // The site's own Tamil wording first; the same style worked out for any time it lacks.
  if (t(time) !== time) return t(time)
  return time.split('·').map(range => {
    const part = range.trim()
    return t(part) !== part ? t(part) : tamilRange(part) ?? t(part)
  }).join(' · ')
}

function renderTimeSlots(time: string, t: (s: string) => string, language: string) {
  const parts = time.split('·').map(p => p.trim()).filter(Boolean)
  if (parts.length === 2) {
    return (
      <>
        <span className="offer-slot-pill">
          <Sunrise size={13} aria-hidden="true" />
          <span className="offer-slot-tag">{t("MORNING")}</span>
          <span className="offer-slot-sep" aria-hidden="true" />
          <span className="offer-slot-time">{cardTime(parts[0], language, t)}</span>
        </span>
        <span className="offer-slot-pill">
          <Moon size={13} aria-hidden="true" />
          <span className="offer-slot-tag">{t("EVENING")}</span>
          <span className="offer-slot-sep" aria-hidden="true" />
          <span className="offer-slot-time">{cardTime(parts[1], language, t)}</span>
        </span>
      </>
    )
  }
  return (
    <span className="offer-slot-pill">
      <Clock3 size={13} aria-hidden="true" />
      <span className="offer-slot-time">{cardTime(time, language, t)}</span>
    </span>
  )
}

/** A session's hours: each range stays whole, so a line breaks only at the "·". */
function Ranges({ text }: { text: string }) {
  const parts = text.split(' · ')
  return <>{parts.map((part, i) => <span key={i}>{i > 0 && ' · '}<span className="slot-time-side">{part}</span></span>)}</>
}

/**
 * A slot button's time. A Tamil time leads with the part of the day
 * ("அதிகாலை 4:00 – 5:30"); it goes on its own small line above the numbers,
 * so every button breaks in the same place instead of mid-range.
 */
function SlotTime({ text }: { text: string }) {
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
function slotIcon(label: string): LucideIcon {
  if (label === 'Evening') return Moon
  if (label === 'Morning' || label === 'Brahma Muhurtham') return Sunrise
  if (label === 'Homam') return Flame
  return Clock3
}

/** Whether a time slot such as "3:30 – 5:00 PM" starts after the afternoon break. */
function isEvening(slot: Slot) {
  const match = slot.time.match(/^(\d{1,2}):\d{2}\s*(AM|PM)?\s*–\s*\d{1,2}:\d{2}\s*(AM|PM)$/)
  if (!match) return false
  const hour = Number(match[1]) % 12
  return (match[2] ?? match[3]) === 'PM' && hour >= 3
}

/** The time slots inside one main slot, shown under the cards once it is chosen. */
function SlotPanel({ ticket, session, chosen, left, onPick, t }: {
  ticket: Ticket; session: string; chosen?: Slot; left: Availability | null
  onPick: (slot: Slot) => void; t: (s: string) => string
}) {
  const { language } = useLanguage()
  const capacity = ticket.capacity ?? 0
  const placesText = (count: number) => (left ? t("{count} left") : t("{count} places")).replace('{count}', count.toLocaleString('en-IN'))
  const Icon = slotIcon(session)
  const all = slotsIn(ticket, session)
  const evening = all.filter(isEvening)
  // A main slot that runs through the afternoon break shows its morning and evening apart.
  const parts: [string | undefined, Slot[]][] = evening.length && evening.length < all.length
    ? [['Morning', all.filter(slot => !isEvening(slot))], ['Evening', evening]]
    : [[undefined, all]]

  return (
    <section className={parts.length > 1 ? 'free-slots is-split' : 'free-slots'} id="slot-panel" aria-labelledby="slot-panel-title">
      <div className="free-slot-heading">
        <Icon size={20} aria-hidden="true" />
        <div>
          <span>{t(ticket.name)} · {t(session)}</span>
          <h3 id="slot-panel-title">{t("Choose a time slot")}</h3>
        </div>
      </div>
      {parts.map(([part, list]) => (
        <div className="slot-part" key={part ?? session}>
          {part && <p className="slot-part-name">{part === 'Evening' ? <Moon size={13} aria-hidden="true" /> : <Sunrise size={13} aria-hidden="true" />}{t(part)}</p>}
          <div className="free-slot-grid" role="radiogroup" aria-label={t("Choose a time slot") + ' · ' + t(part ?? session)}>
            {list.map(slot => {
              const remaining = capacity ? left?.[slot.id] : undefined
              const full = remaining === 0
              const low = remaining !== undefined && remaining > 0 && remaining <= capacity * 0.2
              const on = chosen?.id === slot.id
              const taken = remaining === undefined ? 0 : Math.min(1, Math.max(0, (capacity - remaining) / capacity))
              return (
                <button
                  type="button" role="radio" aria-checked={on} key={slot.id} disabled={full}
                  className={'free-slot' + (on ? ' is-on' : '') + (low ? ' is-low' : '') + (full ? ' is-full' : '') + (capacity ? '' : ' is-plain')}
                  onClick={() => onPick(slot)}
                >
                  <SlotTime text={cardTime(slot.time, language, t)} />
                  {capacity > 0 && <>
                    <span className="free-slot-left">{full ? t("Full") : placesText(remaining ?? capacity)}</span>
                    <span className="free-slot-bar" aria-hidden="true"><i style={{ width: `${taken * 100}%` }} /></span>
                  </>}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}

/** Phones get the one-column layout: collapsed cards, slots inside the card, a sticky bar. */
const PHONE = '(max-width: 680px)'
function usePhone() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches)
  useEffect(() => {
    const query = window.matchMedia(PHONE)
    const update = () => setPhone(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return phone
}

/** Bring the time slots into view once a main slot is opened. */
function revealPanel() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  setTimeout(() => document.getElementById('slot-panel')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' }), 60)
}

export function Darshan() {
  const { t, language } = useLanguage()
  const phone = usePhone()
  const saved = useSavedTickets()
  const [selected, setSelected] = useState(bookings[0]?.id ?? '')
  const [slots, setSlots] = useState<Record<string, string>>({})
  const [devotees, setDevotees] = useState(1)
  /** The main slot opened on each card. */
  const [opened, setOpened] = useState<Record<string, string>>({})

  const freeTicket = bookings.find(b => b.capacity)
  const left = useAvailability(freeTicket?.id)
  const isOpen = (ticket: Ticket, slot: Slot) => !ticket.capacity || left?.[slot.id] !== 0
  /**
   * The main slot whose time slots show on a card. Choosing the card is enough
   * to see them: until the devotee taps another main slot, the first one with
   * several time slots still open is shown (Morning; Homam; Regular Special Darshan).
   */
  const sessionFor = (ticket: Ticket): string | undefined => {
    if (opened[ticket.id]) return opened[ticket.id]
    return ticket.sessions?.find(session => slotsIn(ticket, session.label).filter(slot => isOpen(ticket, slot)).length > 1)?.label
      ?? ticket.sessions?.[0]?.label
  }
  /**
   * The time slot chosen on a card: only ever one the devotee tapped. Nothing is
   * picked for them — the time is the one thing they must not get by accident.
   * A main slot that is a single time (Brahma Muhurtham) is chosen by tapping it.
   */
  const chosenSlotFor = (ticket: Ticket): Slot | undefined => {
    const picked = ticket.slots?.find(slot => slot.id === slots[ticket.id])
    if (!ticket.sessions) return picked
    const session = sessionFor(ticket)
    if (!session) return undefined
    const inside = slotsIn(ticket, session).filter(slot => isOpen(ticket, slot))
    if (inside.length === 1 && opened[ticket.id] === session) return inside[0]
    return inside.find(slot => slot.id === picked?.id)
  }

  const activeTicket = bookings.find(b => b.id === selected) ?? bookings[0]
  const activeSlot = chosenSlotFor(activeTicket)
  const slotLeft = activeTicket.capacity && activeSlot ? left?.[activeSlot.id] : undefined
  // Never offer more devotees than the chosen slot still has room for.
  const maxPeople = Math.max(1, Math.min(maxPeopleFor(activeTicket), slotLeft ?? Infinity))
  const people = Math.min(devotees, maxPeople)
  const totalAmount = priceFor(activeTicket, people)
  /** A booking with time slots needs one picked before it can be booked. */
  const needsSession = !!activeTicket.slots && !activeSlot
  const openSession = sessionFor(activeTicket)
  const showPanel = !!openSession && slotsIn(activeTicket, openSession).length > 1
  const waitingText = t("Choose a time slot")
  const bookingHref = `#book/${selected}/${people}` + (activeSlot ? `/${activeSlot.id}` : '')

  function choose(ticket: Ticket) {
    // On a phone the other cards fold away, which moves this one: keep it under the thumb.
    if (phone && ticket.id !== selected) {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      setTimeout(() => document.getElementById('offer-' + ticket.id)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' }), 40)
    }
    setSelected(ticket.id)
    setDevotees(d => Math.min(d, maxPeopleFor(ticket)))
  }

  function renderDetails(ticket: Ticket) {
    const chosenSlot = chosenSlotFor(ticket)
    function pickSlot(slot: Slot) {
      choose(ticket)
      setSlots(current => ({ ...current, [ticket.id]: slot.id }))
    }

    return (
      <section className="darshan-details" aria-label={t(ticket.name)}>
        <div className="darshan-inclusions">
          {ticket.id === 'special' && (
            <p className="kavadi-notice">
              <BadgePercent size={16} aria-hidden="true" />
              <strong>{t("This ticket is free for devotees carrying a kavadi.")}</strong>
            </p>
          )}
          {BADGE[ticket.id] && (language !== 'ta' || ticket.id !== 'homam') && <span className="offer-badge">{t(BADGE[ticket.id])}</span>}
          {ticket.capacity && (
            <span className="offer-badge">{t("{count} devotees per slot").replace('{count}', String(ticket.capacity))}</span>
          )}
          {ticket.benefits && (
            <ul className={isFamilyTicket(ticket) ? 'offer-includes family-benefits' : 'offer-includes'}>
              {ticket.benefits.map(item => (
                <li key={item}><Check size={14} strokeWidth={2.6} aria-hidden="true" />{t(item)}</li>
              ))}
            </ul>
          )}
        </div>
        {ticket.slots && phone && selected === ticket.id && ticket.sessions?.length === 1 ? null : ticket.slots ? (
          <div className="offer-slot-choice" role="group" aria-label={t("Choose a time slot")}>
            {(ticket.sessions ?? ticket.slots).map(row => {
              const inside = ticket.sessions ? slotsIn(ticket, row.label) : [row as Slot]
              const expands = inside.length > 1
              const here = selected === ticket.id && !!chosenSlot && inside.some(slot => slot.id === chosenSlot.id)
              const expanded = expands && selected === ticket.id && sessionFor(ticket) === row.label
              const open = inside.some(slot => isOpen(ticket, slot))
              const Icon = slotIcon(row.label)
              const shown = here && expands ? chosenSlot.time : row.time
              return (
                <button
                  type="button"
                  key={row.label + row.time}
                  disabled={!open}
                  aria-pressed={here || expanded}
                  aria-expanded={expands ? expanded : undefined}
                  aria-controls={expanded ? 'slot-panel' : undefined}
                  className={'slot-option' + (here || expanded ? ' is-on' : '') + (expanded ? ' is-open' : '')}
                  onClick={() => {
                    choose(ticket)
                    if (ticket.sessions) setOpened(current => ({ ...current, [ticket.id]: row.label }))
                    if (expands) revealPanel()
                    else pickSlot(row as Slot)
                  }}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span className="slot-option-text">
                    <b>{t(row.label)}</b>
                    <small>{open ? <Ranges text={cardTime(shown, language, t)} /> : t("Full")}</small>
                  </span>
                  {expands && <ChevronDown className="slot-option-more" size={15} aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="offer-slots">
            {renderTimeSlots(ticket.time ?? '', t, language)}
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="darshan-panel" id="programme" aria-labelledby="darshan-title">
      <div className="darshan-wrap">
        <header className="darshan-header">
          <div className="darshan-title-group">
            <p className="darshan-eyebrow">{t("CHOOSE YOUR DARSHAN")}</p>
            <h2 id="darshan-title">{t("Book Your Darshan")}</h2>
          </div>
          {saved.length > 0 && <a className="my-tickets-pill" href="#tickets">
            <TicketIcon size={16} aria-hidden="true" />
            {t(saved.length === 1 ? "You have 1 ticket" : "You have {count} tickets").replace('{count}', String(saved.length))}
            <ChevronRight size={16} aria-hidden="true" />
          </a>}
          <div className="darshan-timings-pill" aria-label={t("Festival timings")}>
            <div className="timing-item">
              <Sunrise size={26} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <span>{t("Nadai thirappu")}</span>
                <strong>{t("4:00 AM")}</strong>
              </div>
            </div>
            <span className="timing-slash" aria-hidden="true" />
            <div className="timing-item">
              <Landmark size={24} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <span>{t("Maha Abhishekam")}</span>
                <strong>{t("12:30 PM")}</strong>
              </div>
            </div>
          </div>
        </header>

        <div className="darshan-board">
          <fieldset className="darshan-offers">
            <legend className="sr-only">{t("Choose your ticket type")}</legend>
            {bookings.map(ticket => {
              const isSelected = selected === ticket.id
              const Icon = ICON[ticket.id] ?? Flower2
              const family = isFamilyTicket(ticket)
              const unitLabel = family ? t('Ticket') : t('Person')
              const free = ticket.price === 0
              const priceText = free ? t('Free') : currency.format(ticket.price)
              return (
                <div
                  key={ticket.id} id={'offer-' + ticket.id}
                  className={'darshan-offer' + (isSelected ? ' is-selected' : '') + (ticket.capacity ? ' is-free' : '')}
                >
                  <label className="offer-select">
                    <input
                      className="sr-only"
                      type="radio"
                      name="darshan-ticket"
                      value={ticket.id}
                      checked={isSelected}
                      onChange={() => choose(ticket)}
                      aria-label={t(ticket.name) + ', ' + priceText + (free ? '' : ' / ' + unitLabel)}
                    />

                    <div className="offer-card-head">
                      <span className="offer-head-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span>
                      <div className="offer-head-titles">
                        <strong className="offer-name">{t(ticket.name)}</strong>
                        {ticket.subtitle && (language !== 'ta' || (!ticket.capacity && !ticket.benefits?.includes(ticket.subtitle))) && (
                          <span className="offer-subtitle">{t(ticket.subtitle)}</span>
                        )}
                        {family && ticket.tamil && (
                          <span className="offer-tamil" lang="ta">{ticket.tamil}</span>
                        )}
                      </div>
                      <span className="offer-radio-dot" aria-hidden="true">
                        {isSelected && <Check size={14} strokeWidth={3} />}
                      </span>
                    </div>

                    <div className="offer-card-foot">
                      <span className="offer-price">
                        <b>{priceText}</b>{!free && <> / <span>{unitLabel}</span></>}
                      </span>
                      {family && ticket.maxPeople && (
                        <span className="offer-cap"><UsersRound size={13} aria-hidden="true" />{t("Max {count}").replace('{count}', String(ticket.maxPeople))}</span>
                      )}
                      {ticket.capacity && ticket.maxPeople && (
                        <span className="offer-cap"><UsersRound size={13} aria-hidden="true" />{t("Max {count} per booking").replace('{count}', String(ticket.maxPeople))}</span>
                      )}
                      {!isSelected && <span className="offer-more" aria-hidden="true">{t("See timings")}<ChevronDown size={15} /></span>}
                    </div>
                  </label>
                  {renderDetails(ticket)}
                  {/* On a phone the time slots open inside the card that was tapped. */}
                  {phone && isSelected && showPanel && (
                    <SlotPanel ticket={activeTicket} session={openSession} chosen={activeSlot} left={left} t={t}
                      onPick={slot => setSlots(current => ({ ...current, [activeTicket.id]: slot.id }))} />
                  )}
                </div>
              )
            })}
          </fieldset>

          {!phone && showPanel && (
            <SlotPanel ticket={activeTicket} session={openSession} chosen={activeSlot} left={left} t={t}
              onPick={slot => setSlots(current => ({ ...current, [activeTicket.id]: slot.id }))} />
          )}

          <div className="darshan-summary-bar">
            <div className="summary-devotees">
              <span className="summary-label" id="devotee-count-label">
                {t("Devotees")}
                {isFamilyTicket(activeTicket) && <em className="summary-hint"> · {t("max {count} per ticket").replace('{count}', String(maxPeople))}</em>}
              </span>
              <div className="devotee-stepper" role="group" aria-labelledby="devotee-count-label">
                <button
                  type="button"
                  aria-label={t("Decrease devotees")}
                  disabled={people <= 1}
                  onClick={() => setDevotees(Math.max(1, people - 1))}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span className="devotee-count" aria-live="polite">{people}</span>
                <button
                  type="button"
                  aria-label={t("Increase devotees")}
                  disabled={people >= maxPeople}
                  onClick={() => setDevotees(Math.min(maxPeople, people + 1))}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="summary-selection">
              <span className="summary-label">{t("Your Darshan")}</span>
              <strong className="summary-value">
                {t(activeTicket.name)}
              </strong>
              <span className="summary-meta">
                {needsSession ? waitingText
                  : <>{activeSlot ? slotText(activeSlot, t) : t(activeTicket.time ?? '')} · {t("22 Jan")}</>}
              </span>
            </div>

            <a className={needsSession ? 'summary-cta is-waiting' : 'summary-cta'} href={needsSession ? undefined : bookingHref}
              aria-disabled={needsSession || undefined}
              onClick={needsSession ? () => (document.getElementById('slot-panel') ?? document.getElementById('offer-' + activeTicket.id))?.scrollIntoView({ block: 'center' }) : undefined}>
              <span className="summary-cta-price">{totalAmount === 0 ? t('Free') : currency.format(totalAmount)}</span>
              <span className="summary-cta-sep" aria-hidden="true" />
              <span>{t(phone ? "Continue" : "Continue to booking")}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="darshan-support">
          <div className="support-heading">
            <span>{t("Help & Support")}</span>
          </div>
          <div className="support-grid">
            <div className="support-item">
              <span className="support-icon" aria-hidden="true"><Info size={18} /></span>
              <p className="support-note">{t("Free darshan is booked by time slot above. No payment is needed.")}</p>
            </div>
            <div className="support-item">
              <span className="support-icon" aria-hidden="true"><Headphones size={18} /></span>
              <div>
                <span className="support-label">{t("Contact")}</span>
                <a className="support-value" href="tel:+919789045678">+91 97890 45678</a>
              </div>
            </div>
            <div className="support-item">
              <span className="support-icon" aria-hidden="true"><Clock3 size={18} /></span>
              <div>
                <span className="support-label">{t("Timing")}</span>
                <strong className="support-value">{t("4 AM – 9 PM")}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
