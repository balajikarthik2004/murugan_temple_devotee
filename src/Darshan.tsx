import { useLanguage } from './Language'
import { useState } from 'react'
import {
  ArrowRight, BadgePercent, Check, Clock3, Flame, Flower2, HandHeart, Headphones, Info, Landmark, Minus, Moon, Plus, Sparkles, Sunrise, UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { useAvailability, type Availability } from './availability'
import { bookings, isFamilyTicket, maxPeopleFor, priceFor, slotFor, type Slot, type Ticket } from './festival'
import './darshan.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const ICON: Record<string, LucideIcon> = { brahma: Sunrise, homam: Flame, special: Sparkles, free: HandHeart }
const BADGE: Record<string, string> = { brahma: 'Family ticket', homam: 'Includes Special Darshan' }

function cardTime(time: string, language: string, t: (s: string) => string) {
  if (language !== 'ta') return t(time)
  return time.split('·').map(range => {
    const match = range.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?\s*–\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/)
    if (!match) return t(range.trim())
    const [, start, startMinutes, startPeriod, end, endMinutes, endPeriod] = match
    const hour = (value: string, period: string) => String(Number(value) % 12 + (period === 'PM' ? 12 : 0)).padStart(2, '0')
    return `${hour(start, startPeriod ?? endPeriod)}:${startMinutes}–${hour(end, endPeriod)}:${endMinutes}`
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

type Session = 'Morning' | 'Evening'
const SESSIONS: { name: Session; Icon: LucideIcon }[] = [{ name: 'Morning', Icon: Sunrise }, { name: 'Evening', Icon: Moon }]

function FreeSlots({ ticket, session, chosen, left, onPick, t }: {
  ticket: Ticket; session: Session; chosen?: Slot; left: Availability | null
  onPick: (slot: Slot) => void; t: (s: string) => string
}) {
  const { language } = useLanguage()
  const capacity = ticket.capacity ?? 0
  const placesText = (count: number) => (left ? t("{count} left") : t("{count} places")).replace('{count}', count.toLocaleString('en-IN'))
  const Icon = session === 'Morning' ? Sunrise : Moon

  return (
    <section className="free-slots" id="free-session-slots" aria-labelledby="free-slot-title">
      <div className="free-slot-heading">
        <Icon size={20} aria-hidden="true" />
        <div>
          <span>{t(ticket.name)} · {t(session)}</span>
          <h3 id="free-slot-title">{t("Choose a time slot")}</h3>
        </div>
      </div>
      <div className="free-slot-grid" role="radiogroup" aria-label={t("Choose a time slot") + ' · ' + t(session)}>
        {ticket.slots?.filter(slot => slot.label === session).map(slot => {
          const remaining = left?.[slot.id]
          const full = remaining === 0
          const low = remaining !== undefined && remaining > 0 && remaining <= capacity * 0.2
          const on = chosen?.id === slot.id
          const taken = remaining === undefined ? 0 : Math.min(1, Math.max(0, (capacity - remaining) / capacity))
          return (
            <button
              type="button" role="radio" aria-checked={on} key={slot.id} disabled={full}
              className={'free-slot' + (on ? ' is-on' : '') + (low ? ' is-low' : '') + (full ? ' is-full' : '')}
              onClick={() => onPick(slot)}
            >
              <span className="free-slot-time">{cardTime(slot.time, language, t)}</span>
              <span className="free-slot-left">{full ? t("Full") : placesText(remaining ?? capacity)}</span>
              <span className="free-slot-bar" aria-hidden="true"><i style={{ width: `${taken * 100}%` }} /></span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function Darshan() {
  const { t, language } = useLanguage()
  const [selected, setSelected] = useState(bookings[0]?.id ?? '')
  const [slots, setSlots] = useState<Record<string, string>>({})
  const [devotees, setDevotees] = useState(1)
  const [session, setSession] = useState<Session>()

  const freeTicket = bookings.find(b => b.capacity)
  const left = useAvailability(freeTicket?.id)
  /** The slot chosen on a card; for a slot-limited booking, the first one not yet full. */
  const chosenSlotFor = (ticket: Ticket) => {
    const picked = slotFor(ticket, slots[ticket.id])
    if (!ticket.capacity) return picked
    const available = ticket.slots?.filter(slot => slot.label === session && left?.[slot.id] !== 0)
    return available?.find(slot => slot.id === picked?.id) ?? available?.[0]
  }

  const activeTicket = bookings.find(b => b.id === selected) ?? bookings[0]
  const activeSlot = chosenSlotFor(activeTicket)
  const slotLeft = activeTicket.capacity && activeSlot ? left?.[activeSlot.id] : undefined
  // Never offer more devotees than the chosen slot still has room for.
  const maxPeople = Math.max(1, Math.min(maxPeopleFor(activeTicket), slotLeft ?? Infinity))
  const people = Math.min(devotees, maxPeople)
  const totalAmount = priceFor(activeTicket, people)
  /** Free Darshan needs a session (and so a slot) picked before it can be booked. */
  const needsSession = !!activeTicket.capacity && !activeSlot
  const bookingHref = `#book/${selected}/${people}` + (activeSlot ? `/${activeSlot.id}` : '')

  function choose(ticket: Ticket) {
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
        {ticket.capacity ? (
          <div className="free-session-tabs" role="group" aria-label={t("Choose morning or evening")}>
            {SESSIONS.map(({ name, Icon }, index) => {
              const open = ticket.slots?.some(slot => slot.label === name && left?.[slot.id] !== 0)
              const expanded = selected === ticket.id && session === name
              const hours = ticket.time?.split('·')[index]?.trim() ?? ''
              return (
                <button type="button" key={name} disabled={!open} aria-expanded={expanded}
                  aria-controls={expanded ? 'free-session-slots' : undefined}
                  onClick={() => { choose(ticket); setSession(name) }}>
                  <Icon size={16} aria-hidden="true" /><b>{t(name)}</b>
                  <small>{open ? cardTime(hours, language, t) : t("Full")}</small>
                </button>
              )
            })}
          </div>
        ) : ticket.slots ? (
          <div className="offer-slot-choice" role="radiogroup" aria-label={t("Choose a time slot")}>
            {ticket.slots.map(slot => {
              const on = selected === ticket.id && chosenSlot?.id === slot.id
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  key={slot.id}
                  className={on ? 'slot-option is-on' : 'slot-option'}
                  onClick={() => pickSlot(slot)}
                >
                  {slot.id === 'anytime' ? <Clock3 size={14} aria-hidden="true" /> : <Sunrise size={14} aria-hidden="true" />}
                  <span className="slot-option-text">
                    <b>{t(slot.label)}</b>
                    <small>{cardTime(slot.time, language, t)}</small>
                  </span>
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
            <p className="darshan-eyebrow">{t("STEP 1 OF 2 · CHOOSE YOUR DARSHAN")}</p>
            <h2 id="darshan-title">{t("Book Your Darshan")}</h2>
          </div>
          <div className="darshan-timings-pill" aria-label={t("Festival timings")}>
            <div className="timing-item">
              <Sunrise size={26} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <span>{t("Nadai thirappu")}</span>
                <strong>{t("04:00 AM")}</strong>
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
                  key={ticket.id}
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
                    </div>
                  </label>
                  {renderDetails(ticket)}
                </div>
              )
            })}
          </fieldset>

          {activeTicket.capacity && session && (
            <FreeSlots ticket={activeTicket} session={session} chosen={activeSlot} left={left} t={t}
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
                {needsSession ? t("Choose morning or evening")
                  : <>{activeSlot ? `${t(activeSlot.label)} · ${t(activeSlot.time)}` : t(activeTicket.time ?? '')} · {t("22 Jan")}</>}
              </span>
            </div>

            <a className={needsSession ? 'summary-cta is-waiting' : 'summary-cta'} href={needsSession ? undefined : bookingHref}
              aria-disabled={needsSession || undefined}>
              <span className="summary-cta-price">{totalAmount === 0 ? t('Free') : currency.format(totalAmount)}</span>
              <span className="summary-cta-sep" aria-hidden="true" />
              <span>{t("Continue to booking")}</span>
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
