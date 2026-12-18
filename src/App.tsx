import { useLanguage } from './Language'
import { Booking, BookingReceipt } from './Booking'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, ArrowUpRight, CalendarDays, Languages, ChevronRight, MapPin, Menu, Phone, Ticket, X } from 'lucide-react'
import { BannerVel, Flourish } from './Art'
import { byId, chant, festivalCalendarUrl, highlights, programme } from './festival'
import { Darshan } from './Darshan'
import { Modal } from './Modal'
import hero from './assets/festival-small.png'
import smallHero from './assets/festival-small.png'
import visit from './assets/visit.webp'
import organiser from './assets/organiser.svg'
import templeEmblem from './assets/temple-emblem.png'

const links = [['Programme', '#programme'], ['Rituals', '#rituals'], ['Visit', '#visit']] as const

function Brand() {
  const { t } = useLanguage()
  return <a className="brand" href="#top"><img src={templeEmblem} alt="" width="60" height="60" />{t("Azhagan Murugan Temple")}</a>
}

function SectionHeading({ eyebrow, title, id, children }: { eyebrow: string; title: string; id: string; children?: ReactNode }) {
  return <div className="section-heading" data-reveal>
    <p className="eyebrow">{eyebrow}</p>
    <h2 id={id}>{title}</h2>
    <Flourish />
    {children && <p>{children}</p>}
  </div>
}

function Header() {
  const { t, language, toggleLanguage } = useLanguage()
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  return <header className="site-header" onKeyDown={event => {
    if (event.key === 'Escape' && open) { setOpen(false); toggle.current?.focus() }
  }}>
    <nav className="wrap header-row" aria-label={t("Main navigation")} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <Brand />
      <div id="nav-links" className={open ? 'header-links open' : 'header-links'}>
        {links.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{t(label)}</a>)}
      </div>
      <button type="button" className="language-switch" onClick={toggleLanguage}
        lang={language === 'en' ? 'ta' : 'en'} aria-label={language === 'en' ? 'தமிழுக்கு மாற்றவும்' : 'Switch to English'}>
        <Languages size={16} aria-hidden="true" />{language === 'en' ? 'தமிழ்' : 'English'}
      </button>
      <a className="button wine header-cta" href="#programme" onClick={() => setOpen(false)}>
        {t("Book Darshan")} <ChevronRight size={18} aria-hidden="true" />
      </a>
      <button type="button" className="menu-toggle" ref={toggle} aria-expanded={open} aria-controls="nav-links" aria-label={t(open ? 'Close menu' : 'Open menu')} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    </nav>
  </header>
}

function BookLink({ children }: { children?: string }) {
  const { t } = useLanguage()
  return <a className="button gold" href="#programme">{children ?? t("Book your darshan")} <ChevronRight size={18} /></a>
}

function Hero() {
  const { t } = useLanguage()
  return <>
    <section className="hero" aria-labelledby="hero-title">
      <img className="hero-photo" src={hero} srcSet={`${smallHero} 800w, ${hero} 1942w`} sizes="100vw" alt="" fetchPriority="high" width="1942" height="809" />
      <div className="wrap hero-copy">
        <p className="hero-tamil" lang="ta">தைப்பூசம் திருவிழா</p>
        <h1 id="hero-title">{t("Thaipusam")} <span>2027</span></h1>
        <p className="hero-lead">{t("A day of devotion at")}<br />{t("Azhagan Murugan Temple")}</p>
        <p className="hero-date"><CalendarDays aria-hidden="true" />{t("22 January 2027")}</p>
        <div className="hero-actions"><BookLink>{t("Book darshan")}</BookLink></div>
      </div>
    </section>

    <aside className="festival-info" aria-label={t("Festival information")}>
      <div className="festival-detail">
        <CalendarDays aria-hidden="true" />
        <div><p>{t("Date")}</p><strong><time dateTime="2027-01-22">{t("Friday, 22 January 2027")}</time></strong>
          <small>{t("Nadai thirappu 4:00 AM · Maha Abhishekam 12:30 PM")}</small></div>
      </div>
      <div className="festival-detail">
        <MapPin aria-hidden="true" />
        <div><p>{t("Location")}</p><strong>{t("Azhagan Malai, Hosur")}</strong>
          <small>{t("Bagalur Road, opposite the new Municipality")}</small></div>
      </div>
      <div className="festival-detail">
        <Phone aria-hidden="true" />
        <div><p>{t("Tickets & seva enquiries")}</p><strong><a href="tel:+919789045678">+91 97890 45678</a></strong>
          <small>{t("Temple office · 7 AM to 8 PM daily")}</small></div>
      </div>
    </aside>
  </>
}

function Rituals() {
  const { t } = useLanguage()
  return <section className="wrap section" id="rituals" aria-labelledby="rituals-title">
    <SectionHeading eyebrow={t("On the day")} title={t("Experience Thaipusam")} id="rituals-title">
      {t("Follow the kavadi procession, witness the offerings to Murugan and share a festival meal.")}
    </SectionHeading>
    <div className="ritual-grid" data-reveal>
      {highlights.map(item => <article key={item.name} className="ritual-card">
        <img src={item.image} alt={t(item.alt)} loading="lazy" />
        <div className="ritual-copy"><p lang="ta" className="ritual-tamil">{item.tamil}</p><h3>{t(item.name)}</h3></div>
      </article>)}
    </div>
    <details className="schedule" data-reveal>
      <summary><span>{t("View full ritual programme")}</span><ChevronRight /></summary>
      <ol>{programme.map(([time, title]) => <li key={time}><strong>{t(time)}</strong><span>{t(title)}</span></li>)}</ol>
    </details>
  </section>
}

