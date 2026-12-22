import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowRight, BadgePercent, CalendarDays, Check, ChevronLeft, Flame, Flower2, HandHeart, Minus, Moon, Plus, Sparkles, Star,
  Sunrise, UsersRound, type LucideIcon,
} from 'lucide-react'
import { useLanguage } from './Language'
import type { Availability } from './availability'
import { bookings, isFamilyTicket, maxPeopleFor, priceFor, RECOMMENDED, slotsIn, slotText, type Slot, type Ticket } from './festival'
import { cardTime, isEvening, Ranges, slotIcon, SlotTime } from './slotTime'
import './phone-booking.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const ICON: Record<string, LucideIcon> = { brahma: Sunrise, homam: Flame, special: Sparkles, free: HandHeart }

/** The history entry of the time-slot page carries this, so the phone's Back button closes it. */
type StepState = { darshanStep?: string } | null
const stepIn = (state: unknown) => (state as StepState)?.darshanStep ?? null

/**
 * The phone booking flow, laid out like an app:
 *   1. every darshan as a full card with what it includes;
 *   2. tapping one opens a page of its time slots and the devotee count;
 *   3. Continue opens the booking form (the same popup the desktop uses).
 */
export function PhoneBooking({ left }: { left: Availability | null }) {
  const { t, language } = useLanguage()
  const [openId, setOpenId] = useState<string | null>(() => stepIn(history.state))
  const [slots, setSlots] = useState<Record<string, string>>({})
  const [people, setPeople] = useState<Record<string, number>>({})
  /** Set once a booking completes, so Back does not bring its time-slot page back. */
  const finished = useRef(false)

  useEffect(() => {
    const onPop = () => {
      // The booking form and its receipt open over the time-slot page.
      if (location.hash.startsWith('#book/')) return
      if (location.hash.startsWith('#booking/')) { finished.current = true; setOpenId(null); return }
      setOpenId(finished.current ? null : stepIn(history.state))
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onPop)
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('hashchange', onPop) }
  }, [])

  function open(ticket: Ticket) {
    finished.current = false
    history.pushState({ darshanStep: ticket.id }, '', location.href)
    setOpenId(ticket.id)
  }
  function back() {
    if (stepIn(history.state)) history.back()
    else setOpenId(null)
  }

  const ticket = bookings.find(item => item.id === openId)

  return (
    <>
      <p className="m-intro">{t("Choose your ticket type")}</p>
      <ul className="m-tickets">
        {bookings.map(item => <TicketCard key={item.id} ticket={item} onOpen={() => open(item)} />)}
      </ul>
      {ticket && createPortal(
        <SlotPage
          key={ticket.id} ticket={ticket} left={left} language={language} t={t} onBack={back}
          slotId={slots[ticket.id]} onSlot={id => setSlots(current => ({ ...current, [ticket.id]: id }))}
          people={people[ticket.id] ?? 1} onPeople={count => setPeople(current => ({ ...current, [ticket.id]: count }))}
        />,
        document.body,
      )}
    </>
  )
}

