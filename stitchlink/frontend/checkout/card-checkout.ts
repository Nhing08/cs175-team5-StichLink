import { PAYMENTS_API_URL } from './payment'

export type CardCheckoutItem = {
  serviceId: string
  garment: string
  quantity: number
}

export type CardCheckoutSession = {
  sessionId: string
  clientSecret: string
  feeCents: number
  totalCents: number
  items: Array<{ serviceId: string; price: number; quantity: number }>
}

// Asks the payments server to price the cart and start a Stripe Checkout session.
export async function startCardCheckout(
  orderId: string,
  ownerId: string,
  items: CardCheckoutItem[],
  email: string
): Promise<CardCheckoutSession> {
  let response: Response
  try {
    response = await fetch(`${PAYMENTS_API_URL}/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, ownerId, items, email }),
    })
  } catch {
    throw new Error('Card payments are unavailable right now. Please choose pay at pickup.')
  }
  const body = await response.json().catch(() => ({}))
  if (
    !response.ok ||
    typeof body.sessionId !== 'string' ||
    typeof body.clientSecret !== 'string' ||
    typeof body.totalCents !== 'number' ||
    typeof body.feeCents !== 'number'
  ) {
    throw new Error(typeof body.error === 'string' ? body.error : 'Stripe did not return a secure checkout session.')
  }
  return body as CardCheckoutSession
}

// After the embedded checkout finishes, asks the payments server to check the payment
// with Stripe and mark the order Paid. Returns false if it isn't confirmed (yet).
export async function confirmCardPayment(sessionId: string): Promise<boolean> {
  try {
    const response = await fetch(`${PAYMENTS_API_URL}/confirm-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
    const body = await response.json().catch(() => ({}))
    return response.ok && body.paid === true
  } catch {
    return false
  }
}
