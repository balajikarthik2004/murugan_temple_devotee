import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft, CalendarDays, Check, ChevronRight, Clock3, Copy, Download, Heart, MapPin,
  Minus, Phone, Plus, RefreshCw, ShieldCheck, Ticket, UsersRound, X,
} from 'lucide-react'
import {
  byId, festivalCalendarUrl, DONATIONS, MAX_PEOPLE, type Ticket as Item,
} from './festival'
import bookingVel from './assets/booking-vel.webp'
import { pay } from './razorpay'
import {
  forgetHolder, printTicket, qrPath, recallHolder, receiptUrl, rememberHolder,
  type TicketHolder,
} from './ticket'
import './booking.css'

/**
 * A booking as the admin service's public view returns it. No contact details
 * come back, and `order` is present only while there is something left to pay.
 */
type Receipt = {
  reference: string; ticket: string; ticketName: string
  people: number; donation: number; total: number
  status: 'confirmed' | 'pending' | 'cancelled'
  order?: { id: string; key: string }
}
type Shared = { onClose: () => void; onBusy: (busy: boolean) => void }

const label = (item: Item) => item.name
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

/** Shared chrome so the popup looks identical on the booking form and the receipt. */
function Head({ title, note, onClose, locked, children }: {
  title: string; note: string; onClose: () => void; locked?: boolean; children?: ReactNode
}) {
  return <header className="booking-head">
    <div className="head-row">
      <div>
        <p className="head-note"><CalendarDays size={15} aria-hidden="true" />{note}</p>
        <h2 id="booking-title">{title}</h2>
      </div>
      <img className="head-vel" src={bookingVel} alt="" width="180" height="270" />
      <button type="button" className="close-booking" onClick={onClose} disabled={locked}
        aria-label={locked ? 'Please wait — payment in progress' : 'Close booking'}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
    {children}
  </header>
}

const FLOW = ['Details', 'Donation', 'Payment'] as const
const PANEL = [
  { title: 'Your details', hint: 'For your ticket and festival-day updates' },
  { title: 'Would you like to donate?', hint: 'Optional — it goes straight to the temple' },
]
const DONATE = 1

function Rail({ step }: { step: number }) {
  return <ol className="book-rail">
    {FLOW.map((name, index) => {
      const state = step > index ? 'done' : step === index ? 'now' : 'next'
      return <li key={name} className={state} aria-current={state === 'now' ? 'step' : undefined}>
        <span className="rail-n" aria-hidden="true">{state === 'done' ? <Check size={12} strokeWidth={3.5} /> : index + 1}</span>
        <span className="rail-name">{name}</span>
      </li>
    })}
  </ol>
}

let checkoutIntent: string | undefined

