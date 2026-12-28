import { useLanguage } from './Language'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  CalendarDays, Check, ChevronRight, Clock3, Copy, Download, LoaderCircle, Mail, MapPin,
  Minus, Pencil, Plus, RefreshCw, ShieldCheck, Smartphone, SunMedium, Ticket, UsersRound, X,
} from 'lucide-react'
import {
  byId, currentEvent, eventOf, EVENTS, isFamilyTicket, maxPeopleFor, priceFor, programmeHref, slotFor, slotText,
  type FestivalEvent, type Ticket as Item,
} from './festival'
import bookingVel from './assets/booking-vel.webp'
import ticketHeader from './assets/ticket-header.png'
import newYearTicketHeader from './assets/ticket-header-new-year.png'
import { useAvailability } from './availability'
import { indianMobile } from './phone'
import { pay, type Payer } from './razorpay'
import {
  downloadTicket, dropTicket, forgetHolder, printTicket, qrPath, recallBooker, recallHolder, receiptUrl,
  rememberBooker, rememberHolder, saveTicket, type TicketHolder,
} from './ticket'
import './booking.css'

/**
 * A booking as the admin service's public view returns it. No contact details
 * come back, and `order` is present only while there is something left to pay.
 */
type Receipt = {
  reference: string; ticket: string; ticketName: string
  people: number; donation: number; total: number
  slot?: { id: string; label: string; time: string } | null
  status: 'confirmed' | 'pending' | 'cancelled'
  order?: { id: string; key: string }
}
type Shared = { onClose: () => void; onBusy: (busy: boolean) => void }

const label = (item: Item) => item.name
/** "+91 •••••43210": enough for the devotee to recognise their number, on a screen others may see. */
const maskMobile = (mobile: string) => '+91 •••••' + mobile.replace(/\D/g, '').slice(-5)
const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100)

/**
 * Reads a booking response.
 *
 * The service reports a plain failure as `{ message }` and a rejected field as
 * express-validator's `{ errors: [...] }`, so both are unwrapped here into the
 * one sentence the devotee actually sees.
 */
async function readReceipt(response: Response): Promise<Receipt> {
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const field = Array.isArray(data?.errors) ? data.errors[0]?.msg : undefined
    throw new Error(field || data?.message || 'Unable to retrieve your booking.')
  }
  return data as Receipt
}

/**
 * Back to the ticket cards of the day this booking is for. On that day's page
 * this only changes the fragment, which closes the popup; from the other page
 * it loads the right one.
 */
function backToProgramme(event: FestivalEvent) {
  if (currentEvent() === event.id) location.hash = 'programme'
  else location.assign(programmeHref(event))
}

/** Shared chrome so the popup looks identical on the booking form and the receipt. */
export function Head({ title, note, onClose, locked, children }: {
  title: string; note: string; onClose: () => void; locked?: boolean; children?: ReactNode
}) {
  const { t } = useLanguage()
  return <header className="booking-head">
    <div className="head-row">
      <div>
        <p className="head-note"><CalendarDays size={15} aria-hidden="true" />{note}</p>
        <h2 id="booking-title">{title}</h2>
      </div>
      <img className="head-vel" src={bookingVel} alt="" width="180" height="270" />
      <button type="button" className="close-booking" onClick={onClose} disabled={locked}
        aria-label={t(locked ? 'Please wait — payment in progress' : 'Close booking')}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
    {children}
  </header>
}

/**
 * The booking just made on this page and who is paying for it. Held in memory only,
 * so checkout can be prefilled without the email ever being stored on the device.
 */
let checkoutIntent: { reference: string; payer: Payer } | undefined

/**
 * The booking sheet: one screen, then payment.
 *
 * The darshan and time slot were already chosen on the page, so they show here
 * as a summary with a "Change" link rather than being picked a second time.
 * What is left is the count and two fields — mobile first, because that is
 * where the WhatsApp ticket goes and what Razorpay locks — and one Pay button.
 * There is no separate review step: the summary is on screen the whole time.
 */
