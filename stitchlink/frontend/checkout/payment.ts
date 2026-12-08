import type { Order, PaymentMethod } from '../types'
// Card payments need the Stripe publishable key and the payments server's URL
// (see payments-server/README.md). Without both, card stays "coming soon", so the
// static site on Firebase Hosting keeps working with pay at pickup only.
export const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''
export const PAYMENTS_API_URL = (process.env.NEXT_PUBLIC_PAYMENTS_API_URL ?? '').replace(/\/+$/, '')
export const CARD_PAYMENTS_AVAILABLE = Boolean(STRIPE_PUBLISHABLE_KEY && PAYMENTS_API_URL)

// Estimate of the card processing fee (2.9% + 30¢) passed on to card customers.
// The payments server computes the real amount with the same formula.
export function estimateCardFee(subtotal: number) {
  const subtotalCents = Math.round(subtotal * 100)
  return (Math.ceil((subtotalCents + 30) / (1 - 0.029)) - subtotalCents) / 100
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Card',
  'pay-at-pickup': 'Pay at pickup',
}

export function describePayment(order: Pick<Order, 'payment' | 'paymentStatus'>) {
  const rawStatus = order.payment?.status ?? order.paymentStatus
  const method: PaymentMethod | undefined =
    order.payment?.method ?? (rawStatus === 'Pay at pickup' ? 'pay-at-pickup' : undefined)
  const status =
    rawStatus === 'Pay at pickup' || (!rawStatus && method === 'pay-at-pickup')
      ? 'Unpaid (due at pickup)'
      : rawStatus ?? 'Unpaid'
  return { method: method ? METHOD_LABELS[method] : 'Not recorded', status }
}