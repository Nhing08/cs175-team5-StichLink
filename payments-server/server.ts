// Small payments server for StitchLink card checkout (Stripe test mode).
//
// The web app is a static export on Firebase Hosting, so it can't run server
// code. This server does the two things that need a secret key:
//   POST /create-checkout-session  prices the cart and starts a Stripe Checkout
//   POST /confirm-payment          marks an order Paid after checking the payment with Stripe
//   POST /stripe-webhook           the same, when Stripe calls in (backup)
import 'dotenv/config'
import express from 'express'
import Stripe from 'stripe'
import { cert, applicationDefault, initializeApp, type App } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { sampleServices } from '../stitchlink/backend/data/sample'
import { taxCents } from '../stitchlink/backend/data/pricing'

const PORT = Number(process.env.PORT ?? 4242)
// Same rule as the cart page (TEMPORARY_PICKUP_FEE in stitchlink/frontend/pages/cart.tsx):
// a $10 pickup and return fee for one garment, waived for two or more.
const PICKUP_FEE_CENTS = 1000
const ORDER_ID_PATTERN = /^SL-[\w-]{16,80}$/
const OWNER_ID_PATTERN = /^[\w-]{1,128}$/

const secretKey = process.env.STRIPE_SECRET_KEY
if (!secretKey) {
  console.error('STRIPE_SECRET_KEY is missing. Copy .env.example to .env and add your Stripe test key.')
  process.exit(1)
}
if (!secretKey.startsWith('sk_test_')) {
  console.warn('Warning: STRIPE_SECRET_KEY is not a test key. This server is meant for Stripe test mode.')
}
const stripe = new Stripe(secretKey)

// Firebase Admin needs a service account. Without one, the webhook answers 500
// (so Stripe retries later) instead of crashing the server.
const firebaseConfigured = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.GOOGLE_APPLICATION_CREDENTIALS)
if (!firebaseConfigured) {
  console.warn('FIREBASE_SERVICE_ACCOUNT is not set, so the webhook cannot mark orders Paid yet.')
}

let adminApp: App | undefined
function firestore() {
  if (!adminApp) {
    const projectId = process.env.FIREBASE_PROJECT_ID
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
    adminApp = initializeApp({
      credential: serviceAccount ? cert(JSON.parse(serviceAccount)) : applicationDefault(),
      projectId,
    })
  }
  return getFirestore(adminApp)
}

const allowedOrigins = new Set(
  ['http://localhost:3000', process.env.ALLOWED_ORIGIN].filter((origin): origin is string => Boolean(origin))
)

const app = express()

app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(origin && allowedOrigins.has(origin) ? 204 : 403)
    return
  }
  next()
})

type CheckoutItemInput = {
  serviceId?: unknown
  garment?: unknown
  quantity?: unknown
}

class InputError extends Error { }

// Prices come from the shared service list, never from the browser.
function priceItems(items: unknown) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 10) {
    throw new InputError('Choose between 1 and 10 garments per order.')
  }
  return items.map((raw: CheckoutItemInput) => {
    const service = sampleServices.find(candidate => candidate.id === raw?.serviceId)
    const garment = typeof raw?.garment === 'string' ? raw.garment.trim() : ''
    if (!service || !garment || garment.length > 40) {
      throw new InputError('One of the garment details is invalid. Please review your cart.')
    }
    const isButtonService = service.id === 'button-byo' || service.id === 'button-shop'
    const quantity = isButtonService ? Number(raw.quantity ?? 1) : 1
    if (quantity !== 1 && quantity !== 2) {
      throw new InputError('Choose one or two buttons to replace.')
    }
    const unitAmount = Math.round(Number(service.price.replace(/[^0-9.]/g, '')) * 100)
    if (!Number.isInteger(unitAmount) || unitAmount <= 0) {
      throw new InputError('This service does not have a valid price.')
    }
    return { serviceId: service.id ?? '', service: service.name, turnaround: service.turnaround, garment, quantity, unitAmount }
  })
}

// Passes Stripe's card fee (2.9% + 30¢) on to the customer, so what's left after
// Stripe's cut is at least the subtotal. Rounded up to the next cent.
function cardFeeCents(subtotalCents: number) {
  return Math.ceil((subtotalCents + 30) / (1 - 0.029)) - subtotalCents
}