export function Booking({ ticket, onClose, onBusy }: { ticket: Item } & Shared) {
  const [step, setStep] = useState(0)
  const [count, setCount] = useState('1')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const attempt = useRef({ fingerprint: '', key: '' })
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  // Always send a usable number, whatever is half-typed in the field.
  const people = Math.min(MAX_PEOPLE, Math.max(1, Math.floor(Number(count)) || 1))
  const rupees = Number(amount)
  const donation = amount && rupees > 0 ? Math.round(rupees * 100) : 0
  const total = ticket.price * 100 * people + donation
  const panel = PANEL[step]

  useEffect(() => { onBusy(busy); return () => onBusy(false) }, [busy, onBusy])
  // Announce each panel, and put the keyboard back at the top of it.
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [step])

  /** Move between panels. Leaving the details panel means passing its validation first. */
  function go(to: number) {
    if (busy) return
    if (to > step && step === 0 && !form.current?.reportValidity()) return
    setError('')
    setStep(Math.min(DONATE, Math.max(0, to)))
  }

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault()
    // Enter inside a field should walk the flow forward, not book half a basket.
    if (step < DONATE) { go(step + 1); return }
    if (pending.current) return
    setError('')
    const data = {
      ticket: ticket.id,
      people,
      name: name.trim(), email: email.trim(), phone: phone.trim(),
      donation,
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
      if (result.order) checkoutIntent = result.reference
      location.replace('#booking/' + result.reference)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to connect. Please try again.')
      pending.current = false
      setBusy(false)
    }
  }

  return <>
    <Head title="Book your Thaipusam darshan" note="Friday, 22 January 2027" onClose={onClose} locked={busy}>
      <Rail step={step} />
    </Head>

    <form className="booking-form" ref={form} onSubmit={submit}>
      <div className="booking-body">
        <div className="booking-main">
          {/* Keyed on the step so React remounts it and the panel animates in. */}
          <div className="panel" key={step}>
          <h3 className="panel-title" ref={heading} tabIndex={-1}>
            {panel.title}<small>{panel.hint}</small>
          </h3>

          {step === 0 && <>
            <div className="count-row">
              <span className="count-label"><UsersRound size={15} aria-hidden="true" />How many devotees?</span>
              <div className="stepper">
                <button type="button" onClick={() => setCount(String(people - 1))} disabled={people <= 1} aria-label="One devotee fewer"><Minus size={15} /></button>
                <input type="number" inputMode="numeric" min="1" max={MAX_PEOPLE} step="1" value={count}
                  aria-label="Number of devotees" onChange={field => setCount(field.target.value)} onBlur={() => setCount(String(people))} />
                <button type="button" onClick={() => setCount(String(people + 1))} disabled={people >= MAX_PEOPLE} aria-label="One devotee more"><Plus size={15} /></button>
              </div>
              <small>Up to {MAX_PEOPLE} per booking</small>
            </div>
            <div className="booking-fields">
              <label className="field wide"><span className="field-label">Full name</span>
                <input autoComplete="name" required maxLength={100} pattern=".*\S.*" placeholder="As it should appear on the ticket"
                  value={name} onChange={field => setName(field.target.value)} /></label>
              <label className="field"><span className="field-label">Email address</span>
                <input type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com"
                  value={email} onChange={field => setEmail(field.target.value)} /></label>
              <label className="field"><span className="field-label">Phone number</span>
                <input type="tel" autoComplete="tel" required pattern="[+]?[0-9 \(\)\-]{7,20}" placeholder="+91 98765 43210"
                  value={phone} onChange={field => setPhone(field.target.value)} /></label>
            </div>
            <p className="field-note"><ShieldCheck size={14} aria-hidden="true" />Used only to send this ticket and festival-day updates. Never shared.</p>
          </>}

          {step === DONATE && <div className="donation-block">
            <div className="chip-row">
              {DONATIONS.map(value => {
                const on = amount === String(value)
                return <button type="button" key={value} className={on ? 'chosen' : undefined} aria-pressed={on}
                  onClick={() => setAmount(on ? '' : String(value))}>{money(value * 100)}</button>
              })}
              <label className="donation-other">
                <span className="sr-only">Another amount in rupees</span>
                <i aria-hidden="true">₹</i>
                <input type="number" min="1" max="999999" step="1" inputMode="numeric" placeholder="Other"
                  value={DONATIONS.includes(Number(amount)) ? '' : amount}
                  onChange={field => setAmount(field.target.value)} />
              </label>
            </div>
            <p className="donation-lead">
              <Heart size={14} aria-hidden="true" />
              {donation > 0
                ? <>Thank you — {money(donation)} will be added to your booking. Tap the amount again to remove it.</>
                : <>Pick an amount to add it, or carry straight on to payment.</>}
            </p>
            <p className="payment-note">
              <ShieldCheck size={15} aria-hidden="true" />Razorpay opens securely over this page. Your card details never reach the temple.
            </p>
          </div>}

          </div>

          {error && <p className="booking-error" role="alert">{error}</p>}
        </div>

        <aside className="booking-summary" data-step={step} aria-label="Booking summary">
          <p className="summary-kicker"><Ticket size={14} aria-hidden="true" />Your booking</p>
          <h3>{label(ticket)}</h3>
          <ul className="summary-facts">
            <li><CalendarDays size={13} aria-hidden="true" />Fri, 22 January 2027</li>
            {ticket.time && <li><Clock3 size={13} aria-hidden="true" />{ticket.time} IST</li>}
            <li><UsersRound size={13} aria-hidden="true" />{people} {people === 1 ? 'devotee' : 'devotees'}</li>
          </ul>
          <dl>
            <div><dt>{label(ticket)}{people > 1 && ' × ' + people}</dt><dd>{money(ticket.price * 100 * people)}</dd></div>
            {donation > 0 && <div><dt>Donation</dt><dd>{money(donation)}</dd></div>}
            <div className="summary-total"><dt>Total</dt><dd>{money(total)}</dd></div>
          </dl>
          <p className="summary-trust"><ShieldCheck size={13} aria-hidden="true" />Secure payment by Razorpay</p>
        </aside>
      </div>

      <footer className="booking-foot">
        <p className="foot-total"><span>Total payable</span><strong aria-live="polite">{money(total)}</strong></p>
        <div className="foot-actions">
          {step > 0 && <button type="button" className="ghost-button back" onClick={() => go(step - 1)} disabled={busy}>
            <ArrowLeft size={16} aria-hidden="true" />Back
          </button>}
          {/*
            The keys matter. Without them React keeps one <button> element and
            only patches its attributes, so the click that moves us off the
            details panel lands on a node that has just lost type="button" —
            the browser then treats it as the form's submit button and books
            the moment the devotee asks for the donation panel. Distinct keys
            mount a fresh element instead, and both types are spelled out so
            neither depends on the default.
          */}
          {step < DONATE
            ? <button key="next" type="button" className="button wine" onClick={() => go(step + 1)}>
                Continue to donation<ChevronRight size={18} aria-hidden="true" />
              </button>
            : <button key="confirm" type="submit" className="button wine" disabled={busy}>
                {busy ? 'Processing…' : <>Pay <b className="amt">{money(total)}</b></>}
                {!busy && <ChevronRight size={18} aria-hidden="true" />}
              </button>}
        </div>
      </footer>
    </form>
  </>
}

