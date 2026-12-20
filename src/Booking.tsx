import { useLanguage } from './Language'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft, CalendarDays, Check, ChevronRight, Clock3, Copy, Download, MapPin,
  Minus, Phone, Plus, RefreshCw, ShieldCheck, Ticket, UsersRound, X,
} from 'lucide-react'
import {
  byId, festivalCalendarUrl, DONATIONS, isFamilyTicket, maxPeopleFor, priceFor, slotFor, type Ticket as Item,
} from './festival'
import bookingVel from './assets/booking-vel.webp'
import { pay } from './razorpay'
import {
  downloadTicket, forgetHolder, printTicket, qrPath, recallHolder, receiptUrl, rememberHolder,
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
  slot?: { id: string; label: string; time: string } | null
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

const FLOW = ['Details', 'Confirmation'] as const
const PANEL = [
  { title: 'Your details', hint: 'For your ticket and festival-day updates' },
  { title: 'Review your booking', hint: '' },
]
const REVIEW = 1

function Rail({ step }: { step: number }) {
  const { t } = useLanguage()
  return <ol className="book-rail">
    {FLOW.map((name, index) => {
      const state = step > index ? 'done' : step === index ? 'now' : 'next'
      return <li key={name} className={state} aria-current={state === 'now' ? 'step' : undefined}>
        <span className="rail-n" aria-hidden="true">{state === 'done' ? <Check size={12} strokeWidth={3.5} /> : index + 1}</span>
        <span className="rail-name">{t(name)}</span>
      </li>
    })}
  </ol>
}

let checkoutIntent: string | undefined

export function Booking({ ticket, initialPeople = 1, initialSlot, onClose, onBusy }: { ticket: Item; initialPeople?: number; initialSlot?: string } & Shared) {
  const { t } = useLanguage()
  const [step, setStep] = useState(0)
  const maxPeople = maxPeopleFor(ticket)
  const family = isFamilyTicket(ticket)
  const [count, setCount] = useState(String(Math.min(initialPeople, maxPeople)))
  const [slotId, setSlotId] = useState(slotFor(ticket, initialSlot)?.id)
  const slot = slotFor(ticket, slotId)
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
  const people = Math.min(maxPeople, Math.max(1, Math.floor(Number(count)) || 1))
  const rupees = Number(amount)
  const donation = amount && rupees > 0 ? Math.round(rupees * 100) : 0
  const ticketTotal = priceFor(ticket, people) * 100
  const total = ticketTotal + donation
  const panel = PANEL[step]

  useEffect(() => { onBusy(busy); return () => onBusy(false) }, [busy, onBusy])
  // Announce each panel, and put the keyboard back at the top of it.
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [step])

  /** Move between panels. Leaving the details panel means passing its validation first. */
  function go(to: number) {
    if (busy) return
    if (to > step && step === 0 && !form.current?.reportValidity()) return
    setError('')
    setStep(Math.min(REVIEW, Math.max(0, to)))
  }

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault()
    // Enter inside a field should walk the flow forward, not book half a basket.
    if (step < REVIEW) { go(step + 1); return }
    if (pending.current) return
    setError('')
    const data = {
      ticket: ticket.id,
      people,
      ...(slot ? { slot: slot.id } : {}),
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

  const summary = (
    <aside className="booking-summary" data-step={step} aria-label={t("Booking summary")}>
      <p className="summary-kicker"><Ticket size={14} aria-hidden="true" />{t("Your booking")}</p>
      <h3>{t(label(ticket))}</h3>
      {step === REVIEW && <p className="review-holder">{name.trim()} · {phone.trim()}<br />{email.trim()}</p>}
      <ul className="summary-facts">
        <li><CalendarDays size={13} aria-hidden="true" />{t("Fri, 22 January 2027")}</li>
        {slot
          ? <li><Clock3 size={13} aria-hidden="true" />{t(slot.label)} · {t(slot.time)}</li>
          : ticket.time && <li><Clock3 size={13} aria-hidden="true" />{t(ticket.time)} {t("IST")}</li>}
        <li><UsersRound size={13} aria-hidden="true" />{people} {t(people === 1 ? 'devotee' : 'devotees')}</li>
      </ul>
      <dl>
        <div><dt>{t(label(ticket))}{family ? ' · ' + t('Family ticket') : people > 1 && ' × ' + people}</dt><dd>{money(ticketTotal)}</dd></div>
        {donation > 0 && <div><dt>{t("Donation")}</dt><dd>{money(donation)}</dd></div>}
        <div className="summary-total"><dt>{t("Total")}</dt><dd>{money(total)}</dd></div>
      </dl>
      {step === 0 && <p className="summary-trust"><ShieldCheck size={13} aria-hidden="true" />{t("Secure payment by Razorpay")}</p>}
    </aside>
  )

  return <>
    <Head title={t("Book your Thaipusam darshan")} note={t("Friday, 22 January 2027")} onClose={onClose} locked={busy}>
      <Rail step={step} />
    </Head>

    <form className={step === REVIEW ? 'booking-form review-form' : 'booking-form'} ref={form} onSubmit={submit}>
      <div className="booking-content">
      <div className={step === REVIEW ? "booking-body booking-review" : "booking-body"}>
        <div className="booking-main">
          {/* Keyed on the step so React remounts it and the panel animates in. */}
          <div className="panel" key={step}>
          <h3 className="panel-title" ref={heading} tabIndex={-1}>
            {t(panel.title)}{panel.hint && <small>{t(panel.hint)}</small>}
          </h3>

          {step === 0 && <>
            {ticket.slots && <div className="slot-row" role="radiogroup" aria-label={t("Choose a time slot")}>
              {ticket.slots.map(option => {
                const on = slot?.id === option.id
                return <button type="button" role="radio" aria-checked={on} key={option.id}
                  className={on ? 'chosen' : undefined} onClick={() => setSlotId(option.id)}>
                  <Clock3 size={14} aria-hidden="true" /><b>{t(option.label)}</b><small>{t(option.time)}</small>
                </button>
              })}
            </div>}
            <div className="count-row">
              <span className="count-label"><UsersRound size={15} aria-hidden="true" />{t("How many devotees?")}</span>
              <div className="stepper">
                <button type="button" onClick={() => setCount(String(people - 1))} disabled={people <= 1} aria-label={t("One devotee fewer")}><Minus size={15} /></button>
                <input type="number" inputMode="numeric" min="1" max={maxPeople} step="1" value={count}
                  aria-label={t("Number of devotees")} onChange={field => setCount(field.target.value)} onBlur={() => setCount(String(people))} />
                <button type="button" onClick={() => setCount(String(people + 1))} disabled={people >= maxPeople} aria-label={t("One devotee more")}><Plus size={15} /></button>
              </div>
              <small>{t("Up to")} {maxPeople} {t(family ? "per ticket" : "per booking")}</small>
            </div>
            <div className="booking-fields">
              <label className="field wide"><span className="field-label">{t("Full name")}</span>
                <input autoComplete="name" required maxLength={100} pattern=".*\S.*" placeholder={t("As it should appear on the ticket")}
                  value={name} onChange={field => setName(field.target.value)} /></label>
              <label className="field"><span className="field-label">{t("Email address")}</span>
                <input type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com"
                  value={email} onChange={field => setEmail(field.target.value)} /></label>
              <label className="field"><span className="field-label">{t("Phone number")}</span>
                <input type="tel" autoComplete="tel" required pattern="[+]?[0-9 \(\)\-]{7,20}" placeholder="+91 98765 43210"
                  value={phone} onChange={field => setPhone(field.target.value)} /></label>
            </div>
            <p className="field-note"><ShieldCheck size={14} aria-hidden="true" />{t("Used only to send this ticket and festival-day updates. Never shared.")}</p>
          </>}

          {step === REVIEW && <>
            {summary}
              <p className="payment-note">
                <ShieldCheck size={15} aria-hidden="true" />{t("Razorpay opens securely over this page. Your card details never reach the temple.")}
              </p>
          </>}

          </div>

          {error && <p className="booking-error" role="alert">{t(error)}</p>}
        </div>

        {step === 0 && summary}
      </div>

      {step === REVIEW && (
        <fieldset className="donation-block" disabled={busy}>
          <legend>{t("Optional donation")}</legend>
          <p className="donation-lead">{t("Optional. Any amount you add is included in the same payment.")}</p>
          <div className="chip-row">
            {DONATIONS.map(value => {
              const on = amount === String(value)
              return <button type="button" key={value} className={on ? 'chosen' : undefined} aria-pressed={on}
                onClick={() => setAmount(on ? '' : String(value))}>{money(value * 100)}</button>
            })}
            <label className="donation-other">
              <span className="sr-only">{t("Another amount in rupees")}</span>
              <i aria-hidden="true">₹</i>
              <input type="number" min="1" max="999999" step="1" inputMode="numeric" placeholder={t("Other")}
                value={amount}
                onChange={field => setAmount(field.target.value)} />
            </label>
          </div>
        </fieldset>
      )}
      </div>
      <footer className="booking-foot">
        <p className="foot-total"><span>{t("Total payable")}</span><strong aria-live="polite">{money(total)}</strong></p>
        <div className="foot-actions">
          {step > 0 && <button type="button" className="ghost-button back" onClick={() => go(step - 1)} disabled={busy}>
            <ArrowLeft size={16} aria-hidden="true" />{t("Back")}
          </button>}
          {/*
            The keys matter. Without them React keeps one <button> element and
            only patches its attributes, so the click that moves us off the
            details panel lands on a node that has just lost type="button" —
            the browser then treats it as the form's submit button and books
            the moment the devotee asks to review the booking. Distinct keys
            mount a fresh element instead, and both types are spelled out so
            neither depends on the default.
          */}
          {step < REVIEW
            ? <button key="next" type="button" className="button wine" onClick={() => go(step + 1)}>
                {t("Review booking")}<ChevronRight size={18} aria-hidden="true" />
              </button>
            : <button key="confirm" type="submit" className="button wine" disabled={busy}>
                {busy ? t('Processing…') : <>{t("Pay")} <b className="amt">{money(total)}</b></>}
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
  return (
    <section className="ticket-card" ref={ref} aria-label={t("Your Thaipusam ticket")}>
      <header className="ticket-banner">
        <div>
          <p className="ticket-temple">{t(VENUE.temple)}</p>
          <p className="ticket-festival">
            {t("Thaipusam 2027")} <span lang="ta">· தைப்பூசம்</span>
          </p>
        </div>
        <p className="ticket-admits">
          {t("Admits")} <strong>{receipt.people}</strong>
        </p>
      </header>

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
              <dd>{t("Friday, 22 January 2027")}</dd>
            </div>
            {receipt.slot ? (
              <div>
                <dt>{t("Entry")}</dt>
                <dd>
                  <span className="ticket-time">{t(receipt.slot.label)}{receipt.slot.time && <> · {t(receipt.slot.time)}</>}</span>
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
            {t(VENUE.place)} · {t(VENUE.hint)}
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

  // A real PDF file when the ticket card can be fetched; the print dialog
  // (where "Save as PDF" is one choice) only if it cannot.
  const saveTicket = async () => {
    if (!receipt || saving) return
    setSaving(true)
    const saved = await downloadTicket(receipt.reference).catch(() => false)
    setSaving(false)
    if (!saved && ticketRef.current) printTicket(ticketRef.current, receipt.reference)
  }

  const state = receipt ? STATUS[receipt.status] : null
  const confirmed = receipt?.status === 'confirmed'

  return <>
    <Head title={t("Your booking")} note={t("Thaipusam · 22 January 2027")} onClose={onClose} locked={paying} />
    <div className="booking-body receipt-body">
      <div className="receipt" aria-live="polite">
        <div className="receipt-overview">
          {state && <span className={'receipt-mark ' + state.tone} aria-hidden="true">
            {receipt?.status === 'confirmed' ? <Check size={30} strokeWidth={2.6} /> : <Ticket size={28} />}
          </span>}
          <h3 ref={heading} tabIndex={-1}>
            {t(error ? 'We could not check this booking' : !receipt ? 'Checking your booking…' : state!.title)}
          </h3>
          {error && <p className="booking-error" role="alert">{t(error)}</p>}
          {receipt && !error && <p className="receipt-line">{t(state!.line)}</p>}
          {/* A confirmed booking carries its reference on the ticket below. */}
          {receipt && !confirmed && <>
            <div className="reference">
              <span>{t("Booking reference")}</span>
              <strong>{receipt.reference}</strong>
              <button type="button" onClick={copy}>{copied ? <><Check size={14} aria-hidden="true" />{t("Copied")}</> : <><Copy size={14} aria-hidden="true" />{t("Copy")}</>}</button>
            </div>
            <p className="receipt-keep">{t("Keep this reference — reopen this page any time to check your booking.")}</p>
          </>}
          {confirmed && <p className="receipt-keep">
            {t("Your ticket is below. Save or print it, or reopen this page any time — the code on it always shows the booking as it stands.")}
          </p>}
        </div>

        {confirmed && receipt
          ? <TicketCard ref={ticketRef} receipt={receipt} item={item} holder={holder} />
          : receipt &&
            <dl className="receipt-detail">
              <div><dt>{t("Booking")}</dt><dd>{t(item ? item.name : receipt.ticketName)}</dd></div>
              {receipt.slot
                ? <div><dt>{t("Entry")}</dt><dd>{t(receipt.slot.label)}{receipt.slot.time && <> · {t(receipt.slot.time)}</>}</dd></div>
                : item?.time && <div><dt>{t("Entry")}</dt><dd>{t(item.time)} {t("IST")}</dd></div>}
              <div><dt>{t("Devotees")}</dt><dd>{receipt.people}</dd></div>
              <div><dt>{t("Date")}</dt><dd>{t("22 January 2027")}</dd></div>
              {receipt.donation > 0 && <div><dt>{t("Donation")}</dt><dd>{money(receipt.donation)}</dd></div>}
              <div className="summary-total"><dt>{t("Total")}</dt><dd>{money(receipt.total)}</dd></div>
            </dl>}

        {confirmed && !holder && <p className="ticket-nodetails">
          <Phone size={13} aria-hidden="true" />
          {t("This ticket was opened on a different device, so it does not carry the devotee's name. It is still valid — the reference and the code are what the entrance checks.")}
        </p>}

        <div className="receipt-controls">
          {receipt && (
            <div className="receipt-actions">
              {receipt.order && <button type="button" className="button wine" onClick={openPayment} disabled={paying}>
                {paying ? t('Razorpay checkout open…') : t('Pay') + ' ' + money(receipt.total)}{!paying && <ChevronRight size={18} aria-hidden="true" />}
              </button>}
              {confirmed && <button type="button" className="button wine" onClick={saveTicket} disabled={saving}>
                <Download size={16} aria-hidden="true" />{t(saving ? "Preparing ticket…" : "Download ticket")}
              </button>}
              {confirmed && <a className="button gold" href={festivalCalendarUrl} target="_blank" rel="noopener noreferrer">
                <CalendarDays size={16} aria-hidden="true" />{t("Add to Google Calendar")}
              </a>}
              {receipt.status === 'cancelled' && <a className="button wine" href="#programme">{t("Start a new booking")} <ChevronRight size={18} aria-hidden="true" /></a>}
            </div>
          )}

          <div className="receipt-links">
            {(error || receipt?.status === 'pending') && <button type="button" className="ghost-button" disabled={paying}
              onClick={() => { setError(''); setRefresh(refresh + 1) }}><RefreshCw size={15} aria-hidden="true" />{t("Check again")}</button>}
            {confirmed && <button type="button" className="ghost-button" onClick={copy}>
              {copied ? <><Check size={15} aria-hidden="true" />{t("Reference copied")}</> : <><Copy size={15} aria-hidden="true" />{t("Copy reference")}</>}
            </button>}
            <button type="button" className="ghost-button" onClick={onClose} disabled={paying}>{t("Back to the festival")}</button>
          </div>
        </div>
      </div>
    </div>
  </>
}