export function Booking({ ticket, initialPeople = 1, initialSlot, onClose, onBusy }: { ticket: Item; initialPeople?: number; initialSlot?: string } & Shared) {
  const { t } = useLanguage()
  const event = eventOf(ticket)
  const maxPeople = maxPeopleFor(ticket)
  const family = isFamilyTicket(ticket)
  const slot = slotFor(ticket, initialSlot)
  const left = useAvailability(ticket.capacity && slot ? ticket.id : undefined)
  const slotLeft = ticket.capacity && slot ? left?.[slot.id] : undefined
  // Never offer more devotees than the chosen slot still has room for.
  const ceiling = Math.max(1, Math.min(maxPeople, slotLeft ?? Infinity))
  const [count, setCount] = useState(Math.min(initialPeople, maxPeople))
  // The last booker on this phone, so a second booking is two taps.
  const [booker] = useState(recallBooker)
  const [name, setName] = useState(booker?.name ?? '')
  const [phone, setPhone] = useState(booker?.phone ?? '')
  const [email, setEmail] = useState('')
  const [withEmail, setWithEmail] = useState(false)
  const [touched, setTouched] = useState({ phone: false, name: false })
  const phoneInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const attempt = useRef({ fingerprint: '', key: '' })
  const heading = useRef<HTMLHeadingElement>(null)
  const problem = useRef<HTMLParagraphElement>(null)

  const people = Math.min(ceiling, Math.max(1, count))
  const total = priceFor(ticket, people) * 100
  const mobile = indianMobile(phone)
  const phoneProblem = !phone.trim() ? t('Enter your mobile number') : !mobile ? t('Enter a valid 10-digit mobile number') : ''
  const nameProblem = name.trim() ? '' : t('Enter the name for the ticket')
  useEffect(() => { onBusy(busy); return () => onBusy(false) }, [busy, onBusy])
  // Announce the sheet. The keyboard is not opened for them: it would cover the summary.
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  // The service's answer appears under the form, out of sight behind the Pay bar: bring
  // it into view. Taking the focus also closes a phone's keyboard, which would cover it.
  useEffect(() => {
    if (!error) return
    problem.current?.focus({ preventScroll: true })
    // At once, not smoothly: a busy phone can drop a smooth scroll half way.
    problem.current?.scrollIntoView({ block: 'end' })
  }, [error])
  useEffect(() => { if (withEmail) emailInput.current?.focus() }, [withEmail])

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (pending.current) return
    // Our own messages, under the field, in the devotee's language — not the browser's bubble.
    setTouched({ phone: true, name: true })
    if (phoneProblem) { phoneInput.current?.focus(); return }
    if (nameProblem) { nameInput.current?.focus(); return }
    if (emailInput.current && !emailInput.current.checkValidity()) { emailInput.current.reportValidity(); return }
    setError('')
    const data = {
      ticket: ticket.id,
      people,
      ...(slot ? { slot: slot.id } : {}),
      name: name.trim(), phone: mobile ?? phone.trim(),
      // Email is optional: sent only when the devotee gave one.
      ...(email.trim() ? { email: email.trim() } : {}),
    }
    const fingerprint = JSON.stringify(data)
    // A retry of the same details must reuse the key, so the server never
    // double-books. It travels in the body rather than a custom header, so the
    // request stays a simple one with no preflight to get wrong.
    if (attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() }
    pending.current = true
    setBusy(true)
    try {
      const result = await readReceipt(await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, requestKey: attempt.current.key }),
      }))
      // Their own details, kept on their own device: the service deliberately
      // never echoes a name or a phone back, so this is the only way the ticket
      // can carry them. See ./ticket.ts.
      rememberHolder(result.reference, { name: data.name, phone: data.phone })
      rememberBooker({ name: data.name, phone: data.phone })
      if (result.order) checkoutIntent = { reference: result.reference, payer: { name: data.name, email: data.email, mobile: mobile ?? undefined } }
      location.replace('#booking/' + result.reference)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to connect. Please try again.')
      pending.current = false
      setBusy(false)
    }
  }

  const showPhoneProblem = touched.phone && !!phoneProblem
  const showNameProblem = touched.name && !!nameProblem

  return <>
    <Head title={t(event.bookTitle)} note={t(event.longDate)} onClose={onClose} locked={busy} />

    <form className="booking-form" onSubmit={submit} noValidate>
      <div className="booking-body">
        <div className="booking-main">
          {/* What was chosen on the page. Changing it goes back there. */}
          <div className="choice-chip">
            <span className="choice-icon" aria-hidden="true"><Ticket size={18} /></span>
            <span className="choice-text">
              <b>{t(ticket.name)}</b>
              <small>
                <span className="choice-when"><CalendarDays size={13} aria-hidden="true" />{t(event.shortDate)}</span>
                <span className="choice-when"><Clock3 size={13} aria-hidden="true" />{slot ? slotText(slot, t) : t(ticket.time ?? '')}</span>
              </small>
            </span>
            <a className="choice-change" href={programmeHref(event)} aria-disabled={busy || undefined}
              onClick={click => { if (busy) click.preventDefault() }}>
              <Pencil size={14} aria-hidden="true" />{t("Change")}
            </a>
          </div>

          <div className="count-row">
            <span className="count-label" id="count-label">
              <UsersRound size={16} aria-hidden="true" />{t("Devotees")}
              <small>{t(family ? "Up to {count} per ticket" : "Up to {count} per booking").replace('{count}', String(ceiling))}</small>
            </span>
            <div className="stepper" role="group" aria-labelledby="count-label">
              <button type="button" onClick={() => setCount(people - 1)} disabled={people <= 1 || busy} aria-label={t("One devotee fewer")}><Minus size={18} /></button>
              <output className="stepper-count" aria-live="polite" aria-label={t("Number of devotees")}>{people}</output>
              <button type="button" onClick={() => setCount(people + 1)} disabled={people >= ceiling || busy} aria-label={t("One devotee more")}><Plus size={18} /></button>
            </div>
          </div>

          <h3 className="panel-title" ref={heading} tabIndex={-1}>
            {t("Your details")}<small>{t("Your ticket is sent to this number on WhatsApp")}</small>
          </h3>

          <div className="booking-fields">
            <label className="field wide"><span className="field-label">{t("Mobile number")}</span>
              <span className={'phone-input' + (showPhoneProblem ? ' is-invalid' : '')}>
                <span className="phone-prefix" aria-hidden="true">+91</span>
                <input ref={phoneInput} type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={16} placeholder="98765 43210"
                  aria-invalid={showPhoneProblem} aria-describedby={showPhoneProblem ? 'phone-problem' : undefined}
                  value={phone} onChange={field => setPhone(field.target.value)} onBlur={() => setTouched(was => ({ ...was, phone: true }))} />
              </span>
              {showPhoneProblem && <small className="field-error" id="phone-problem">{phoneProblem}</small>}
              {ticket.price === 0 && <small className="field-hint">{t("One free booking per mobile number")}</small>}</label>
            <label className="field wide"><span className="field-label">{t("Full name")}</span>
              <input ref={nameInput} autoComplete="name" autoCapitalize="words" enterKeyHint="go" required maxLength={100} pattern=".*\S.*" placeholder={t("As it should appear on the ticket")}
                aria-invalid={showNameProblem} aria-describedby={showNameProblem ? 'name-problem' : undefined}
                value={name} onChange={field => setName(field.target.value)} onBlur={() => setTouched(was => ({ ...was, name: true }))} />
              {showNameProblem && <small className="field-error" id="name-problem">{nameProblem}</small>}</label>
            {withEmail
              ? <label className="field wide"><span className="field-label">{t("Email address")} <span className="field-optional">({t("optional")})</span></span>
                  <input ref={emailInput} type="email" autoComplete="email" maxLength={254} placeholder="you@example.com"
                    value={email} onChange={field => setEmail(field.target.value)} /></label>
              : <button type="button" className="add-email" onClick={() => setWithEmail(true)}>
                  <Mail size={16} aria-hidden="true" /><span><span className="add-email-text">{t("Email address")}</span> <span className="field-optional">({t("optional")})</span></span>
                </button>}
          </div>
          <p className="field-note"><ShieldCheck size={15} aria-hidden="true" />{total === 0
            ? t("No payment needed. Your ticket is confirmed straight away.")
            : t("Secure payment by Razorpay — UPI, cards and net banking.")}</p>

          {error && <p className="booking-error is-new" role="alert" ref={problem} tabIndex={-1}>{t(error)}</p>}
        </div>

        <aside className="booking-summary" aria-label={t("Booking summary")}>
          <p className="summary-kicker"><Ticket size={14} aria-hidden="true" />{t("Your booking")}</p>
          <h3>{t(label(ticket))}</h3>
          <ul className="summary-facts">
            <li><CalendarDays size={13} aria-hidden="true" />{t(event.mediumDate)}</li>
            {slot
              ? <li><Clock3 size={13} aria-hidden="true" />{slotText(slot, t)}</li>
              : ticket.time && <li><Clock3 size={13} aria-hidden="true" />{t(ticket.time)} {t("IST")}</li>}
            <li><UsersRound size={13} aria-hidden="true" />{people} {t(people === 1 ? 'devotee' : 'devotees')}</li>
          </ul>
          <dl>
            <div><dt>{t(label(ticket))}{family ? ' · ' + t('Family ticket') : people > 1 && ' × ' + people}</dt><dd>{money(total)}</dd></div>
            <div className="summary-total"><dt>{t("Total")}</dt><dd>{money(total)}</dd></div>
          </dl>
        </aside>
      </div>

      <footer className="booking-foot">
        <p className="foot-total"><span>{t("Total payable")}</span><strong aria-live="polite">{money(total)}</strong></p>
        <button type="submit" className="button wine pay-button" disabled={busy}>
          {busy ? <><LoaderCircle className="spin" size={18} aria-hidden="true" />{t('Processing…')}</>
            : total === 0 ? t("Confirm booking") : <>{t("Pay")} <b className="amt">{money(total)}</b></>}
          {!busy && <ChevronRight size={20} aria-hidden="true" />}
        </button>
      </footer>
    </form>
  </>
}

