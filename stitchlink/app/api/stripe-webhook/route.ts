import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminFirestore } from './firebase-admin'

export const runtime = 'nodejs'

const ORDER_ID_PATTERN = /^SL-[\w-]{16,80}$/

// Stripe calls this endpoint when a customer finishes paying. It is the only
// place an order becomes "Paid", because the browser can't be trusted to say so.
export async function POST(request: Request) {
  const apiKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!apiKey || !webhookSecret) {
    return NextResponse.json({ error: 'Stripe webhook is not configured.' }, { status: 500 })
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe signature.' }, { status: 400 })
  }

  const stripe = new Stripe(apiKey)
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret)
  } catch {
    return NextResponse.json({ error: 'Invalid Stripe signature.' }, { status: 400 })
  }

  if (
    event.type !== 'checkout.session.completed' &&
    event.type !== 'checkout.session.async_payment_succeeded'
  ) {
    return NextResponse.json({ received: true })
  }

  const session = event.data.object
  if (session.payment_status !== 'paid') {
    // Delayed payment methods finish later with async_payment_succeeded.
    return NextResponse.json({ received: true })
  }

  const orderId = session.metadata?.orderId ?? ''
  if (!ORDER_ID_PATTERN.test(orderId)) {
    return NextResponse.json({ error: 'Session is missing the order number.' }, { status: 400 })
  }

  // Orders live at users/{uid}/orders/{orderId}. Checkout only sends the order
  // number to Stripe, so look the order up across all customers by its id field.
  // This needs the collection-group index in firestore.indexes.json.
  const matches = await getAdminFirestore()
    .collectionGroup('orders')
    .where('id', '==', orderId)
    .limit(2)
    .get()
  if (matches.empty) {
    // The order is saved right before payment starts, so this should be rare.
    // A 404 makes Stripe retry later in case the save was still in flight.
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
  }
  if (matches.size > 1) {
    console.error(`More than one order has id ${orderId}; not marking any as Paid.`)
    return NextResponse.json({ error: 'Order number is not unique.' }, { status: 409 })
  }
  const snapshot = matches.docs[0]
  const orderRef = snapshot.ref

  const order = snapshot.data() ?? {}
  const expectedCents = Math.round(Number(order.price) * 100)
  if (session.amount_total !== expectedCents) {
    console.error(`Stripe amount ${session.amount_total} does not match order ${orderId} total ${expectedCents}.`)
    return NextResponse.json({ error: 'Payment amount does not match the order.' }, { status: 409 })
  }

  if (order.paymentStatus === 'Paid') {
    return NextResponse.json({ received: true })
  }

  const reference =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id ?? session.id

  await orderRef.update({
    paymentStatus: 'Paid',
    payment: { status: 'Paid', method: 'card', reference },
    paidAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })

  return NextResponse.json({ received: true })
}