app.post('/create-checkout-session', express.json({ limit: '50kb' }), async (req, res) => {
  try {
    const { orderId, ownerId, items, email } = req.body ?? {}
    if (typeof orderId !== 'string' || !ORDER_ID_PATTERN.test(orderId)) {
      throw new InputError('Invalid order number. Please retry checkout.')
    }
    if (typeof ownerId !== 'string' || !OWNER_ID_PATTERN.test(ownerId)) {
      throw new InputError('Your session expired. Please retry checkout.')
    }
    const priced = priceItems(items)
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = priced.map(item => ({
      quantity: item.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: item.unitAmount,
        product_data: { name: `${item.service} — ${item.garment}`, description: `${item.turnaround} turnaround` },
      },
    }))
    const pickupFeeCents = priced.length === 1 ? PICKUP_FEE_CENTS : 0
    if (pickupFeeCents) {
      lineItems.push({
        quantity: 1,
        price_data: { currency: 'usd', unit_amount: pickupFeeCents, product_data: { name: 'Riverside pickup and return' } },
      })
    }

    const subtotalCents = priced.reduce((sum, item) => sum + item.unitAmount * item.quantity, pickupFeeCents)
    const salesTaxCents = taxCents(subtotalCents)
    lineItems.push({
      quantity: 1,
      price_data: { currency: 'usd', unit_amount: salesTaxCents, product_data: { name: 'Sales tax (7.75%)' } },
    })
    const feeCents = cardFeeCents(subtotalCents + salesTaxCents)

    const customerEmail =
      typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? email.trim().toLowerCase() : undefined
    // orderId and ownerId tell /confirm-payment and the webhook which order to mark Paid.
    const metadata = { orderId, ownerId, itemCount: String(priced.length) }
    const session = await stripe.checkout.sessions.create(
      {
        ui_mode: 'embedded_page',
        redirect_on_completion: 'never',
        mode: 'payment',
        customer_email: customerEmail,
        line_items: lineItems,
        metadata,
        payment_intent_data: { metadata },
      },
      // Retrying the same order reuses the same session instead of making a new one.
      { idempotencyKey: `stitchlink-${orderId}-${ownerId}-${priced.map(item => `${item.serviceId}x${item.quantity}`).join('.')}-fee${feeCents}` }
    )
    if (!session.client_secret || session.amount_total === null) {
      throw new Error('Stripe did not return a complete checkout session.')
    }
    res.json({
      sessionId: session.id,
      clientSecret: session.client_secret,
      feeCents,
      totalCents: session.amount_total,
      items: priced.map(item => ({ serviceId: item.serviceId, price: item.unitAmount / 100, quantity: item.quantity })),
    })
  } catch (error) {
    if (error instanceof InputError) {
      res.status(400).json({ error: error.message })
      return
    }
    console.error(error)
    res.status(502).json({ error: 'Card checkout could not start. Please try again or choose pay at pickup.' })
  }
})

type MarkPaidResult = { ok: true; alreadyPaid: boolean } | { ok: false; status: number; error: string }

// The one place an order becomes "Paid". It only runs with a Checkout Session that
// came from Stripe itself (retrieved by id, or signed by Stripe in the webhook).
async function markOrderPaid(session: Stripe.Checkout.Session): Promise<MarkPaidResult> {
  if (session.payment_status !== 'paid') {
    return { ok: false, status: 402, error: 'Stripe has not confirmed this payment yet.' }
  }
  const orderId = session.metadata?.orderId ?? ''
  const ownerId = session.metadata?.ownerId ?? ''
  if (!ORDER_ID_PATTERN.test(orderId) || !OWNER_ID_PATTERN.test(ownerId)) {
    return { ok: false, status: 400, error: 'This payment is missing its order details.' }
  }
  if (!firebaseConfigured) {
    return { ok: false, status: 503, error: 'Firebase is not configured on the payments server (FIREBASE_SERVICE_ACCOUNT is missing).' }
  }

  const orderRef = firestore().doc(`users/${ownerId}/orders/${orderId}`)
  const snapshot = await orderRef.get()
  if (!snapshot.exists) {
    // The order is saved before payment starts; a 404 makes Stripe retry the webhook later.
    return { ok: false, status: 404, error: 'Order not found.' }
  }
  const order = snapshot.data() ?? {}
  const expectedCents = Math.round(Number(order.price) * 100)
  if (session.amount_total !== expectedCents) {
    console.error(`Stripe amount ${session.amount_total} does not match order ${orderId} total ${expectedCents}.`)
    return { ok: false, status: 409, error: 'Payment amount does not match the order.' }
  }
  if (order.paymentStatus === 'Paid') {
    return { ok: true, alreadyPaid: true }
  }
  const reference =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? session.id
  await orderRef.update({
    paymentStatus: 'Paid',
    payment: { status: 'Paid', method: 'card', reference },
    paidAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })
  console.log(`Order ${orderId} marked Paid.`)
  return { ok: true, alreadyPaid: false }
}

// Called by the checkout page right after the embedded checkout finishes. The browser
// only sends the session id; the payment details come from Stripe, not the browser.
app.post('/confirm-payment', express.json({ limit: '5kb' }), async (req, res) => {
  const sessionId = req.body?.sessionId
  if (typeof sessionId !== 'string' || !/^cs_[\w]{10,200}$/.test(sessionId)) {
    res.status(400).json({ paid: false, error: 'Invalid checkout session.' })
    return
  }
  let session: Stripe.Checkout.Session
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId)
  } catch {
    res.status(404).json({ paid: false, error: 'Checkout session not found.' })
    return
  }
  try {
    const result = await markOrderPaid(session)
    if (result.ok) res.json({ paid: true })
    else res.status(result.status).json({ paid: false, error: result.error })
  } catch (error) {
    console.error(error)
    res.status(500).json({ paid: false, error: 'Could not update the order.' })
  }
})

// Backup path: Stripe calls this when a payment finishes (needs the Stripe CLI or a
// public URL, plus STRIPE_WEBHOOK_SECRET).
app.post('/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    res.status(500).json({ error: 'STRIPE_WEBHOOK_SECRET is not set.' })
    return
  }
  const signature = req.headers['stripe-signature']
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(req.body, String(signature ?? ''), webhookSecret)
  } catch {
    res.status(400).json({ error: 'Invalid Stripe signature.' })
    return
  }

  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
    res.json({ received: true })
    return
  }
  const session = event.data.object
  if (session.payment_status !== 'paid') {
    // Delayed payment methods finish later with async_payment_succeeded.
    res.json({ received: true })
    return
  }
  try {
    const result = await markOrderPaid(session)
    if (result.ok) res.json({ received: true })
    else res.status(result.status).json({ error: result.error })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Could not update the order.' })
  }
})

process.on('unhandledRejection', error => {
  console.error('Unhandled error:', error)
})

app.listen(PORT, () => {
  console.log(`StitchLink payments server on http://localhost:${PORT}`)
})