/** Step 1: one darshan, everything it includes, and a single clear way in. */
function TicketCard({ ticket, onOpen }: { ticket: Ticket; onOpen: () => void }) {
  const { t, language } = useLanguage()
  const Icon = ICON[ticket.id] ?? Flower2
  const free = ticket.price === 0
  const family = isFamilyTicket(ticket)
  const titleId = 'm-ticket-' + ticket.id
  const max = maxPeopleFor(ticket)
  const benefits = (ticket.benefits ?? []).filter(item => !(family && item.startsWith('Up to ')))
  const unit = free ? t("No payment needed") : t(family ? "per ticket" : "per person")
  const limit = family
    ? t("One price covers up to {count}").replace('{count}', String(max))
    : t("Up to {count} per booking").replace('{count}', String(max))

  return (
    <li className={'m-ticket m-ticket--' + ticket.id + (ticket.id === RECOMMENDED ? ' is-featured' : '')}>
      <div className="m-ticket-top">
        <span className="m-ticket-icon" aria-hidden="true"><Icon size={22} strokeWidth={1.9} /></span>
        <div className="m-ticket-titles">
          {ticket.id === RECOMMENDED && <span className="m-pill"><Star size={11} aria-hidden="true" />{t("Recommended")}</span>}
          <h3 id={titleId}>{t(ticket.name)}</h3>
          {language !== 'ta' && ticket.tamil && ticket.id !== 'homam' && <span className="m-ticket-tamil" lang="ta">{ticket.tamil}</span>}
        </div>
        <div className="m-ticket-price">
          <b>{free ? t('Free') : currency.format(ticket.price)}</b>
          <small>{unit}</small>
        </div>
      </div>

      <div className="m-ticket-body">
        <div className="m-chips">
          <span className="m-chip is-strong"><UsersRound size={14} aria-hidden="true" />{limit}</span>
          {ticket.capacity && <span className="m-chip">{t("{count} devotees per slot").replace('{count}', String(ticket.capacity))}</span>}
        </div>

        {ticket.id === 'special' && (
          <p className="m-kavadi"><BadgePercent size={16} aria-hidden="true" />{t("This ticket is free for devotees carrying a kavadi.")}</p>
        )}

        {benefits.length > 0 && (
          <div className="m-ticket-section">
            <p className="m-section-label">{t("What's included")}</p>
            <ul className="m-benefits">
              {benefits.map(item => <li key={item}><Check size={13} strokeWidth={3} aria-hidden="true" />{t(item)}</li>)}
            </ul>
          </div>
        )}

        {ticket.sessions && (
          <div className="m-ticket-section">
            <p className="m-section-label">{t("Timing")}</p>
            <ul className="m-hours">
              {ticket.sessions.map(session => {
                const SessionIcon = slotIcon(session.label)
                return (
                  <li key={session.label}>
                    <span className="m-hours-icon" aria-hidden="true"><SessionIcon size={15} /></span>
                    <span className="m-hours-text">
                      <b>{t(session.label)}</b>
                      <span><Ranges text={cardTime(session.time, language, t)} /></span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <button type="button" className="m-ticket-cta" onClick={onOpen} aria-describedby={titleId}>
          <span>{t("Select & choose time")}</span>
          <span className="m-cta-arrow" aria-hidden="true"><ArrowRight size={17} /></span>
        </button>
      </div>
    </li>
  )
}

/** Step 2: the chosen darshan's time slots and devotee count, as its own page. */
function SlotPage({ ticket, left, language, t, onBack, slotId, onSlot, people, onPeople }: {
  ticket: Ticket; left: Availability | null; language: string; t: (s: string) => string; onBack: () => void
  slotId?: string; onSlot: (id: string) => void; people: number; onPeople: (count: number) => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const leave = useRef(onBack)
  leave.current = onBack
  const capacity = ticket.capacity ?? 0
  const isOpen = (slot: Slot) => !capacity || left?.[slot.id] !== 0
  const all = ticket.slots ?? []
  // A main slot with one time is that time: chosen for the devotee when it is the only one.
  const only = all.filter(isOpen).length === 1 ? all.find(isOpen) : undefined
  const chosen = all.find(slot => slot.id === slotId && isOpen(slot)) ?? only
  const slotLeft = capacity && chosen ? left?.[chosen.id] : undefined
  const maxPeople = Math.max(1, Math.min(maxPeopleFor(ticket), slotLeft ?? Infinity))
  const count = Math.min(people, maxPeople)
  const total = priceFor(ticket, count)
  const family = isFamilyTicket(ticket)
  const Icon = ICON[ticket.id] ?? Flower2
  const href = `#book/${ticket.id}/${count}` + (chosen ? `/${chosen.id}` : '')

  // A page of its own: the site behind stays still, and the page starts at its title.
  useEffect(() => {
    const body = document.body
    const overflow = body.style.overflow
    body.style.overflow = 'hidden'
    heading.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !location.hash.startsWith('#book')) { event.preventDefault(); leave.current() }
    }
    document.addEventListener('keydown', onKey)
    return () => { body.style.overflow = overflow; document.removeEventListener('keydown', onKey) }
  }, [])

  /** Open the booking form over this page, so Back from the form returns here. */
  function proceed(event: MouseEvent) {
    event.preventDefault()
    if (!chosen) return
    history.pushState({ darshanStep: ticket.id }, '', href)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }

  const sessions = ticket.sessions ?? [{ label: ticket.name, time: ticket.time ?? '' }]

  return (
    <div className={'m-step m-step--' + ticket.id} role="dialog" aria-modal="true" aria-labelledby="m-step-title">
      <header className="m-step-bar">
        <button type="button" className="m-step-back" onClick={onBack} aria-label={t("Back")}>
          <ChevronLeft size={24} aria-hidden="true" />
        </button>
        <div className="m-step-titles">
          <small>{t("Step {n} of 3").replace('{n}', '2')}</small>
          <h2 id="m-step-title" ref={heading} tabIndex={-1}>{t(ticket.name)}</h2>
        </div>
        <span className="m-step-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span>
      </header>

      <div className="m-step-body">
        <div className="m-step-date">
          <CalendarDays size={18} aria-hidden="true" />
          <span>{t("Thaipusam · 22 January 2027")}</span>
          <b>{ticket.price === 0 ? t('Free') : currency.format(ticket.price) + ' / ' + t(family ? 'Ticket' : 'Person')}</b>
        </div>

        {ticket.id === 'special' && (
          <p className="m-kavadi"><BadgePercent size={16} aria-hidden="true" />{t("This ticket is free for devotees carrying a kavadi.")}</p>
        )}

        <h3 className="m-step-heading">{t("Choose a time slot")}</h3>

        {sessions.map(session => {
          const inside = ticket.sessions ? slotsIn(ticket, session.label) : all
          if (!inside.length) return null
          const evening = inside.filter(isEvening)
          const parts: [string | undefined, Slot[]][] = evening.length && evening.length < inside.length
            ? [['Morning', inside.filter(slot => !isEvening(slot))], ['Evening', evening]]
            : [[undefined, inside]]
          const SessionIcon = slotIcon(session.label)
          const single = inside.length === 1
          return (
            <section className="m-session" key={session.label} aria-label={t(session.label)}>
              {sessions.length > 1 && (
                <div className="m-session-head">
                  <SessionIcon size={18} aria-hidden="true" />
                  <b>{t(session.label)}</b>
                  {!single && <span><Ranges text={cardTime(session.time, language, t)} /></span>}
                </div>
              )}
              {parts.map(([part, list]) => (
                <div className="m-session-part" key={part ?? session.label}>
                  {part && <p className="m-part-name">{part === 'Evening' ? <Moon size={14} aria-hidden="true" /> : <Sunrise size={14} aria-hidden="true" />}{t(part)}</p>}
                  <div className={single ? 'm-slot-grid is-single' : 'm-slot-grid'} role="radiogroup" aria-label={t("Choose a time slot") + ' · ' + t(part ?? session.label)}>
                    {list.map(slot => {
                      const remaining = capacity ? left?.[slot.id] : undefined
                      const full = remaining === 0
                      const low = remaining !== undefined && remaining > 0 && remaining <= capacity * 0.2
                      const on = chosen?.id === slot.id
                      const taken = remaining === undefined ? 0 : Math.min(1, Math.max(0, (capacity - remaining) / capacity))
                      return (
                        <button
                          type="button" role="radio" aria-checked={on} key={slot.id} disabled={full}
                          className={'m-slot' + (on ? ' is-on' : '') + (low ? ' is-low' : '') + (full ? ' is-full' : '')}
                          onClick={() => onSlot(slot.id)}
                        >
                          {!full && <span className="m-slot-check" aria-hidden="true">{on && <Check size={13} strokeWidth={3} />}</span>}
                          <SlotTime text={cardTime(slot.time, language, t)} />
                          {/* A filled slot: striped, with a plain tag in place of the count. */}
                          {full ? <span className="m-slot-tag">{t("Filled")}</span> : capacity > 0 && <>
                            <span className="m-slot-left">
                              {(left ? t("{count} left") : t("{count} places")).replace('{count}', (remaining ?? capacity).toLocaleString('en-IN'))}
                            </span>
                            <span className="m-slot-bar" aria-hidden="true"><i style={{ width: `${taken * 100}%` }} /></span>
                          </>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </section>
          )
        })}

        <section className="m-people" aria-labelledby="m-people-label">
          <span className="m-people-icon" aria-hidden="true"><UsersRound size={22} /></span>
          <div className="m-people-text">
            <h3 id="m-people-label">{t("Devotees")}</h3>
            <small>{family
              ? t("One price covers up to {count}").replace('{count}', String(maxPeople))
              : t("Up to {count} per booking").replace('{count}', String(maxPeople))}</small>
          </div>
          <div className="m-stepper" role="group" aria-labelledby="m-people-label">
            <button type="button" aria-label={t("Decrease devotees")} disabled={count <= 1} onClick={() => onPeople(Math.max(1, count - 1))}>
              <Minus size={18} aria-hidden="true" />
            </button>
            <span aria-live="polite">{count}</span>
            <button type="button" aria-label={t("Increase devotees")} disabled={count >= maxPeople} onClick={() => onPeople(Math.min(maxPeople, count + 1))}>
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      <footer className="m-step-foot">
        <div className="m-step-summary" aria-live="polite">
          <span>
            <strong>{chosen ? slotText(chosen, t) : t("No time slot chosen yet")}</strong>
            <small>{count} {t(count === 1 ? 'devotee' : 'devotees')}
              {ticket.price > 0 && (family ? ' · ' + t("One ticket") : ` · ${currency.format(ticket.price)} × ${count}`)}</small>
          </span>
          <b>{total === 0 ? t('Free') : currency.format(total)}</b>
        </div>
        <a className={chosen ? 'm-step-cta' : 'm-step-cta is-waiting'} href={chosen ? href : undefined}
          aria-disabled={!chosen || undefined} onClick={proceed}>
          {t(chosen ? "Continue to booking" : "Choose a time slot")}
          {chosen && <ArrowRight size={18} aria-hidden="true" />}
        </a>
      </footer>
    </div>
  )
}
