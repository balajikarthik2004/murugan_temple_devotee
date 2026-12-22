# Devotee bookings

The devotee site is a React front end and a thin same-origin proxy. **It keeps no
database and holds no payment credentials.** Every booking goes to the admin service
(`Backend/`), which prices it from the catalogue, opens the Razorpay order and verifies
the payment. Set the Razorpay keys there, never here, and never behind a `VITE_` name —
anything prefixed `VITE_` is compiled into the browser bundle.

Node 22 or newer. `npm ci`, then `npm run dev`. The dev server, `vite preview` and
`npm start` all mount the same proxy (`server/apiProxy.mjs`), so what you exercise
locally is the code path that ships.

## What is sold

Three paid bookings and Free Darshan, nothing else:

| Booking | Tamil | Price | When |
| --- | --- | --- | --- |
| Special Darshan – Vishwaroopa Darshan (`brahma`) | சிறப்பு தரிசனம் | ₹1,000 per family ticket (up to 4) | Brahma Muhurtham 4:00 – 6:00 AM, or Regular Special Darshan |
| Homam & Special Darshan (`homam`) | ஹோமம் + சிறப்பு தரிசனம் | ₹2,000 per devotee (Sankalpam) | 9:00 AM – 12:00 PM |
| Quick Darshan (`special`) | விரைவு தரிசனம் | ₹100 per devotee (darshan only) | 6:00 – 11:30 AM · 3:30 – 9:00 PM |
| Free Darshan (`free`) | இலவச தரிசனம் | Free, up to 10 per booking, 200 per time slot | 4:00 AM – 1:30 PM · 3:30 – 9:00 PM |

Brahma Muhurtham is a family ticket: Family Archana and one Prasadam bag, one price for
up to 4 people, booked for the 4–6 AM Vishwaroopa slot (`dawn`) or `anytime`. The other
two are priced per devotee (up to 20). Donations are not taken, and there are no
add-ons. Free Darshan is booked online by time slot at ₹0: each slot holds 200
devotees, and the places left come from `GET /api/bookings/availability/free`. A ₹0
booking is confirmed straight away, with no payment step.

`shared/tickets.json` is the catalogue, and it is a byte-identical copy of the admin
service's `src/catalogue/tickets.json`. Both price from the same file so a booking
cannot cost one amount on the site and another in the service. Change a price in both
places in the same release.

**The site's prices are for display only.** The service prices every booking itself and
ignores any `total`, `ticketPrice`, `price`, `status` or `paymentId` in the request body.

## The flow

The booking form opens as a popup over the festival page at `/#book`, and a receipt at
`/#booking/<reference>`. `/#book/<catalogue-id>` preselects a booking; the older
`/#book/event` and `/#book/darshan/brahma` links still land here. The popup is a plain
overlay, not a native `<dialog>`, so Razorpay's checkout still paints above it.

The site is built for phones first, since most devotees book on one:

1. **Choose, on the page.** Tap a darshan card; only that card opens. Its time slots
   open inside the card. A bar pinned to the bottom of the screen holds the devotee
   count and **Continue**.
2. **Details and pay, in one sheet.** The chosen darshan and slot show at the top with
   a **Change** link back to the page, so nothing is picked twice. Below: the devotee
   count, mobile number (first, because the WhatsApp ticket goes there), name, and an
   optional email behind a link. One **Pay ₹X** button (or **Confirm booking** at ₹0)
   opens Razorpay. There is no separate review step and no donation step.
3. **Ticket.** A large QR to show at the entrance, **Download ticket**, **Share on
   WhatsApp**, and **Add to home screen** where the browser offers it.

The last booker's name and mobile are kept on the device (`amt.booker`) to prefill the
next booking. **My tickets** (`/#tickets`, linked from the menu and above the darshan
cards) lists the bookings made or opened on this device (`amt.tickets`, no contact
details).

In production a service worker (`public/sw.js`) keeps the page and any receipt already
opened, so a ticket still opens at the temple without signal. It caches only the page,
the hashed assets and `GET /api/bookings/<uuid>`; creating a booking, payment and
availability always go to the network.

Each attempt carries a `requestKey` (a UUID). A retry of the same details reuses the
key, and a unique index in the service is what stops a double booking; the same key with
different details is refused.

A payment is confirmed only by a signed callback whose order is then **re-read from
Razorpay's authenticated API**, or by the webhook, which is used only to locate the
booking. Returning to the site does not confirm anything.

Once confirmed, the receipt shows a printable ticket with a QR code. The QR encodes the
receipt URL, not the booking details, so a ticket printed last week shows a cancellation
today. The devotee's name and phone live in `localStorage` on the device that booked —
the public receipt deliberately carries no contact details, so that is the only way the
ticket can show them.

## WhatsApp tickets

Once a booking is confirmed, the admin service sends the devotee their ticket on
WhatsApp through MSG91: the QR code as the picture, the booking in the text, and a
"View ticket" button to `/booking/<reference>`, which this site turns into the
receipt. Everything about it, MSG91's key included, lives in the admin service; see
`Backend/docs/WHATSAPP.md`. This site needs nothing for it beyond serving
`/booking/<reference>`, which `npm start` does and `vercel.json` rewrites.

## Configuration and deployment

Copy `.env.example` to `.env`:

- `BOOKING_API_ORIGIN` — where the admin service is reachable **from this process**, not
  from the browser. Defaults to `http://localhost:8080`.
- `PORT` — the port this site is served on. Defaults to `3000`.

That is the whole list. There is no `BOOKING_DB` and no `RAZORPAY_*` here.

`npm run build && npm start`, behind an HTTPS reverse proxy. The proxy forwards only
`/api/bookings*`; everything else is the static site. Rate limits belong at the public
ingress as well as in the service. Static-only hosting will not work: the proxy is a
running process.

On Vercel, `vercel.json` rewrites `/api/bookings*` to `api/proxy.mjs`, a function that
runs the same proxy. Set `BOOKING_API_ORIGIN` in the Vercel project's environment
variables; without it the function points at `localhost` and every booking fails.

## Testing

`npm test` runs the proxy's own suite (`server/apiProxy.test.mjs`) — what it forwards,
what it refuses, and that it never leaks the browser's headers.

The full journey is covered from `../e2e`: `npx playwright test` brings up the real
backend, the real site and a stubbed gateway. `e2e/RAZORPAY-TEST.md` describes the
manual pass with a Razorpay test card, including the three-way check that the receipt,
the database row and the admin portal all agree.

Note for anyone running the e2e suite: it serves `devotee/dist` through `vite preview`,
so **run `npm run build` after changing anything here** or the tests will quietly
exercise the previous bundle.
