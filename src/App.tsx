import { useLanguage } from './Language'
import { Booking, BookingReceipt } from './Booking'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, CalendarDays, Clock, Languages, MapPin, Menu, Phone, Sparkles, Ticket, X } from 'lucide-react'
import { Flourish } from './Art'
import { byId, currentEvent, EVENTS, highlights, MAX_PEOPLE, programme, type EventId } from './festival'
import { Darshan } from './Darshan'
import { Modal } from './Modal'
import { MyTickets, PaymentNews, useSavedTickets } from './MyTickets'
import hero from './assets/hero-murugan.webp'
import laptopHero from './assets/hero-murugan-wide.jpg'
import visit from './assets/visit-hill.png'
import peacock from './assets/visit-peacock.webp'
import organiser from './assets/organiser.svg'
import templeEmblem from './assets/temple-emblem.png'
import ritualLamp from './assets/ritual-lamp.png'
import ritualTemple from './assets/ritual-temple.png'
import abhishekamImg from './assets/abhishekam.webp'
import kavadiImg from './assets/kavadi-dance.webp'
import annadanamImg from './assets/annadanam.webp'

const templeMapUrl = 'https://www.google.com/maps?fvr=1&pvq=Cg0vZy8xMXdmcDgzM2d3&vet=10CAAQoqAOahcKEwiQ9fOdmOKYAxUAAAAAHQAAAAAQGA..i&cs=0&um=1&ie=UTF-8&fb=1&gl=in&sa=X&ftid=0x3bae770072a144fd:0xbee1307c2a3c6335'

/** The main navigation links to this page's primary sections. */
const LINKS: Record<EventId, readonly (readonly [string, string])[]> = {
  thaipusam: [['Darshan', '#programme'], ['Events', '#events'], ['Rituals', '#rituals']],
  // The New Year page is the booking section alone: nothing else to link to.
  'new-year': [],
}

/** The temple's name: back to the top of the main page, or to the main page from /new-year. */
function Brand({ event = 'thaipusam' }: { event?: EventId }) {
  const { t } = useLanguage()
  return <a className="brand" href={event === 'new-year' ? EVENTS.thaipusam.path : '#top'}>
    <img src={templeEmblem} alt="" width="44" height="44" />
    <span className="brand-text">
      <span className="brand-name">{t("Azhagan Malai Murugan Temple")}</span>
      <span className="brand-sub">{t("HOSUR")}</span>
    </span>
  </a>
}

function SectionHeading({ eyebrow, title, id, children }: { eyebrow: string; title: string; id: string; children?: ReactNode }) {
  return <div className="section-heading" data-reveal>
    <p className="eyebrow">{eyebrow}</p>
    <h2 id={id}>{title}</h2>
    <Flourish />
    {children && <p>{children}</p>}
  </div>
}