/** Where to come, and when the doors are open. Shown on every printed ticket. */
const VENUE = {
  temple: 'Azhagan Malai Murugan Temple',
  address: 'Opposite Hosur Corporation Office, Bagalur Road, Hosur, Tamil Nadu',
  hours: 'Nadai thirappu 4:00 AM · Temple open 4:00 AM – 1:30 PM and 3:30 – 9:00 PM IST',
}

/** The QR square, drawn from the receipt link. */
function TicketCode({ reference }: { reference: string }) {
  const { t } = useLanguage()
  const url = receiptUrl(reference)
  const { path, size } = qrPath(url)
  return (
    <svg
      className="ticket-qr"
      viewBox={`-1 -1 ${size + 2} ${size + 2}`}
      role="img"
      aria-label={t("Scan to open this booking")}
      shapeRendering="crispEdges"
    >
      <rect x={-1} y={-1} width={size + 2} height={size + 2} fill="#fff" />
      <path d={path} fill="#2a1206" />
    </svg>
  )
}

/**
 * The ticket itself, for a confirmed booking.
 *
 * Laid out like a paper ticket — a body the gate reads and a stub carrying the
 * code — because that is what it becomes: the print stylesheet in booking.css
 * puts this, and only this, on an A4 page when a devotee saves it as a PDF.
 */
