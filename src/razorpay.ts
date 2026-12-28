type PaymentResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type Options = {
  key: string; order_id: string; amount: number; currency: 'INR'; name: string; description: string
  theme: { color: string }; handler: (result: PaymentResult) => void; modal: { ondismiss: () => void }
  prefill?: { name?: string; email?: string; contact?: string }
  readonly?: { contact?: boolean }
}
/** What the devotee already gave us, so checkout does not ask for it again. */
export type Payer = { name?: string; email?: string; mobile?: string }
declare global { interface Window { Razorpay?: new (options: Options) => { open(): void; close?(): void } } }
let sdk: Promise<void> | undefined
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve()
  if (!sdk) sdk = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    const failed = () => { script.remove(); sdk = undefined; reject(new Error('Razorpay could not load. Please retry.')) }
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => window.Razorpay ? resolve() : failed()
    script.onerror = failed
    document.head.append(script)
  })
  return sdk
}
/**
 * Opens Razorpay checkout. Resolves with the signed result, or null when the
 * devotee closes it. `onOpen` receives a `close` that ends checkout from our
 * side: used when the service already knows the booking is paid (the devotee
 * paid in GPay and came back before Razorpay's own window caught up).
 */
export async function pay(order: { id: string; key: string }, amount: number, description: string, payer: Payer = {},
  onOpen?: (close: () => void) => void) {
  await loadCheckout()
  return new Promise<PaymentResult | null>(resolve => {
    const checkout = new window.Razorpay!({
      key: order.key, order_id: order.id, amount, currency: 'INR', description,
      name: 'Azhagan Malai Murugan Temple', theme: { color: '#690e1c' },
      handler: resolve, modal: { ondismiss: () => resolve(null) },
      // With the contact prefilled, checkout skips its own "Contact details" step.
      // It is locked because the WhatsApp ticket goes to the number on the booking.
      ...(payer.mobile ? {
        prefill: { name: payer.name, email: payer.email, contact: '+91' + payer.mobile },
        readonly: { contact: true },
      } : payer.name || payer.email ? { prefill: { name: payer.name, email: payer.email } } : {}),
    })
    checkout.open()
    onOpen?.(() => { try { checkout.close?.() } catch { /* already closed */ } resolve(null) })
  })
}
