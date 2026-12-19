import { useLanguage } from './Language'
import { useState } from 'react'
import {
  ArrowRight, Clock3, Flower2, Headphones, Info, Landmark, Minus, Moon, Plus, Sunrise, UsersRound,
} from 'lucide-react'
import { bookings, MAX_PEOPLE } from './festival'
import './darshan.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const BLURB: Record<string, string> = {
  brahma: 'Darshan in the dawn hour, with archanai in your name.',
  special: 'A separate line, morning or evening, with archanai in your name.',
  general: 'Festival-day entry for the whole day, annadanam included.',
}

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
  const [selected, setSelected] = useState('special')
  const [devotees, setDevotees] = useState(1)

  const activeTicket = bookings.find(b => b.id === selected) ?? bookings[0]
  const totalAmount = activeTicket.price * devotees
  const bookingHref = devotees > 1 ? `#book/${selected}/${devotees}` : `#book/${selected}`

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
              const Icon = isSelected ? Flower2 : UsersRound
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
                    onChange={() => setSelected(ticket.id)}
                    aria-label={t(ticket.name) + ', ' + currency.format(ticket.price) + ' ' + t('Person')}
                  />

                  <div className="offer-card-head">
                    <Icon className="offer-head-icon" size={22} strokeWidth={1.7} aria-hidden="true" />
                    <div className="offer-head-titles">
                      <strong className="offer-name">{t(ticket.name)}</strong>
                      {isSelected && ticket.tamil && (
                        <span className="offer-tamil" lang="ta">{ticket.tamil}</span>
                      )}
                    </div>
                    <span className="offer-radio-dot" aria-hidden="true" />
                  </div>

                  <div className="offer-card-body">
                    <p className="offer-benefit">{t(BLURB[ticket.id])}</p>
                    <div className="offer-slots">
                      {renderTimeSlots(ticket.time ?? '', t)}
                    </div>
                  </div>

                  <div className="offer-card-foot">
                    <span className="offer-price">
                      <b>{currency.format(ticket.price)}</b> / <span>{t("Person")}</span>
                    </span>
                  </div>
                </label>
              )
            })}
          </fieldset>

          <div className="darshan-summary-bar">
            <div className="summary-devotees">
              <span className="summary-label" id="devotee-count-label">{t("Devotees")}</span>
              <div className="devotee-stepper" role="group" aria-labelledby="devotee-count-label">
                <button
                  type="button"
                  aria-label={t("Decrease devotees")}
                  disabled={devotees <= 1}
                  onClick={() => setDevotees(d => Math.max(1, d - 1))}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span className="devotee-count" aria-live="polite">{devotees}</span>
                <button
                  type="button"
                  aria-label={t("Increase devotees")}
                  disabled={devotees >= MAX_PEOPLE}
                  onClick={() => setDevotees(d => Math.min(MAX_PEOPLE, d + 1))}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="summary-selection">
              <span className="summary-label">{t("Your Darshan")}</span>
              <strong className="summary-value">
                {t(activeTicket.name)} · {t("22 Jan")}
              </strong>
            </div>

            <a className="summary-cta" href={bookingHref}>
              <span className="summary-cta-price">{currency.format(totalAmount)}</span>
              <span className="summary-cta-sep" aria-hidden="true" />
              <span>{t("Continue to payment")}</span>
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
                <strong className="support-value">{t("7 AM to 8 PM")}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