function TicketCard({
  receipt, item, holder, ref,
}: {
  receipt: Receipt
  item?: Item
  holder: TicketHolder | null
  ref?: React.Ref<HTMLElement>
}) {
  const { t } = useLanguage()
  const event = eventOf(item)
  return (
    <section className="ticket-card" ref={ref} aria-label={t("Your ticket") + ' · ' + t(event.name)}>
      <img className="ticket-print-header"
        src={event.id === 'new-year' ? newYearTicketHeader : ticketHeader}
        alt={t(VENUE.temple) + ' · ' + t(event.name) + ' · ' + t("Booking confirmed")} />

      <div className="ticket-body">
        <div className="ticket-main">
          <p className="ticket-kicker">{t("Darshan booking")}</p>
          <h4 className="ticket-name">{t(item ? item.name : receipt.ticketName)}</h4>

          <dl className="ticket-facts">
            {holder?.name && (
              <div>
                <dt>{t("Devotee")}</dt>
                <dd>{holder.name}</dd>
              </div>
            )}
            <div>
              <dt>{t("Date")}</dt>
              <dd>{t(event.longDate)}</dd>
            </div>
            {receipt.slot ? (
              <div>
                <dt>{t("Entry")}</dt>
                <dd>
                  <span className="ticket-time">{slotText(receipt.slot, t)}</span>
                </dd>
              </div>
            ) : item?.time && (
              <div>
                <dt>{t("Entry")}</dt>
                <dd>
                  <span className="ticket-time">{t(item.time)} {t("IST")}</span>
                </dd>
              </div>
            )}
            <div>
              <dt>{t("Devotees")}</dt>
              <dd>{receipt.people}</dd>
            </div>
            {receipt.donation > 0 && (
              <div>
                <dt>{t("Donation")}</dt>
                <dd>{money(receipt.donation)}</dd>
              </div>
            )}
            {holder?.phone && (
              <div>
                <dt>{t("Phone")}</dt>
                <dd>{holder.phone}</dd>
              </div>
            )}
            <div className="ticket-paid">
              <dt>{t(receipt.total > 0 ? 'Paid' : 'Entry')}</dt>
              <dd>{receipt.total > 0 ? money(receipt.total) : t('Free')}</dd>
            </div>
          </dl>

          <p className="ticket-where">
            <MapPin size={13} aria-hidden="true" />
            {t(VENUE.temple)} · {t(VENUE.address)}
          </p>
        </div>

        <div className="ticket-stub">
          <TicketCode reference={receipt.reference} />
          <p className="ticket-scan">{t("Scan at the entrance")}</p>
          <p className="ticket-ref-label">{t("Booking reference")}</p>
          <p className="ticket-ref">{receipt.reference}</p>
        </div>
      </div>

      <footer className="ticket-foot">
        <span>{t(VENUE.hours)}</span>
        <span className="ticket-foot-note">
          {t("Show this ticket — printed or on your phone — at the entrance.")}
        </span>
      </footer>
    </section>
  )
}

