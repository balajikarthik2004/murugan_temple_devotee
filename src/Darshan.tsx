import { useLanguage } from './Language'
import { useEffect, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, CalendarDays, Clock3, Sunrise, SunMoon, Ticket } from 'lucide-react'
import { bookings, highlights, RECOMMENDED } from './festival'
import procession from './assets/festival-small.png'
import entrance from './assets/visit.webp'
import './darshan.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const photos = [
  ...highlights,
  { name: 'Thaipusam procession', image: procession, alt: 'Devotees carrying festival offerings outside the temple' },
  { name: 'Temple entrance', image: entrance, alt: 'Devotees approaching the gopuram beneath sunlit trees' },
]

function DarshanGallery() {
  const { t } = useLanguage()
  const [index, setIndex] = useState(0)
  const photo = photos[index]
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setTimeout(() => setIndex((index + 1) % photos.length), 3000)
    return () => window.clearTimeout(timer)
  }, [index])

  return <div className="darshan-aside">
    <figure className="darshan-photo">
      <img key={photo.image} src={photo.image} alt={t(photo.alt)} />
      <figcaption>{t(photo.name)}</figcaption>
    </figure>
    <div className="gallery-controls" role="group" aria-label={t("Festival photos")}>
      <button type="button" aria-label={t("Previous festival photo")} onClick={() => setIndex((index + photos.length - 1) % photos.length)}><ChevronLeft size={18} /></button>
      <button type="button" aria-label={t("Next festival photo")} onClick={() => setIndex((index + 1) % photos.length)}><ChevronRight size={18} /></button>
    </div>
  </div>
}

const BLURB: Record<string, string> = {
  brahma: 'Darshan in the dawn hour, with archanai in your name.',
  special: 'A separate line, morning or evening, with archanai in your name.',
  general: 'Festival-day entry for the whole day, annadanam included.',
}

export function Darshan() {
  const { t } = useLanguage()
  const [selected, setSelected] = useState('general')
  return <section className="darshan-panel" id="programme" aria-labelledby="darshan-title">
    <div className="darshan-wrap">
      <header className="darshan-intro">
        <DarshanGallery />
        <div className="darshan-heading">
          <p className="darshan-date"><CalendarDays size={15} aria-hidden="true" /><time dateTime="2027-01-22">{t("Friday, 22 January 2027")}</time></p>
          <h2 id="darshan-title">{t("Choose Your Darshan")}</h2>
        </div>
      </header>
      <fieldset className="darshan-offers">
        <legend className="sr-only">{t("Choose your ticket type")}</legend>
        {bookings.map(ticket => {
          const recommended = ticket.id === RECOMMENDED
          const Icon = recommended ? Sunrise : ticket.id === 'special' ? SunMoon : Ticket
          return <label key={ticket.id} className="darshan-offer" data-featured={recommended || undefined}>
            <span className="offer-top">
              <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
              {recommended && <span className="offer-badge" id="darshan-recommendation">{t("Recommended")}</span>}
              <input type="radio" name="darshan-ticket" value={ticket.id} checked={selected === ticket.id}
                onChange={() => setSelected(ticket.id)} aria-describedby={recommended ? 'darshan-recommendation' : undefined}
                aria-label={t(ticket.name) + ', ' + currency.format(ticket.price) + ' ' + t('per person')} />
            </span>
            <strong className="offer-name">{t(ticket.name)}</strong>
            <span className="offer-tamil" lang="ta">{ticket.tamil}</span>
            <span className="offer-benefit">{t(BLURB[ticket.id])}</span>
            <span className="offer-stub">
              <span className="offer-hours"><Clock3 size={13} aria-hidden="true" />{t(ticket.time ?? '')}</span>
              <span className="offer-price"><b>{currency.format(ticket.price)}</b> {t("per person")}</span>
            </span>
          </label>
        })}
      </fieldset>
      <div className="darshan-booking">
        <p>{t("For free darshan, join the temple queue.")}</p>
        <a href={'#book/' + selected}>{t("Book your darshan")} <ArrowRight size={17} aria-hidden="true" /></a>
      </div>
    </div>
  </section>
}
