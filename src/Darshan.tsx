import { useLanguage } from './Language'
import { useState } from 'react'
import {
  ArrowRight, BadgePercent, Check, Clock3, Flame, Flower2, Headphones, Info, Landmark, Minus, Moon, Plus, Sparkles, Sunrise, UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { bookings, isFamilyTicket, maxPeopleFor, priceFor, slotFor, type Ticket } from './festival'
import './darshan.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const ICON: Record<string, LucideIcon> = { brahma: Sunrise, homam: Flame, special: Sparkles }
const BADGE: Record<string, string> = { brahma: 'Family ticket', homam: 'Includes Special Darshan' }

function renderTimeSlots(time: string, t: (s: string) => string) {
  const parts = time.split('·').map(p => p.trim()).filter(Boolean)
  if (parts.length === 2) {
    return (
      <>
        <span className="offer-slot-pill">
          <Sunrise size={13} aria-hidden="true" />
          <span className="offer-slot-tag">{t("MORNING")}</span>
          <span className="offer-slot-sep" aria-hidden="true" />
          <span className="offer-slot-time">{t(parts[0])}</span>
        </span>
        <span className="offer-slot-pill">
          <Moon size={13} aria-hidden="true" />
          <span className="offer-slot-tag">{t("EVENING")}</span>
          <span className="offer-slot-sep" aria-hidden="true" />
          <span className="offer-slot-time">{t(parts[1])}</span>
        </span>
      </>
    )
  }
  return (
    <span className="offer-slot-pill">
      <Clock3 size={13} aria-hidden="true" />
      <span className="offer-slot-time">{t(time)}</span>
    </span>
  )
}

export function Darshan() {
  const { t } = useLanguage()
  const [selected, setSelected] = useState(bookings[0]?.id ?? '')
  const [slots, setSlots] = useState<Record<string, string>>({})
  const [devotees, setDevotees] = useState(1)

  const activeTicket = bookings.find(b => b.id === selected) ?? bookings[0]
  const maxPeople = maxPeopleFor(activeTicket)
  const people = Math.min(devotees, maxPeople)
  const activeSlot = slotFor(activeTicket, slots[activeTicket.id])
  const totalAmount = priceFor(activeTicket, people)
  const bookingHref = `#book/${selected}/${people}` + (activeSlot ? `/${activeSlot.id}` : '')

  function choose(ticket: Ticket) {
    setSelected(ticket.id)
    setDevotees(d => Math.min(d, maxPeopleFor(ticket)))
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
              const chosenSlot = slotFor(ticket, slots[ticket.id])
              return (
                <label
                  key={ticket.id}
                  className={isSelected ? 'darshan-offer is-selected' : 'darshan-offer'}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="darshan-ticket"
                    value={ticket.id}
                    checked={isSelected}
                    onChange={() => choose(ticket)}
                    aria-label={t(ticket.name) + ', ' + currency.format(ticket.price) + ' / ' + unitLabel}
                  />

                  <div className="offer-card-head">
                    <span className="offer-head-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span>
                    <div className="offer-head-titles">
                      <strong className="offer-name">{t(ticket.name)}</strong>
                      {ticket.subtitle && <span className="offer-subtitle">{t(ticket.subtitle)}</span>}
                      {family && ticket.tamil && (
                        <span className="offer-tamil" lang="ta">{ticket.tamil}</span>
                      )}
                    </div>
                    <span className="offer-radio-dot" aria-hidden="true" />
                  </div>

                  <div className="offer-card-body">
                    {ticket.id === 'special' && (
                      <p className="kavadi-notice">
                        <BadgePercent size={16} aria-hidden="true" />
                        <strong>{t("Kavadi ticket FREE for devotees carrying Kavadi")}</strong>
                      </p>
                    )}
                    {BADGE[ticket.id] && <span className="offer-badge">{t(BADGE[ticket.id])}</span>}
                    {ticket.benefits && (
                      <ul className={family ? 'offer-includes family-benefits' : 'offer-includes'}>
                        {ticket.benefits.map(item => (
                          <li key={item}><Check size={14} strokeWidth={2.6} aria-hidden="true" />{t(item)}</li>
                        ))}
                      </ul>
                    )}

                    {ticket.slots ? (
                      <div className="offer-slot-choice" role="radiogroup" aria-label={t("Choose a time slot")}>
                        {ticket.slots.map(slot => {
                          const on = chosenSlot?.id === slot.id
                          return (
                            <button
                              type="button"
                              role="radio"
                              aria-checked={on}
                              key={slot.id}
                              className={on ? 'slot-option is-on' : 'slot-option'}
                              onClick={() => { choose(ticket); setSlots(s => ({ ...s, [ticket.id]: slot.id })) }}
                            >
                              {slot.id === 'anytime' ? <Clock3 size={14} aria-hidden="true" /> : <Sunrise size={14} aria-hidden="true" />}
                              <span className="slot-option-text">
                                <b>{t(slot.label)}</b>
                                <small>{t(slot.time)}</small>
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="offer-slots">
                        {renderTimeSlots(ticket.time ?? '', t)}
                      </div>
                    )}
                  </div>

                  <div className="offer-card-foot">
                    <span className="offer-price">
                      <b>{currency.format(ticket.price)}</b> / <span>{unitLabel}</span>
                    </span>
                    {family && ticket.maxPeople && (
                      <span className="offer-cap"><UsersRound size={13} aria-hidden="true" />{t("Max {count}").replace('{count}', String(ticket.maxPeople))}</span>
                    )}
                  </div>
                </label>
              )
            })}
          </fieldset>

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
                {activeSlot ? `${t(activeSlot.label)} · ${t(activeSlot.time)}` : t(activeTicket.time ?? '')} · {t("22 Jan")}
              </span>
            </div>

            <a className="summary-cta" href={bookingHref}>
              <span className="summary-cta-price">{currency.format(totalAmount)}</span>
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
              <p className="support-note">{t("Free darshan is available all day through the temple queue, no ticket needed.")}</p>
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