const STATUS = {
  confirmed: { title: 'Booking confirmed', tone: 'ok', line: 'Vetri Vel! We look forward to welcoming you.' },
  pending: { title: 'Payment pending', tone: 'wait', line: 'Your seat is held while the payment completes.' },
  cancelled: { title: 'Booking cancelled', tone: 'stop', line: 'This booking was cancelled. Please start a new one.' },
} as const

export function BookingReceipt({ id, onClose, onBusy }: { id: string } & Shared) {
  const { t } = useLanguage()
  const [receipt, setReceipt] = useState<Receipt>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [paying, setPaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  // Only this device knows who booked; the service never sends it back.
  const [holder, setHolder] = useState<TicketHolder | null>(() => recallHolder(id))
  const ticketRef = useRef<HTMLElement>(null)
  const inCheckout = useRef(false)
  // Ends Razorpay's window from our side, once the service knows the booking is paid.
  const closeCheckout = useRef<(() => void) | null>(null)
  // When this page started watching, so checks slow down the longer it waits.
  const watchingSince = useRef(Date.now())
  // Set when the devotee comes back from a UPI app while checkout is still open.
  const [returnedAt, setReturnedAt] = useState(0)
  // The mobile the WhatsApp ticket goes to, shown (masked) while they pay.
  const [payingFrom, setPayingFrom] = useState('')
  const recheck = useCallback(() => setRefresh(value => value + 1), [])
  const heading = useRef<HTMLHeadingElement>(null)
  const item = receipt && byId(receipt.ticket)
  // Until the booking is read, the page it was opened on is the best guess.
  const event = item ? eventOf(item) : EVENTS[currentEvent()]

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/bookings/' + encodeURIComponent(id), { signal: controller.signal }).then(readReceipt)
      .then(setReceipt).catch(cause => { if (!controller.signal.aborted) setError(cause.message) })
    return () => controller.abort()
  }, [id, refresh])

  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [receipt?.status, error])
  useEffect(() => { setHolder(recallHolder(id)) }, [id])
  // A cancelled booking has no ticket, so this device stops keeping the details.
  useEffect(() => {
    if (receipt?.status === 'cancelled') { forgetHolder(id); setHolder(null) }
  }, [receipt?.status, id])
  useEffect(() => { onBusy(paying); return () => onBusy(false) }, [paying, onBusy])
  // Keep "My tickets" on this phone in step with what the service says.
  useEffect(() => {
    if (!receipt) return
    if (receipt.status === 'cancelled') { dropTicket(id); return }
    saveTicket({
      reference: id, ticketName: item ? item.name : receipt.ticketName, people: receipt.people, status: receipt.status,
      ...(receipt.slot ? { slot: { label: receipt.slot.label, time: receipt.slot.time } } : {}),
    })
  }, [receipt, id, item])

  const openPayment = useCallback(async (payer?: Payer) => {
    if (!receipt?.order || inCheckout.current) return
    inCheckout.current = true
    setPaying(true)
    setError('')
    try {
      // A later "Pay now" on this device still knows the name and mobile from the booking.
      const who = payer ?? { name: holder?.name, mobile: indianMobile(holder?.phone ?? '') ?? undefined }
      setPayingFrom(who.mobile ?? '')
      const payment = await pay(receipt.order, receipt.total, item?.name || eventOf(item).name + ' ticket', who,
        close => { closeCheckout.current = close })
      if (payment) {
        setReceipt(await readReceipt(await fetch('/api/bookings/' + encodeURIComponent(id) + '/verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payment),
        })))
      } else setRefresh(value => value + 1)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Please check your booking status.') }
    finally { inCheckout.current = false; closeCheckout.current = null; setReturnedAt(0); setPaying(false) }
  }, [id, item, receipt, holder])

  // Carry straight on into checkout when the booking was just created here.
  useEffect(() => {
    if (receipt?.order && checkoutIntent?.reference === id) {
      const { payer } = checkoutIntent
      checkoutIntent = undefined
      void openPayment(payer)
    }
  }, [receipt, id, openPayment])

  /*
   * A UPI payment often finishes in GPay or PhonePe, and the devotee may come
   * back much later, or never (the webhook, the service's own sweep and the
   * WhatsApp ticket cover that). While this page is open and the booking is
   * still pending it keeps asking: every 5 s for two minutes, every 15 s up to
   * a quarter of an hour, then once a minute. It skips a turn while the page is
   * hidden, and asks at once when the devotee comes back to it.
   */
  useEffect(() => {
    if (!receipt || receipt.status !== 'pending' || paying) return
    const waited = Date.now() - watchingSince.current
    const wait = waited < 2 * 60_000 ? 5_000 : waited < 15 * 60_000 ? 15_000 : 60_000
    const timer = setTimeout(() => { if (!document.hidden) recheck() }, wait)
    return () => clearTimeout(timer)
  }, [receipt, paying, refresh, recheck])

  // Back from the UPI app (or the browser restored this page): look straight away.
  const pendingNow = receipt?.status === 'pending'
  useEffect(() => {
    if (!pendingNow) return
    const back = () => {
      if (document.hidden) return
      if (inCheckout.current) setReturnedAt(Date.now())
      recheck()
    }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('focus', back)
    window.addEventListener('pageshow', back)
    return () => {
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('focus', back)
      window.removeEventListener('pageshow', back)
    }
  }, [pendingNow, recheck])

  // Back while Razorpay's window is still open: check every 4 s for three minutes,
  // since the window itself may never hear back from the UPI app.
  useEffect(() => {
    if (!paying || !returnedAt || receipt?.status !== 'pending') return
    if (Date.now() - returnedAt > 3 * 60_000) return
    const timer = setTimeout(recheck, 4_000)
    return () => clearTimeout(timer)
  }, [paying, returnedAt, receipt, refresh, recheck])

  // The service says it is paid: close Razorpay's window and show the ticket.
  useEffect(() => {
    if (paying && receipt?.status === 'confirmed') closeCheckout.current?.()
  }, [paying, receipt?.status])

  const copy = async () => {
    try { await navigator.clipboard.writeText(id); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { setCopied(false) }
  }

  // A real PDF file when the ticket card can be fetched; the print dialog
  // (where "Save as PDF" is one choice) only if it cannot.
  const saveTicketFile = async () => {
    if (!receipt || saving) return
    setSaving(true)
    const saved = await downloadTicket(receipt.reference, event.filePrefix).catch(() => false)
    setSaving(false)
    if (!saved && ticketRef.current) printTicket(ticketRef.current, receipt.reference, event.filePrefix)
  }

  const state = receipt ? STATUS[receipt.status] : null
  const confirmed = receipt?.status === 'confirmed'
  // While Razorpay's sheet is open, this page only has to say what is going on.
  const completing = paying && receipt?.status === 'pending'
  const watching = receipt?.status === 'pending' && !paying
  const whatsappTo = payingFrom || indianMobile(holder?.phone ?? '') || ''

  return <>
    <Head title={t("Your booking")} note={t(event.note)} onClose={onClose} locked={paying} />
    <div className="booking-body receipt-body">
      <div className="receipt" aria-live="polite">
        <div className="receipt-overview">
          {state && <span className={'receipt-mark ' + state.tone} aria-hidden="true">
            {receipt?.status === 'confirmed' ? <Check size={30} strokeWidth={2.6} /> : <Ticket size={28} />}
          </span>}
          <h3 ref={heading} tabIndex={-1}>
            {t(error ? 'We could not check this booking' : !receipt ? 'Checking your booking…' : completing ? 'Completing payment…' : confirmed ? 'Booking confirmed' : state!.title)}
          </h3>
          {error && <p className="booking-error" role="alert">{t(error)}</p>}
          {completing && !error && <p className="receipt-line">{t("Finish paying in the Razorpay window. Please don't close this page.")}</p>}
          {(completing || watching) && !error && <p className="receipt-upi"><Smartphone size={16} aria-hidden="true" />
            <span>{whatsappTo
              ? t("Paid in GPay or PhonePe? Come back here — or just wait: your ticket will be sent on WhatsApp to {number}.").replace('{number}', maskMobile(whatsappTo))
              : t("Paid in GPay or PhonePe? Come back here — or just wait: your ticket will be sent on WhatsApp.")}</span></p>}
          {receipt && !confirmed && !completing && !error && <p className="receipt-line">{t(state!.line)}</p>}
          {watching && !error && <p className="receipt-watch"><LoaderCircle className="spin" size={16} aria-hidden="true" />
            {t("Already paid? Confirming with your bank can take a minute — this page updates by itself.")}</p>}
          {confirmed && <p className="receipt-line">{t(state!.line)}</p>}
          {/* A confirmed booking carries its reference on the ticket below. */}
          {receipt && !confirmed && <>
            <div className="reference">
              <span>{t("Booking reference")}</span>
              <strong>{receipt.reference}</strong>
              <button type="button" onClick={copy}>{copied ? <><Check size={14} aria-hidden="true" />{t("Copied")}</> : <><Copy size={14} aria-hidden="true" />{t("Copy")}</>}</button>
            </div>
            <p className="receipt-keep">{t("Keep this reference — reopen this page any time to check your booking.")}</p>
          </>}
        </div>

        {confirmed && receipt && <section className="gate-pass" aria-label={t("Entry pass")}>
          <TicketCode reference={receipt.reference} />
          <div className="gate-pass-text">
            <p className="gate-pass-title">{t("Show this QR at the entrance")}</p>
            <p className="gate-pass-hint"><SunMedium size={15} aria-hidden="true" />{t("Turn your screen brightness up so it scans quickly.")}</p>
            <p className="gate-pass-hint"><Ticket size={15} aria-hidden="true" />{t("Saved on this phone under My tickets.")}</p>
          </div>
        </section>}
        {confirmed && receipt && <TicketCard ref={ticketRef} receipt={receipt} item={item} holder={holder} />}
        {receipt &&
            <dl className="receipt-detail">
              {confirmed && <div><dt>{t("Booking reference")}</dt><dd>{receipt.reference}</dd></div>}
              {confirmed && holder?.name && <div><dt>{t("Devotee")}</dt><dd>{holder.name}</dd></div>}
              <div><dt>{t("Booking")}</dt><dd>{t(item ? item.name : receipt.ticketName)}</dd></div>
              {receipt.slot
                ? <div><dt>{t("Entry")}</dt><dd>{slotText(receipt.slot, t)}</dd></div>
                : item?.time && <div><dt>{t("Entry")}</dt><dd>{t(item.time)} {t("IST")}</dd></div>}
              <div><dt>{t("Devotees")}</dt><dd>{receipt.people}</dd></div>
              <div><dt>{t("Date")}</dt><dd>{t(event.date)}</dd></div>
              {receipt.donation > 0 && <div><dt>{t("Donation")}</dt><dd>{money(receipt.donation)}</dd></div>}
              <div className="summary-total"><dt>{t("Total")}</dt><dd>{money(receipt.total)}</dd></div>
            </dl>}

        <div className="receipt-controls">
          {receipt && (
            <div className="receipt-actions">
              {receipt.order && <button type="button" className="button wine" onClick={() => void openPayment()} disabled={paying}>
                {paying ? t('Razorpay checkout open…') : t('Pay') + ' ' + money(receipt.total)}{!paying && <ChevronRight size={18} aria-hidden="true" />}
              </button>}
              {confirmed && <button type="button" className="button wine" onClick={saveTicketFile} disabled={saving}>
                <Download size={18} aria-hidden="true" />{t(saving ? "Preparing ticket…" : "Download ticket")}
              </button>}
              {receipt.status === 'cancelled' && <a className="button wine" href={programmeHref(event)}>{t("Start a new booking")} <ChevronRight size={18} aria-hidden="true" /></a>}
            </div>
          )}

          <div className="receipt-links">
            {(error || receipt?.status === 'pending') && <button type="button" className="ghost-button" disabled={paying}
              onClick={() => { setError(''); setRefresh(refresh + 1) }}><RefreshCw size={15} aria-hidden="true" />{t("Check again")}</button>}
            {confirmed && <button type="button" className="ghost-button" onClick={copy}>
              {copied ? <><Check size={15} aria-hidden="true" />{t("Reference copied")}</> : <><Copy size={15} aria-hidden="true" />{t("Copy reference")}</>}
            </button>}
            <button type="button" className="ghost-button" onClick={() => backToProgramme(event)} disabled={paying}>{t("Back to booking")}</button>
          </div>
        </div>
      </div>
    </div>
  </>
}