function Header({ event }: { event: EventId }) {
  const { t, language, toggleLanguage } = useLanguage()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const navigation = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const saved = useSavedTickets()
  useLayoutEffect(() => {
    const row = navigation.current
    if (!row) return
    let active = true
    const measure = () => {
      if (!active) return
      // Measure the inline layout even while its links are in the dropdown.
      // Restore the class before painting; no duplicate or focusable hidden links.
      const wasCollapsed = row.classList.contains('is-collapsed')
      row.classList.remove('is-collapsed')
      const children = Array.from(row.children) as HTMLElement[]
      const required = children.reduce((width, child) => width + child.getBoundingClientRect().width, 0)
        + (parseFloat(getComputedStyle(row).columnGap) || 0) * (children.length - 1)
      const needsMenu = required > row.clientWidth + .5
      row.classList.toggle('is-collapsed', wasCollapsed)
      setCollapsed(needsMenu)
      if (!needsMenu) setOpen(false)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    Array.from(row.children).forEach(child => observer.observe(child))
    window.addEventListener('resize', measure)
    document.fonts.addEventListener('loadingdone', measure)
    void document.fonts.ready.then(measure)
    measure()
    return () => {
      active = false
      observer.disconnect()
      window.removeEventListener('resize', measure)
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [event, language, saved.length])
  return <header className="site-header" onKeyDown={event => {
    if (event.key === 'Escape' && open) { setOpen(false); toggle.current?.focus() }
  }}>
    <nav ref={navigation} className={`wrap header-row${collapsed ? ' is-collapsed' : ''}`} aria-label={t("Main navigation")} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <div className="header-brands">
        <Brand event={event} />
        <span className="header-divider" aria-hidden="true" />
        <a className="header-organiser" href="https://omgofficial.com/" target="_blank" rel="noopener noreferrer" aria-label={t("Oh My God — Yours Spiritually")}>
          <img src={organiser} alt={t("Oh My God — Yours Spiritually")} height="38" />
        </a>
      </div>
      <div id="nav-links" className={open ? 'header-links open' : 'header-links'}>
        {LINKS[event].map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{t(label)}</a>)}
        {saved.length > 0 && <a href="#tickets" onClick={() => setOpen(false)}>{t("My tickets")} ({saved.length})</a>}
      </div>
      <div className="header-actions">
        <button type="button" className="language-switch" onClick={toggleLanguage}
          lang={language === 'en' ? 'ta' : 'en'} aria-label={language === 'en' ? 'தமிழுக்கு மாற்றவும்' : 'Switch to English'}>
          <Languages size={15} aria-hidden="true" />{language === 'en' ? 'தமிழ்' : 'English'}
        </button>
        <a className="button header-cta" href="#programme" onClick={() => setOpen(false)}>
          {t("Book your darshan")}
        </a>
        {(LINKS[event].length > 0 || saved.length > 0) && <button type="button" className="menu-toggle" ref={toggle} aria-expanded={open} aria-controls="nav-links" aria-label={t(open ? 'Close menu' : 'Open menu')} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>}
      </div>
    </nav>
  </header>
}

/** The main page's links to New Year Darshan (top button and footer). Hidden for now; true brings them back. /new-year itself stays open. */
const SHOW_NEW_YEAR_LINKS: boolean = false

function Hero({ event: id }: { event: EventId }) {
  const { t } = useLanguage()
  const event = EVENTS[id]
  const newYear = id === 'new-year'
  return <section className="hero" aria-labelledby="hero-title">
    <picture className="hero-picture">
      <source media="(min-width: 751px)" srcSet={laptopHero} width="800" height="333" />
      <img className="hero-photo" src={hero} alt="" fetchPriority="high" width="800" height="450" />
    </picture>
    <div className="wrap hero-copy">
      <div className="hero-heading">
        <p className="hero-tamil" lang="ta">{event.tamil}</p>
        <h1 id="hero-title">{t(event.title)} <span>{event.year}</span></h1>
      </div>
      <p className="hero-lead">{t(event.lead)}</p>
      <div className="hero-actions">
        <a className="button hero-btn-primary" href="#programme">
          <span>{t(newYear ? "Book New Year darshan" : "Book your darshan")}</span>
          <span className="hero-btn-sep" aria-hidden="true" />
          <ArrowRight className="hero-btn-arrow" size={20} aria-hidden="true" />
        </a>
        {/* The other day's page: a full load, so its own tickets and title come with it. */}
        {newYear
          ? <a className="button hero-btn-secondary" href={EVENTS.thaipusam.path}>
              <CalendarDays size={18} aria-hidden="true" />
              <span>{t("Thaipusam 2027")}</span>
            </a>
          : SHOW_NEW_YEAR_LINKS && <a className="button hero-btn-newyear" href={EVENTS['new-year'].path}
              aria-label={t("Book New Year darshan") + ' · ' + t(EVENTS['new-year'].shortDate)}>
              <Sparkles className="hero-btn-newyear-icon" size={18} aria-hidden="true" />
              <span>{t("New Year Darshan")}</span>
              <span className="hero-btn-newyear-date" aria-hidden="true">{t(EVENTS['new-year'].shortDate)}</span>
              <ArrowRight className="hero-btn-arrow" size={18} aria-hidden="true" />
            </a>}
      </div>
      <aside className="hero-info-card" aria-label={t("Festival information")}>
        <div className="hero-info-item">
          <span className="hero-info-icon hero-info-icon--calendar" aria-hidden="true">
            <CalendarDays size={20} />
          </span>
          <div>
            <p className="hero-info-label">{t(newYear ? "PUJA DATE" : "FESTIVAL DATE")}</p>
            <strong className="hero-info-value"><time dateTime={event.iso}>{t(event.longDate)}</time></strong>
          </div>
        </div>
        <div className="hero-info-item">
          <span className="hero-info-icon hero-info-icon--pin" aria-hidden="true">
            <MapPin size={22} />
          </span>
          <div>
            <p className="hero-info-label">{t("LOCATION")}</p>
            <strong className="hero-info-value">{t("Azhagan Malai Murugan Temple")}</strong>
            <a className="hero-info-sub map-link" href={templeMapUrl} target="_blank" rel="noopener noreferrer">{t("Hosur, Tamil Nadu")}</a>
          </div>
        </div>
      </aside>
    </div>
  </section>
}

const PROGRAMME_BADGES: Record<string, string> = {
  '4:30 AM': 'Key Ritual',
  '12:30 PM': 'Key Ritual',
  '6:00 PM': "Don't miss",
}

const PROGRAMME_THUMBS: Record<string, string> = {
  '4:00 AM': visit,
  '4:30 AM': abhishekamImg,
  '9:00 AM': templeEmblem,
  '11:30 AM': abhishekamImg,
  '12:00 PM': kavadiImg,
  '12:30 PM': abhishekamImg,
  '1:30 PM': visit,
  '3:30 PM': templeEmblem,
  '6:00 PM': abhishekamImg,
  '9:00 PM': annadanamImg,
}

function Rituals() {
  const { t } = useLanguage()
  return <>
    <section className="wrap section" id="events" aria-labelledby="rituals-title">
      <SectionHeading eyebrow={t("On the day")} title={t("Experience Thaipusam")} id="rituals-title">
        {t("Watch the kavadi dancers, listen to a Tamil talk on Murugan and sing along with fellow devotees at the bhajan.")}
      </SectionHeading>
      <div className="ritual-grid" data-reveal>
        {highlights.map(item => <article key={item.name} className="ritual-card">
          <img src={item.image} alt={t(item.alt)} loading="lazy" />
          <div className="ritual-copy">
            <p lang="ta" className="ritual-tamil">{item.tamil}</p>
            <h3>{t(item.name)}</h3>
            <p className="ritual-time"><Clock size={15} aria-hidden="true" />{t(item.time)}</p>
          </div>
        </article>)}
      </div>
    </section>

    <section className="programme-section" id="rituals" aria-labelledby="programme-title">
      <img className="programme-lamp" src={ritualLamp} alt="" aria-hidden="true" />
      <img className="programme-temple" src={ritualTemple} alt="" aria-hidden="true" />
      <div className="wrap programme-wrap">
        <h2 id="programme-title" className="programme-title" data-reveal>{t("Ritual Programme")}</h2>
        <div className="programme-card" data-reveal>
          <ol className="programme-list">
            {programme.map(([time, title]) => {
              const badge = PROGRAMME_BADGES[time]
              const thumb = PROGRAMME_THUMBS[time] ?? templeEmblem
              return (
                <li key={time} className={badge ? 'programme-row is-highlighted' : 'programme-row'}>
                  <span className="programme-time">{t(time)}</span>
                  <span className="programme-node" aria-hidden="true"><span /></span>
                  <img className="programme-thumb" src={thumb} alt="" width="38" height="38" loading="lazy" />
                  <span className="programme-name">{t(title)}</span>
                  {badge && <span className="programme-ribbon">{t(badge)}</span>}
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  </>
}

function Visit({ event }: { event: EventId }) {
  const { t } = useLanguage()
  return <>
    <section className="visit" id="visit" aria-labelledby="visit-title">
      <div className="wrap visit-grid">
        <div className="visit-media" data-reveal>
          <img src={visit} alt="" width={1280} height={883} loading="lazy" />
        </div>
        <div className="visit-copy" data-reveal>
          <p className="eyebrow visit-eyebrow">{t("Before you come")}</p>
          <h2 id="visit-title">{t("Plan your visit")}</h2>
          <p>{t("Azhagan Malai Murugan Temple stands on a hill overlooking Hosur. You’ll find it on Bagalur Road, opposite the municipal corporation office.")}</p>
          <ul className="visit-links">
            <li>
              <span className="visit-icon" aria-hidden="true"><CalendarDays size={16} /></span>
              {event === 'thaipusam'
                ? <a href="#rituals">{t("View the festival programme")}</a>
                : <a href="/">{t("Thaipusam 2027 — 22 January")}</a>}
            </li>
            <li>
              <span className="visit-icon" aria-hidden="true"><Ticket size={16} /></span>
              <a href="#programme">{t("Compare darshan timings and ticket prices")}</a>
            </li>
          </ul>
          <a className="location map-link" href={templeMapUrl} target="_blank" rel="noopener noreferrer"><MapPin size={18} aria-hidden="true" />
            <span className="location-address">
              <strong>{t("Azhagan Malai Murugan Temple")}</strong>
              <span>{t("Opposite Hosur Corporation Office,")}</span>
              <span>{t("Bagalur Road, Hosur, Tamil Nadu.")}</span>
            </span>
          </a>
        </div>
      </div>
      <img className="visit-peacock" src={peacock} alt="" loading="lazy" />
    </section>

    <div className="organiser-section">
      <aside className="organiser" aria-label={t("Event organiser")}>
        <div className="organiser-logo"><img src={organiser} alt={t("Oh My God — Yours Spiritually")} loading="lazy" /></div>
        <div className="organiser-copy">
          <small>{t("Powered by")}</small>
          <strong>OH MY GOD</strong>
          <p>{t("Divine experiences, thoughtfully connected")}</p>
        </div>
        <a className="organiser-cta" href="https://omgofficial.com/" target="_blank" rel="noopener noreferrer">{t("Explore OMG")} <ArrowUpRight size={16} aria-hidden="true" /></a>
      </aside>
    </div>
  </>
}

/** The temple's office bearers, as the Thaipusam 2027 notice lists them. */
const committee = [
  { role: 'Dharmakartha', name: 'S. Rathinam', phone: '98427 39489' },
  { role: 'President', name: 'J. Jayakumar Reddy', phone: '98455 34150' },
  { role: 'Treasurer', name: 'G. Seenivasan', phone: '94430 57629' },
]

function Footer({ event }: { event: EventId }) {
  const { t } = useLanguage()
  return <footer className="festival-footer" id="festival-guide">
    <div className="wrap">
      <div className="footer-row">
        <Brand />
        <nav className="footer-guide" aria-label={t("Festival guide")}>
          <a href="#programme">{t("Book your darshan")}</a>
          {event === 'thaipusam'
            ? <><a href="#rituals">{t("Ritual programme")}</a>{SHOW_NEW_YEAR_LINKS && <a href="/new-year">{t("New Year Darshan")}</a>}</>
            : <a href="/">{t("Thaipusam 2027")}</a>}
          <a href="#visit">{t("Plan your visit")}</a>
        </nav>
      </div>
      <section className="footer-committee" aria-labelledby="committee-title">
        <h2 id="committee-title">{t("Temple committee")}</h2>
        <ul>
          {committee.map(member => (
            <li key={member.phone}>
              <span className="committee-role">{t(member.role)}</span>
              <strong>{t(member.name)}</strong>
              <a href={'tel:+91' + member.phone.replace(/\s/g, '')} aria-label={t("Call") + ' ' + t(member.name) + ', ' + member.phone}>
                <Phone size={14} aria-hidden="true" /><bdi>{member.phone}</bdi>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <div className="footer-base">
        <small>© 2027 {t("Azhagan Malai Murugan Temple")}</small>
        <a href="tel:+919789045678"><Phone size={14} aria-hidden="true" />{t("Temple office")} <bdi>+91 97890 45678</bdi></a>
      </div>
    </div>
  </footer>
}

/** Fade sections in as they arrive; silent when the visitor prefers less motion. */
function useReveal() {
  useEffect(() => {
    const items = document.querySelectorAll('[data-reveal]')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach(item => item.classList.add('revealed'))
      return
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target) }
      }
    }, { rootMargin: '0px 0px -6%' })
    items.forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [])
}

export default function App() {
  const { t } = useLanguage()
  // Moving between the two days is a full page load, so this is read once.
  const [event] = useState(currentEvent)
  const [fragment, setFragment] = useState(() => location.hash.slice(1))
  const [locked, setLocked] = useState(false)
  useReveal()

  useEffect(() => {
    const update = () => setFragment(location.hash.slice(1))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  // Drop the fragment without scrolling the page or leaving the popup in history.
  const close = useCallback(() => {
    // Opened from the phone's time-slot page: step back to that page instead.
    if (location.hash.startsWith('#book/') && (history.state as { darshanStep?: string } | null)?.darshanStep) {
      history.back()
      return
    }
    history.replaceState(null, '', location.pathname + location.search)
    setFragment('')
  }, [])

  const [route, ...rest] = fragment.split('/')
  const ticket = route === 'book' ? rest.map(byId).find(Boolean) : undefined
  const initialPeople = route === 'book' && rest[1] ? Math.min(MAX_PEOPLE, Math.max(1, Math.floor(Number(rest[1])) || 1)) : 1
  useEffect(() => {
    if (route === 'book' && !ticket) location.replace('#programme')
  }, [route, ticket])
  const receipt = route === 'booking' && Boolean(rest[0])
  const tickets = route === 'tickets'

  return <div id="top">
    <a className="skip" href="#programme">{t("Skip to darshan options")}</a>
    <Header event={event} />
    {/* Paid in a UPI app and never came back? Say so the moment they return. */}
    <PaymentNews active={!receipt} />
    {/* The New Year page shows only the booking section. */}
    {event === 'new-year'
      ? <main><Darshan event={event} /></main>
      : <>
        <main>
          <Hero event={event} />
          <Darshan event={event} />
          <Rituals />
          <Visit event={event} />
        </main>
        <Footer event={event} />
      </>}

    {(ticket || receipt || tickets) && <Modal labelledBy="booking-title" locked={locked} dismissOnBackdrop={receipt || tickets} onClose={close}>
      {tickets ? <MyTickets onClose={close} /> : receipt
        ? <BookingReceipt key={rest[0]} id={rest[0]} onClose={close} onBusy={setLocked} />
        : ticket && <Booking key={fragment} ticket={ticket} initialPeople={initialPeople} initialSlot={route === 'book' ? rest[2] : undefined} onClose={close} onBusy={setLocked} />}
    </Modal>}
  </div>
}
