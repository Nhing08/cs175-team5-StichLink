import type { Order, PaymentMethod } from '../types'
export const CARD_PAYMENTS_AVAILABLE = false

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