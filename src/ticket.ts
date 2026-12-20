import qrcode from 'qrcode-generator'

/**
 * The ticket a devotee keeps: its QR code, and the details only their own
 * device knows.
 *
 * Two deliberate choices live here.
 *
 * **The QR holds a link, not the booking.** It encodes the receipt URL, so a
 * phone camera opens the live page and reads the status as it is now — a
 * booking cancelled after the ticket was printed shows as cancelled. Printing
 * the details into the code instead would freeze them, and would put a
 * devotee's name on a square anyone can photograph across a queue.
 *
 * **The name and phone never come from the service.** `publicView` on the
 * booking API returns no contact details on purpose, so a leaked reference
 * cannot be turned into a mailing list. The booking form already has those
 * details, so the devotee's own browser keeps them, for their own ticket. A
 * ticket opened on a different device simply shows one fewer line.
 */

/** What this browser remembers about a booking it made. */
export interface TicketHolder {
  name: string
  phone: string
}

const KEY = (reference: string) => `amt.ticket.${reference}`

/** Remembers who a booking was made for, on this device only. */
export function rememberHolder(reference: string, holder: TicketHolder): void {
  try {
    // Trimmed to what a gate would check. The email is left out on purpose:
    // it is the one field with nothing to do with entry and everything to do
    // with being spammed if the device is shared.
    const value: TicketHolder = {
      name: holder.name.trim().slice(0, 100),
      phone: holder.phone.trim().slice(0, 20)
    }
    localStorage.setItem(KEY(reference), JSON.stringify(value))
  } catch {
    // A browser with storage disabled still gets a working ticket.
  }
}

/** Reads back what this device remembers, if anything. */
export function recallHolder(reference: string): TicketHolder | null {
  try {
    const raw = localStorage.getItem(KEY(reference))
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<TicketHolder>
    if (typeof value?.name !== 'string') return null
    return { name: value.name, phone: typeof value.phone === 'string' ? value.phone : '' }
  } catch {
    return null
  }
}

/** Forgets a booking's details — used when it turns out to be cancelled. */
export function forgetHolder(reference: string): void {
  try {
    localStorage.removeItem(KEY(reference))
  } catch {
    /* nothing to do */
  }
}

/**
 * The address the QR code opens.
 *
 * Absolute, and read from the page the ticket was made on, so the link still
 * works once the ticket has been printed or saved as a PDF.
 */
export function receiptUrl(reference: string): string {
  const base =
    typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
      ? window.location.origin + window.location.pathname
      : ''
  return `${base}#booking/${reference}`
}

/**
 * Draws a QR code as an SVG path.
 *
 * One path of square modules rather than one rect each: a 37×37 code is over a
 * thousand elements otherwise, and this has to survive being printed.
 * Error correction level M leaves the code readable through a fold or a thumb.
 */
export function qrPath(text: string): { path: string; size: number } {
  const code = qrcode(0, 'M')
  code.addData(text)
  code.make()

  const size = code.getModuleCount()
  let path = ''
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (code.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`
    }
  }
  return { path, size }
}

/**
 * Print-only rules, carried into the isolated document below.
 *
 * Mirrors what `@media print` in booking.css does for Ctrl+P, so a ticket
 * looks the same whichever way it is sent to paper.
 */
const PRINT_CSS = `
  @page { size: A4 portrait; margin: 14mm; }
  /* :root too, and !important: the site's own :root background is cream and
     outranks a plain html selector, which painted the rest of the sheet. */
  :root, html, body { margin: 0; padding: 0; background: #fff !important; }
  .ticket-card {
    box-shadow: none; border: 1px solid #c9ab77;
    page-break-inside: avoid; break-inside: avoid;
  }
  /* A ticket without its colours is a letter. Ask for them explicitly. */
  .ticket-card, .ticket-stub, .ticket-foot, .ticket-banner {
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .ticket-banner { background: #6d1023 !important; color: #fdeed3 !important; }
  .ticket-banner * { color: inherit !important; }
  .ticket-body { grid-template-columns: minmax(0, 1fr) 13.5rem; }
  .ticket-stub { border-top: 0; border-left: 2px dashed #b9a078; width: 13.5rem; }
  .ticket-qr { width: 9rem; height: 9rem; }
`

/** A4 at 96dpi, so the ticket's own media queries see a page-sized viewport. */
const A4 = { width: 794, height: 1123 }

/**
 * Sends one ticket to the printer, on its own.
 *
 * Printing the page itself does not work here: the ticket sits inside a modal
 * that caps its height and hides its overflow, so the browser hands the printer
 * a guillotined ticket. This copies the ticket into an isolated document
 * instead, carrying the page's stylesheets with it.
 *
 * It also decides the file name. Browsers title a "Save as PDF" after the
 * document, so the devotee gets `Thaipusam-2027-ticket-….pdf` rather than the
 * name of the web page.
 */
export function printTicket(ticket: HTMLElement, reference: string): void {
  const styles = Array.from(
    document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style')
  )
    .map((node) =>
      node instanceof HTMLLinkElement
        ? `<link rel="stylesheet" href="${node.href}">`
        : `<style>${node.textContent ?? ''}</style>`
    )
    .join('')

  const title = `Thaipusam-2027-ticket-${reference.slice(0, 8)}`
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('tabindex', '-1')
  frame.title = title
  // Off-screen rather than zero-sized: a 0×0 frame would answer every media
  // query as if it were the narrowest phone, and print the stacked layout.
  frame.style.cssText =
    `position:fixed;left:-10000px;top:0;border:0;opacity:0;` +
    `width:${A4.width}px;height:${A4.height}px`
  frame.srcdoc =
    `<!DOCTYPE html><html lang="${document.documentElement.lang === 'ta' ? 'ta' : 'en'}"><head><meta charset="utf-8">` +
    `<title>${title}</title>${styles}<style>${PRINT_CSS}</style></head>` +
    // `ticket-print` exempts this body from the page's own print rule that hides
    // everything outside the booking modal; without it the ticket, which sits
    // straight under <body> here, is hidden and the PDF comes out blank.
    `<body class="ticket-print">${ticket.outerHTML}</body></html>`

  // srcdoc fires load once the stylesheets it pulled in have arrived, so the
  // ticket is never printed unstyled.
  frame.addEventListener('load', () => {
    const view = frame.contentWindow
    if (!view) {
      frame.remove()
      return
    }
    view.focus()
    view.print()
    // The print dialog is modal in some browsers and not in others; leave the
    // document in place long enough either way.
    window.setTimeout(() => frame.remove(), 60_000)
  })

  document.body.appendChild(frame)
}
