/**
 * An Indian mobile number as 10 digits, or null when it is not one.
 *
 * Devotees type it every way: "98765 43210", "+91 98765-43210", "09876543210".
 * The country code or a leading 0 is dropped, and what is left must be a mobile
 * (10 digits, starting 6–9). The booking service applies the same rule, and the
 * WhatsApp ticket and Razorpay's contact field both need a real mobile.
 */
export function indianMobile(input: string): string | null {
  const text = input.trim()
  if (!/^\+?[\d\s()-]+$/.test(text)) return null
  let digits = text.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  return /^[6-9]\d{9}$/.test(digits) ? digits : null
}
