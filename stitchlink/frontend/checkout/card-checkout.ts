import { PAYMENTS_API_URL } from './payment'

export type CardCheckoutItem = {
  serviceId: string
  garment: string
  quantity: number
}

export type CardCheckoutSession = {
  clientSecret: string
  totalCents: number
  items: Array<{ serviceId: string; price: number; quantity: number }>
}

// Asks the payments server to price the cart and start a Stripe Checkout session.
export async function startCardCheckout(
  orderId: string,
  items: CardCheckoutItem[],
  email: string
): Promise<CardCheckoutSession> {
  let response: Response
  try {
    response = await fetch(`${PAYMENTS_API_URL}/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, items, email }),
    })
  } catch {
    throw new Error('Card payments are unavailable right now. Please choose pay at pickup.')
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok || typeof body.clientSecret !== 'string' || typeof body.totalCents !== 'number') {
    throw new Error(typeof body.error === 'string' ? body.error : 'Stripe did not return a secure checkout session.')
  }
  return body as CardCheckoutSession
}
