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
  dropTicket(reference)
}

/**
 * The person who last booked on this device, so the next booking (a second
 * darshan, or one for a relative) starts with the mobile and name filled in.
 * Same two fields, same device-only rule, as `TicketHolder` above.
 */
const BOOKER = 'amt.booker'

export function rememberBooker(holder: TicketHolder): void {
  try {
    localStorage.setItem(BOOKER, JSON.stringify({
      name: holder.name.trim().slice(0, 100),
      phone: holder.phone.trim().slice(0, 20),
    }))
  } catch { /* storage is optional */ }
}

export function recallBooker(): TicketHolder | null {
  try {
    const value = JSON.parse(localStorage.getItem(BOOKER) ?? 'null') as Partial<TicketHolder> | null
    if (typeof value?.name !== 'string' || typeof value.phone !== 'string') return null
    return { name: value.name, phone: value.phone }
  } catch {
    return null
  }
}

/**
 * "My tickets": the bookings made or opened on this device, newest first.
 *
 * Only what the list needs to show — no name or phone; those stay under
 * `KEY(reference)`. The receipt page keeps an entry up to date each time it
 * reads the booking's status, and a cancelled booking drops out.
 */
export interface SavedTicket {
  reference: string
  ticketName: string
  slot?: { label: string; time: string }
  people: number
  status: 'confirmed' | 'pending'
  savedAt: number
}

const LIST = 'amt.tickets'
/** Fired on window whenever the list changes, so open views can refresh. */
export const TICKETS_CHANGED = 'amt:tickets'

export function listTickets(): SavedTicket[] {
  try {
    const value = JSON.parse(localStorage.getItem(LIST) ?? '[]')
    return Array.isArray(value)
      ? (value as SavedTicket[]).filter(item => typeof item?.reference === 'string').sort((a, b) => b.savedAt - a.savedAt)
      : []
  } catch {
    return []
  }
}

function writeTickets(list: SavedTicket[]): void {
  try {
    localStorage.setItem(LIST, JSON.stringify(list.slice(0, 30)))
    window.dispatchEvent(new Event(TICKETS_CHANGED))
  } catch { /* storage is optional */ }
}

export function saveTicket(entry: Omit<SavedTicket, 'savedAt'>): void {
  const list = listTickets()
  const before = list.find(item => item.reference === entry.reference)
  if (before && before.status === entry.status && before.people === entry.people && JSON.stringify(before.slot) === JSON.stringify(entry.slot)) return
  writeTickets([{ ...entry, savedAt: before?.savedAt ?? Date.now() }, ...list.filter(item => item.reference !== entry.reference)])
}

export function dropTicket(reference: string): void {
  const list = listTickets()
  if (list.some(item => item.reference === reference)) writeTickets(list.filter(item => item.reference !== reference))
}

/** A WhatsApp share link carrying a message, for sending the ticket to family. */
export function whatsappLink(text: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(text)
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
  @page { size: 105mm 148mm; margin: 4mm; }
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

`

/** A6 at 96dpi, so the ticket's own media queries see a page-sized viewport. */
const A6 = { width: 397, height: 559 }

/**
 * Sends one ticket to the printer, on its own.
 *
 * Printing the page itself does not work here: the ticket sits inside a modal
 * that caps its height and hides its overflow, so the browser hands the printer
 * a guillotined ticket. This copies the ticket into an isolated document
 * instead, carrying the page's stylesheets with it.
 *
 * It also decides the file name. Browsers title a "Save as PDF" after the
 * document, so the devotee gets `Thaipusam-2027-ticket-….pdf` (or the New Year
 * Puja's `NewYear-2027-…`) rather than the
 * name of the web page.
 */
export function printTicket(ticket: HTMLElement, reference: string, prefix = 'Thaipusam-2027'): void {
  const styles = Array.from(
    document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style')
  )
    .map((node) =>
      node instanceof HTMLLinkElement
        ? `<link rel="stylesheet" href="${node.href}">`
        : `<style>${node.textContent ?? ''}</style>`
    )
    .join('')

  const title = `${prefix}-ticket-${reference.slice(0, 8)}`
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('tabindex', '-1')
  frame.title = title
  // Off-screen rather than zero-sized: a 0×0 frame would answer every media
  // query as if it were the narrowest phone, and print the stacked layout.
  frame.style.cssText =
    `position:fixed;left:-10000px;top:0;border:0;opacity:0;` +
    `width:${A6.width}px;height:${A6.height}px`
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

/**
 * Saves the ticket as a PDF file, without a print dialog.
 *
 * The admin service draws the ticket card as a picture, the same one the
 * devotee gets on WhatsApp. This fetches it, turns it into a JPEG on a canvas,
 * and wraps that in a one-page A6 PDF, which the browser downloads as
 * `Thaipusam-2027-ticket-….pdf`.
 *
 * Returns false when the picture cannot be had (the service is down, or the
 * booking is not confirmed), so the caller can fall back to `printTicket`.
 */
export async function downloadTicket(reference: string, prefix = 'Thaipusam-2027'): Promise<boolean> {
  const response = await fetch(`/api/bookings/${encodeURIComponent(reference)}/ticket.png`, {
    cache: 'no-store'
  })
  if (!response.ok || !(response.headers.get('content-type') ?? '').startsWith('image/png')) {
    return false
  }
  const picture = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  canvas.width = picture.width
  canvas.height = picture.height
  const context = canvas.getContext('2d')
  if (!context) return false
  // JPEG has no transparency; paint white first so nothing turns black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(picture, 0, 0)
  picture.close()
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
  if (!jpeg) return false

  const name = `${prefix}-ticket-${reference.slice(0, 8)}`
  const pdf = jpegPdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height, name)
  const url = URL.createObjectURL(pdf)
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.pdf`
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Some browsers read the file after click() returns; keep it alive a while.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

/**
 * The smallest valid PDF that shows one JPEG, centred near the top of an A6
 * page. PDF reads JPEG as it is (DCTDecode), so no PDF library is needed.
 */
export function jpegPdf(jpeg: Uint8Array, width: number, height: number, title: string): Blob {
  const encoder = new TextEncoder()
  const page = { width: 297.64, height: 419.53, margin: 0 }
  const scale = Math.min(
    (page.width - 2 * page.margin) / width,
    (page.height - 2 * page.margin) / height
  )
  const w = width * scale
  const h = height * scale
  const x = (page.width - w) / 2
  const y = (page.height - h) / 2
  const draw = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Ticket Do Q`

  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    parts.push(bytes)
    length += bytes.length
  }
  const object = (id: number, ...body: (string | Uint8Array)[]) => {
    offsets[id] = length
    push(`${id} 0 obj\n`)
    body.forEach(push)
    push('\nendobj\n')
  }

  push('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] ` +
    '/Resources << /XObject << /Ticket 4 0 R >> >> /Contents 5 0 R >>')
  object(4,
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    jpeg,
    '\nendstream')
  object(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
  // The title is made of the reference's hex digits, so it needs no escaping.
  object(6, `<< /Title (${title.replace(/[^\w -]/g, '')}) /Producer (Azhagan Malai Murugan Temple) >>`)

  const xref = length
  push(
    'xref\n0 7\n0000000000 65535 f \n' +
    offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  )
  push(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}
