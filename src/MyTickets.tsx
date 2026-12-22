import { useEffect, useState } from 'react'
import { ChevronRight, Clock3, Ticket, UsersRound } from 'lucide-react'
import { useLanguage } from './Language'
import { Head } from './Booking'
import { slotText } from './festival'
import { listTickets, TICKETS_CHANGED, type SavedTicket } from './ticket'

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
    <Head title={t("My tickets")} note={t("Thaipusam · 22 January 2027")} onClose={onClose} />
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