function Visit() {
  const { t } = useLanguage()
  return <>
    <section className="visit" id="visit" aria-labelledby="visit-title">
      <img src={visit} alt={t("Devotees approach the temple’s colorful gopuram beneath sunlit trees")} width={1672} height={941} loading="lazy" />
      <div className="visit-copy" data-reveal>
        <p className="eyebrow">{t("Before you come")}</p>
        <h2 id="visit-title">{t("Plan your visit")}</h2>
        <p>{t("Azhagan Murugan Temple stands on a hill overlooking Hosur. You’ll find it on Bagalur Road, opposite the municipal corporation office.")}</p>
        <ul>
          <li><CalendarDays aria-hidden="true" /><a href="#rituals">{t("View the festival programme")}</a></li>
          <li><Ticket aria-hidden="true" /><a href="#programme">{t("Compare darshan timings and ticket prices")}</a></li>
        </ul>
        <strong className="location"><MapPin aria-hidden="true" />{t("Hosur, Tamil Nadu")}</strong>
      </div>
    </section>

    <aside className="organiser" aria-label={t("Event organiser")}>
      <div className="organiser-logo"><img src={organiser} alt={t("Oh My God — Yours Spiritually")} loading="lazy" /></div>
      <div className="organiser-copy"><small>{t("Organised & powered by")}</small><strong>OH MY GOD</strong><p>{t("Divine experiences, thoughtfully connected")}</p></div>
      <a href="https://omgofficial.com/" target="_blank" rel="noopener noreferrer">{t("Explore OMG")} <ArrowUpRight /></a>
    </aside>
  </>
}

function Footer() {
  const { t } = useLanguage()
  return <footer className="festival-footer" id="festival-guide">
    <div className="wrap footer-grid">
      <section className="footer-intro" aria-label={t("Festival date")}>
        <div className="footer-festival">
          <span className="footer-year"><span aria-hidden="true" />2027</span>
          <h2>{t("Thaipusam")}<br /><i>{t("Thiruvizha")}</i></h2>
          <time dateTime="2027-01-22">{t("Friday, 22 January 2027")}</time>
          <a className="calendar-link" href={festivalCalendarUrl} target="_blank" rel="noopener noreferrer"><CalendarDays size={16} aria-hidden="true" />{t("Add to Google Calendar")}</a>
        </div>
        <p className="footer-chant"><span lang="ta">{chant.call}</span><small>{chant.callRoman}</small></p>
      </section>
      <nav aria-label={t("Festival guide")} className="footer-guide">
        <h2>{t("Festival guide")}</h2>
        <a href="#programme">{t("Book your darshan")} <ChevronRight size={15} aria-hidden="true" /></a>
        <a href="#rituals">{t("Ritual programme")} <ChevronRight size={15} aria-hidden="true" /></a>
        <a href="#visit">{t("Plan your visit")} <ChevronRight size={15} aria-hidden="true" /></a>
      </nav>
      <section className="footer-hours" aria-labelledby="footer-hours-title">
        <h2 id="footer-hours-title">{t("Temple hours")} <small>{t("IST")}</small></h2>
        <dl>
          <div><dt>{t("Morning")}</dt><dd>{t("4:00 AM – 1:30 PM")}</dd></div>
          <div><dt>{t("Evening")}</dt><dd>{t("3:30 PM – 9:00 PM")}</dd></div>
        </dl>
        <div className="footer-contact">
          <Phone size={17} aria-hidden="true" />
          <div><h3>{t("Temple office")}</h3><a href="tel:+919789045678">+91 97890 45678</a><p>{t("Daily, 7 AM – 8 PM")}</p></div>
        </div>
        <div className="footer-contact">
          <MapPin size={17} aria-hidden="true" />
          <div><h3>{t("Location")}</h3><strong>{t("Azhagan Malai, Hosur")}</strong><p>{t("Bagalur Road, opposite the new Municipality")}</p></div>
        </div>
      </section>
    </div>
    <div className="footer-band">
      <div className="wrap footer-base">
        <div><Brand /><span>{t("Azhagan Malai, Hosur, Tamil Nadu")}</span></div>
        <div>
          <small>© 2027 {t("Azhagan Murugan Temple")}</small>
          <a className="footer-top" href="#top">{t("Back to top")} <ArrowUp size={15} aria-hidden="true" /></a>
        </div>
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
    history.replaceState(null, '', location.pathname + location.search)
    setFragment('')
  }, [])

  const [route, ...rest] = fragment.split('/')
  const ticket = route === 'book' ? rest.map(byId).find(Boolean) : undefined
  useEffect(() => {
    if (route === 'book' && !ticket) location.replace('#programme')
  }, [route, ticket])
  const receipt = route === 'booking' && Boolean(rest[0])

  return <div id="top">
    <a className="skip" href="#programme">{t("Skip to darshan options")}</a>
    <Header />
    <main>
      <Hero />
      <Darshan />
      <Rituals />
      <Visit />
      <section className="final-cta">
        <BannerVel />
        <div>
          <p className="eyebrow">{t("Join us on 22 January")}</p>
          <h2>{t("Ready for Thaipusam?")}</h2>
          <p>{t("Brahma Muhurtham, Special Darshan or General Darshan")}</p>
        </div>
        <BookLink />
      </section>
    </main>
    <Footer />

    {(ticket || receipt) && <Modal labelledBy="booking-title" locked={locked} dismissOnBackdrop={receipt} onClose={close}>
      {receipt
        ? <BookingReceipt key={rest[0]} id={rest[0]} onClose={close} onBusy={setLocked} />
        : ticket && <Booking key={fragment} ticket={ticket} onClose={close} onBusy={setLocked} />}
    </Modal>}
  </div>
}
