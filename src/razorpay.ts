type PaymentResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type Options = {
  key: string; order_id: string; amount: number; currency: 'INR'; name: string; description: string
  theme: { color: string }; handler: (result: PaymentResult) => void; modal: { ondismiss: () => void }
}
declare global { interface Window { Razorpay?: new (options: Options) => { open(): void } } }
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
export async function pay(order: { id: string; key: string }, amount: number, description: string) {
  await loadCheckout()
  return new Promise<PaymentResult | null>(resolve => {
    const checkout = new window.Razorpay!({
      key: order.key, order_id: order.id, amount, currency: 'INR', description,
      name: 'Azhagan Murugan Temple', theme: { color: '#690e1c' },
      handler: resolve, modal: { ondismiss: () => resolve(null) }
    })
    checkout.open()
  })
}
