import { useEffect, useState } from 'react'
import { CheckCircle2, ChevronRight, Clock3, Ticket, UsersRound, X } from 'lucide-react'
import { useLanguage } from './Language'
import { Head } from './Booking'
import { slotText } from './festival'
import { dropTicket, listTickets, saveTicket, TICKETS_CHANGED, type SavedTicket } from './ticket'

/** The tickets this device holds, kept current as bookings are made or change. */
export function useSavedTickets(): SavedTicket[] {
  const [list, setList] = useState(listTickets)
  useEffect(() => {
    const update = () => setList(listTickets())
    window.addEventListener(TICKETS_CHANGED, update)
    // Another tab may have booked.
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener(TICKETS_CHANGED, update)
      window.removeEventListener('storage', update)
    }
  }, [])
  return list
}

const DAY = 24 * 60 * 60 * 1000
const stillWaiting = (item: SavedTicket) => item.status === 'pending' && Date.now() - item.savedAt < DAY

/**
 * Watches this phone's bookings that were waiting for payment.
 *
 * A devotee who paid in GPay or PhonePe often never comes back to the receipt.
 * When they next open the site, from a link or the home-screen icon, this asks
 * the service about each booking from the last day that is still "pending"
 * here. One that has since been paid is reported in `paid`, so the page can say
 * so; one that was cancelled is dropped. It asks again when the devotee comes
 * back to the tab, and once a minute while something is still waiting.
 *
 * `active` is false on a receipt, which keeps its own booking up to date.
 */
export function usePendingWatch(active: boolean) {
  const list = useSavedTickets()
  const [paid, setPaid] = useState<SavedTicket[]>([])
  const waiting = list.filter(stillWaiting)
  const watched = waiting.map(item => item.reference).join(',')

  useEffect(() => {
    if (!active || !watched) return
    let stopped = false
    const check = async () => {
      if (document.hidden) return
      for (const item of listTickets().filter(stillWaiting)) {
        try {
          const response = await fetch('/api/bookings/' + encodeURIComponent(item.reference))
          if (stopped) return
          if (response.status === 404) { dropTicket(item.reference); continue }
          if (!response.ok) continue
          const data = await response.json() as { status?: string }
          if (stopped) return
          if (data.status === 'cancelled') dropTicket(item.reference)
          if (data.status === 'confirmed') {
            const { reference, ticketName, slot, people } = item
            saveTicket({ reference, ticketName, people, status: 'confirmed', ...(slot ? { slot } : {}) })
            setPaid(was => [{ ...item, status: 'confirmed' }, ...was.filter(other => other.reference !== reference)])
          }
        } catch { /* offline: try again on the next turn */ }
      }
    }
    void check()
    const timer = setInterval(check, 60_000)
    const back = () => { if (!document.hidden) void check() }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('pageshow', back)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('pageshow', back)
    }
  }, [active, watched])

  const seen = (reference: string) => setPaid(was => was.filter(item => item.reference !== reference))
  return { paid, waiting, seen }
}

/**
 * The line under the header that closes the loop for a devotee who paid in a
 * UPI app and never came back: their payment went through, here is the ticket.
 * Failing that, a booking still waiting gets a gentle "check it" link.
 */
export function PaymentNews({ active }: { active: boolean }) {
  const { t } = useLanguage()
  const { paid, waiting, seen } = usePendingWatch(active)
  const [hidden, setHidden] = useState<string[]>([])
  if (!active) return null
  const done = paid[0]
  const open = waiting.find(item => !hidden.includes(item.reference))
  if (done) return (
    <div className="payment-news is-paid" role="status">
      <span className="payment-news-icon" aria-hidden="true"><CheckCircle2 size={22} /></span>
      <p><b>{t("Payment received — your ticket is ready.")}</b>
        <span>{t(done.ticketName)}{done.slot ? ' · ' + slotText(done.slot, t) : ''}</span></p>
      <a className="payment-news-action" href={'#booking/' + done.reference} onClick={() => seen(done.reference)}>
        {t("View ticket")}<ChevronRight size={16} aria-hidden="true" /></a>
      <button type="button" className="payment-news-close" onClick={() => seen(done.reference)} aria-label={t("Close")}><X size={18} /></button>
    </div>
  )
  if (open) return (
    <div className="payment-news" role="status">
      <span className="payment-news-icon" aria-hidden="true"><Clock3 size={20} /></span>
      <p><b>{t("Your booking is waiting for payment confirmation.")}</b>
        <span>{t("Paid in GPay or PhonePe? It usually confirms within a minute.")}</span></p>
      <a className="payment-news-action" href={'#booking/' + open.reference}>{t("Check")}<ChevronRight size={16} aria-hidden="true" /></a>
      <button type="button" className="payment-news-close" onClick={() => setHidden(was => [...was, open.reference])} aria-label={t("Close")}><X size={18} /></button>
    </div>
  )
  return null
}

/**
 * Every booking made on this phone, one tap from its QR.
 *
 * This is the answer to "I closed the page — where is my ticket?" at the
 * temple gate. It reads only this device's storage; a phone that never booked
 * sees the WhatsApp tip instead.
 */
export function MyTickets({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage()
  const list = useSavedTickets()
  return <>
    <Head title={t("My tickets")} note={t("Bookings made on this phone")} onClose={onClose} />
    <div className="booking-body receipt-body">
      <div className="my-tickets">
        {list.length === 0
          ? <p className="my-tickets-empty">{t("No tickets on this phone yet. Tickets you book here will appear in this list. Your ticket is also sent to you on WhatsApp.")}</p>
          : <ul>
              {list.map(item => (
                <li key={item.reference}>
                  <a className="my-ticket" href={'#booking/' + item.reference}>
                    <span className="my-ticket-icon" aria-hidden="true"><Ticket size={20} /></span>
                    <span className="my-ticket-text">
                      <b>{t(item.ticketName)}</b>
                      {item.slot && <small><Clock3 size={13} aria-hidden="true" />{slotText(item.slot, t)}</small>}
                      <small><UsersRound size={13} aria-hidden="true" />{item.people} {t(item.people === 1 ? 'devotee' : 'devotees')}</small>
                    </span>
                    <span className={'my-ticket-status ' + item.status}>{t(item.status === 'confirmed' ? 'Confirmed' : 'Payment pending')}</span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>}
        <a className="button wine my-tickets-new" href="#programme">{t("Book another darshan")}</a>
      </div>
    </div>
  </>
}