/** Where to come, and when the doors are open. Shown on every printed ticket. */
const VENUE = {
  temple: 'Azhagan Murugan Temple',
  place: 'Azhagan Malai, Bagalur Road, Hosur',
  hint: 'Opposite the new Municipality',
  hours: 'Nadai thirappu 4:00 AM · Temple open 4:00 AM – 1:30 PM and 3:30 – 9:00 PM IST',
}

/** The QR square, drawn from the receipt link. */
function TicketCode({ reference }: { reference: string }) {
  const url = receiptUrl(reference)
  const { path, size } = qrPath(url)
  return (
    <svg
      className="ticket-qr"
      viewBox={`-1 -1 ${size + 2} ${size + 2}`}
      role="img"
      aria-label="Scan to open this booking"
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
  return (
    <section className="ticket-card" ref={ref} aria-label="Your Thaipusam ticket">
      <header className="ticket-banner">
        <div>
          <p className="ticket-temple">{VENUE.temple}</p>
          <p className="ticket-festival">
            Thaipusam 2027 <span lang="ta">· தைப்பூசம்</span>
          </p>
        </div>
        <p className="ticket-admits">
          Admits <strong>{receipt.people}</strong>
        </p>
      </header>

      <div className="ticket-body">
        <div className="ticket-main">
          <p className="ticket-kicker">Darshan booking</p>
          <h4 className="ticket-name">{item ? item.name : receipt.ticketName}</h4>

          <dl className="ticket-facts">
            {holder?.name && (
              <div>
                <dt>Devotee</dt>
                <dd>{holder.name}</dd>
              </div>
            )}
            <div>
              <dt>Date</dt>
              <dd>Friday, 22 January 2027</dd>
            </div>
            {item?.time && (
              <div>
                <dt>Entry</dt>
                <dd>
                  <span className="ticket-time">{item.time} IST</span>
                </dd>
              </div>
            )}
            <div>
              <dt>Devotees</dt>
              <dd>{receipt.people}</dd>
            </div>
            {receipt.donation > 0 && (
              <div>
                <dt>Donation</dt>
                <dd>{money(receipt.donation)}</dd>
              </div>
            )}
            {holder?.phone && (
              <div>
                <dt>Phone</dt>
                <dd>{holder.phone}</dd>
              </div>
            )}
            <div className="ticket-paid">
              <dt>{receipt.total > 0 ? 'Paid' : 'Entry'}</dt>
              <dd>{receipt.total > 0 ? money(receipt.total) : 'Free'}</dd>
            </div>
          </dl>

          <p className="ticket-where">
            <MapPin size={13} aria-hidden="true" />
            {VENUE.place} · {VENUE.hint}
          </p>
        </div>

        <div className="ticket-stub">
          <TicketCode reference={receipt.reference} />
          <p className="ticket-scan">Scan at the entrance</p>
          <p className="ticket-ref-label">Booking reference</p>
          <p className="ticket-ref">{receipt.reference}</p>
        </div>
      </div>

      <footer className="ticket-foot">
        <span>{VENUE.hours}</span>
        <span className="ticket-foot-note">
          Show this ticket — printed or on your phone — at the entrance.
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
  const [receipt, setReceipt] = useState<Receipt>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [paying, setPaying] = useState(false)
  const [copied, setCopied] = useState(false)
  // Only this device knows who booked; the service never sends it back.
  const [holder, setHolder] = useState<TicketHolder | null>(() => recallHolder(id))
  const ticketRef = useRef<HTMLElement>(null)
  const inCheckout = useRef(false)
  const polls = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const item = receipt && byId(receipt.ticket)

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

  const openPayment = useCallback(async () => {
    if (!receipt?.order || inCheckout.current) return
    inCheckout.current = true
    setPaying(true)
    setError('')
    try {
      const payment = await pay(receipt.order, receipt.total, item?.name || 'Thaipusam ticket')
      if (payment) {
        setReceipt(await readReceipt(await fetch('/api/bookings/' + encodeURIComponent(id) + '/verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payment),
        })))
      } else setRefresh(value => value + 1)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Please check your booking status.') }
    finally { inCheckout.current = false; setPaying(false) }
  }, [id, item, receipt])

  // Carry straight on into checkout when the booking was just created here.
  useEffect(() => {
    if (receipt?.order && checkoutIntent === id) { checkoutIntent = undefined; void openPayment() }
  }, [receipt, id, openPayment])

  // A payment may also land through the gateway's webhook — look again, for a while.
  useEffect(() => {
    if (!receipt || receipt.status !== 'pending' || paying || polls.current >= 25) return
    const timer = setTimeout(() => { polls.current += 1; setRefresh(value => value + 1) }, 12000)
    return () => clearTimeout(timer)
  }, [receipt, paying])

  const copy = async () => {
    try { await navigator.clipboard.writeText(id); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { setCopied(false) }
  }

  const state = receipt ? STATUS[receipt.status] : null
  const confirmed = receipt?.status === 'confirmed'

  return <>
    <Head title="Your booking" note="Thaipusam · 22 January 2027" onClose={onClose} locked={paying} />
    <div className="booking-body receipt-body">
      <div className="receipt" aria-live="polite">
        <div className="receipt-overview">
          {state && <span className={'receipt-mark ' + state.tone} aria-hidden="true">
            {receipt?.status === 'confirmed' ? <Check size={30} strokeWidth={2.6} /> : <Ticket size={28} />}
          </span>}
          <h3 ref={heading} tabIndex={-1}>
            {error ? 'We could not check this booking' : !receipt ? 'Checking your booking…' : state!.title}
          </h3>
          {error && <p className="booking-error" role="alert">{error}</p>}
          {receipt && !error && <p className="receipt-line">{state!.line}</p>}
          {/* A confirmed booking carries its reference on the ticket below. */}
          {receipt && !confirmed && <>
            <div className="reference">
              <span>Booking reference</span>
              <strong>{receipt.reference}</strong>
              <button type="button" onClick={copy}>{copied ? <><Check size={14} aria-hidden="true" />Copied</> : <><Copy size={14} aria-hidden="true" />Copy</>}</button>
            </div>
            <p className="receipt-keep">Keep this reference — reopen this page any time to check your booking.</p>
          </>}
          {confirmed && <p className="receipt-keep">
            Your ticket is below. Save or print it, or reopen this page any time —
            the code on it always shows the booking as it stands.
          </p>}
        </div>

        {confirmed && receipt
          ? <TicketCard ref={ticketRef} receipt={receipt} item={item} holder={holder} />
          : receipt &&
            <dl className="receipt-detail">
              <div><dt>Booking</dt><dd>{item ? item.name : receipt.ticketName}</dd></div>
              {item?.time && <div><dt>Entry</dt><dd>{item.time} IST</dd></div>}
              <div><dt>Devotees</dt><dd>{receipt.people}</dd></div>
              <div><dt>Date</dt><dd>22 January 2027</dd></div>
              {receipt.donation > 0 && <div><dt>Donation</dt><dd>{money(receipt.donation)}</dd></div>}
              <div className="summary-total"><dt>Total</dt><dd>{money(receipt.total)}</dd></div>
            </dl>}

        {confirmed && !holder && <p className="ticket-nodetails">
          <Phone size={13} aria-hidden="true" />
          This ticket was opened on a different device, so it does not carry the
          devotee's name. It is still valid — the reference and the code are what
          the entrance checks.
        </p>}

        <div className="receipt-controls">
          {receipt && (
            <div className="receipt-actions">
              {receipt.order && <button type="button" className="button wine" onClick={openPayment} disabled={paying}>
                {paying ? 'Razorpay checkout open…' : 'Pay ' + money(receipt.total)}{!paying && <ChevronRight size={18} aria-hidden="true" />}
              </button>}
              {confirmed && <button type="button" className="button wine"
                onClick={() => ticketRef.current && printTicket(ticketRef.current, receipt.reference)}>
                <Download size={16} aria-hidden="true" />Download ticket
              </button>}
              {confirmed && <a className="button gold" href={festivalCalendarUrl} target="_blank" rel="noopener noreferrer">
                <CalendarDays size={16} aria-hidden="true" />Add to Google Calendar
              </a>}
              {receipt.status === 'cancelled' && <a className="button wine" href="#programme">Start a new booking <ChevronRight size={18} aria-hidden="true" /></a>}
            </div>
          )}

          <div className="receipt-links">
            {(error || receipt?.status === 'pending') && <button type="button" className="ghost-button" disabled={paying}
              onClick={() => { setError(''); setRefresh(refresh + 1) }}><RefreshCw size={15} aria-hidden="true" />Check again</button>}
            {confirmed && <button type="button" className="ghost-button" onClick={copy}>
              {copied ? <><Check size={15} aria-hidden="true" />Reference copied</> : <><Copy size={15} aria-hidden="true" />Copy reference</>}
            </button>}
            <button type="button" className="ghost-button" onClick={onClose} disabled={paying}>Back to the festival</button>
          </div>
        </div>
      </div>
    </div>
  </>
}
