// Small payments server for StitchLink card checkout (Stripe test mode).
//
// The web app is a static export on Firebase Hosting, so it can't run server
// code. This server does the two things that need a secret key:
//   POST /create-checkout-session  prices the cart and starts a Stripe Checkout
//   POST /stripe-webhook           marks an order Paid once Stripe confirms it
import 'dotenv/config'
import express from 'express'
import Stripe from 'stripe'
import { cert, applicationDefault, initializeApp, type App } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { sampleServices } from '../stitchlink/backend/data/sample'

const PORT = Number(process.env.PORT ?? 4242)
// Same rule as the cart page (TEMPORARY_PICKUP_FEE in stitchlink/frontend/pages/cart.tsx):
// a $10 pickup and return fee for one garment, waived for two or more.
const PICKUP_FEE_CENTS = 1000
const ORDER_ID_PATTERN = /^SL-[\w-]{16,80}$/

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

class InputError extends Error {}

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

app.post('/create-checkout-session', express.json({ limit: '50kb' }), async (req, res) => {
  try {
    const { orderId, items, email } = req.body ?? {}
    if (typeof orderId !== 'string' || !ORDER_ID_PATTERN.test(orderId)) {
      throw new InputError('Invalid order number. Please retry checkout.')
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
    if (priced.length === 1) {
      lineItems.push({
        quantity: 1,
        price_data: { currency: 'usd', unit_amount: PICKUP_FEE_CENTS, product_data: { name: 'Riverside pickup and return' } },
      })
    }

    const customerEmail =
      typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? email.trim().toLowerCase() : undefined
    const metadata = { orderId, itemCount: String(priced.length) }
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
      { idempotencyKey: `stitchlink-${orderId}-${priced.map(item => `${item.serviceId}x${item.quantity}`).join('.')}` }
    )
    if (!session.client_secret || session.amount_total === null) {
      throw new Error('Stripe did not return a complete checkout session.')
    }
    res.json({
      clientSecret: session.client_secret,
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

// Stripe calls this when a payment finishes. It is the only place an order
// becomes "Paid", because the browser can't be trusted to say so.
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
  const orderId = session.metadata?.orderId ?? ''
  if (!ORDER_ID_PATTERN.test(orderId)) {
    res.status(400).json({ error: 'Session is missing the order number.' })
    return
  }

  if (!firebaseConfigured) {
    res.status(500).json({ error: 'Firebase credentials are not set on the payments server.' })
    return
  }

  try {
    // Orders live at users/{uid}/orders/{orderId}; find this one by its id field.
    // Needs the collection-group index on orders.id (Firestore prints a link to create it).
    const matches = await firestore().collectionGroup('orders').where('id', '==', orderId).limit(5).get()
    const docs = matches.docs.filter(doc => doc.ref.parent.parent?.parent.id === 'users')
    if (docs.length === 0) {
      // The order is saved before payment starts; a 404 makes Stripe retry later.
      res.status(404).json({ error: 'Order not found.' })
      return
    }
    if (docs.length > 1) {
      console.error(`More than one order has id ${orderId}; not marking any as Paid.`)
      res.status(409).json({ error: 'Order number is not unique.' })
      return
    }
    const snapshot = docs[0]
    const order = snapshot.data()
    const expectedCents = Math.round(Number(order.price) * 100)
    if (session.amount_total !== expectedCents) {
      console.error(`Stripe amount ${session.amount_total} does not match order ${orderId} total ${expectedCents}.`)
      res.status(409).json({ error: 'Payment amount does not match the order.' })
      return
    }
    if (order.paymentStatus === 'Paid') {
      res.json({ received: true })
      return
    }
    const reference =
      typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? session.id
    await snapshot.ref.update({
      paymentStatus: 'Paid',
      payment: { status: 'Paid', method: 'card', reference },
      paidAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    console.log(`Order ${orderId} marked Paid.`)
    res.json({ received: true })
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
