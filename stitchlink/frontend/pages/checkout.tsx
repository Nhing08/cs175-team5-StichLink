'use client'

import { useRef, useState, type FormEvent } from 'react'
import { startTailoringCheckout } from '../../app/actions/stripe-checkout'
import { notifyOrderByEmail } from '../order-notifications'
import { ensureCustomerIdentity } from '../../backend/auth/firebase-auth'
import { firebaseConfigured } from '../../database/firebase/client'
import { createCustomerOrder } from '../../database/repositories/orders'
import { StripePayment } from '../components/stripe-payment'
import type { Order, UserProfile } from '../types'
import type { CustomerCartItem } from './customer-types'
import { TEMPORARY_PICKUP_FEE } from './cart'

type CheckoutPageProps = {
  cart: CustomerCartItem[]
  profile: UserProfile | null
  onBack: () => void
  onOrderPlaced: () => void
}

// YYYY-MM-DD in the customer's own time zone. toISOString() would use UTC,
// which jumps to tomorrow in the late afternoon in California.
function localDateString(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function getItemTotal(item: CustomerCartItem) {
  const unitPrice = Number(item.service.price.replace(/[^0-9.]/g, ''))
  return unitPrice * (item.quantity ?? 1)
}

export function CheckoutPage({ cart, profile, onBack, onOrderPlaced }: CheckoutPageProps) {
  const [clientSecret, setClientSecret] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pickupDate, setPickupDate] = useState(() => localDateString())
  const [savedOrderId, setSavedOrderId] = useState('')
  const [notificationError, setNotificationError] = useState('')
  const attemptId = useRef<string | null>(null)
  const submissionLock = useRef(false)

  const today = localDateString()
  const subtotal = cart.reduce((sum, item) => sum + getItemTotal(item), 0)
  const pickupFee = cart.length === 1 ? TEMPORARY_PICKUP_FEE : 0
  const total = subtotal + pickupFee

  const nameParts = (profile?.name ?? '').trim().split(' ')
  const defaultFirstName = nameParts[0] ?? ''
  const defaultLastName = nameParts.slice(1).join(' ')

  async function beginPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!firebaseConfigured || submissionLock.current) return

    submissionLock.current = true
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setNotificationError('')
    let persistedOrderId = ''

    try {
      const contact = {
        firstName: String(form.get('firstName') ?? '').trim(),
        lastName: String(form.get('lastName') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        phone: String(form.get('phone') ?? '').trim(),
        pickupDate: String(form.get('pickupDate') ?? ''),
      }

      setPickupDate(contact.pickupDate)

      const identity = await ensureCustomerIdentity()
      const stableAttemptId = attemptId.current ?? crypto.randomUUID()
      attemptId.current = stableAttemptId
      const orderId = `SL-${stableAttemptId.replaceAll('-', '').toUpperCase()}`
      const checkoutItems = cart.map(item => ({
        serviceId: item.service.id ?? '',
        garment: item.garment,
        material: item.material,
        answers: item.answers,
        quantity: item.quantity ?? 1,
      }))

      const session = await startTailoringCheckout(
        checkoutItems,
        contact,
        stableAttemptId,
        orderId,
        identity.id
      )

      const orderItems = session.items.map((item, index) => ({
        id: `${orderId}-${index + 1}`,
        garment: item.garment,
        material: item.material,
        service: item.service,
        answers: item.answers,
        price: item.price,
        quantity: item.quantity,
      }))

      const order: Omit<Order, 'id' | 'ownerId' | 'customerId'> = {
        customer: `${contact.firstName} ${contact.lastName}`,
        email: contact.email,
        phone: contact.phone,
        contact,
        garment:
          orderItems.length === 1
            ? orderItems[0].garment
            : `${orderItems.length} garments`,
        service: orderItems.map(item => item.service).join(', '),
        price: session.totalCents / 100,
        pickup: contact.pickupDate,
        status: 'Order Received',
        // Stays Unpaid until Stripe confirms the payment through the webhook.
        paymentStatus: 'Unpaid',
        payment: { status: 'Unpaid', method: 'card' },
        items: orderItems,
        orderDate: new Date().toISOString(),
      }

      await createCustomerOrder(
        identity.id,
        orderId,
        order,
        cart.map(item => item.photos ?? {})
      )

      persistedOrderId = orderId
      setSavedOrderId(orderId)
      if (!session.clientSecret) {
        throw new Error('Stripe did not return a secure checkout session.')
      }
      setClientSecret(session.clientSecret)
    } catch (reason) {
      const message =
        reason instanceof Error
          ? reason.message
          : 'Unable to save your order. Please try again.'
      setError(
        persistedOrderId
          ? `Order ${persistedOrderId} is saved, but checkout could not continue. ${message}`
          : message
      )
    } finally {
      submissionLock.current = false
      setBusy(false)
    }
  }

  function completePayment() {
    setConfirmed(true)
    onOrderPlaced()
    void notifyOrderByEmail('created', savedOrderId).catch(() => {
      setNotificationError('Your order is paid, but we could not send the confirmation email.')
    })
  }

  if (confirmed) {
    return (
      <main className="flow-page">
        <section className="flow-card">
          <p className="eyebrow">Order received</p>
          <h1>Thank you, we have your order.</h1>
          <p>
            Order number: <strong>{savedOrderId}</strong>
          </p>
          <p>
            You can check its status anytime with this order number, even
            without signing in. A confirmation with your tracking link is on
            its way to your email.
          </p>
          <p>
            Your price is locked in. We will contact you to coordinate your
            Riverside pickup on{' '}
            {new Date(`${pickupDate}T00:00:00`).toLocaleDateString(undefined, {
              weekday: 'long', month: 'long', day: 'numeric',
            })}.
          </p>
          {notificationError && (
            <p className="checkout-status-note" role="status">
              {notificationError}
            </p>
          )}
          <a
            className="button button-secondary"
            href={`/?track=${encodeURIComponent(savedOrderId)}`}
          >
            Track your order
          </a>
        </section>
      </main>
    )
  }

  return (
    <main className="flow-page">
      <section className="flow-card">
        <button className="back-button" type="button" onClick={onBack}>
          Back to cart
        </button>

        <p className="eyebrow">Checkout</p>
        <h1>Pickup and return in Riverside.</h1>

        {!clientSecret ? (
          <>
            <form onSubmit={beginPayment}>
              <div className="form-grid-two">
                <label>
                  First name
                  <input
                    name="firstName"
                    defaultValue={defaultFirstName}
                    autoComplete="given-name"
                    required
                  />
                </label>

                <label>
                  Last name
                  <input
                    name="lastName"
                    defaultValue={defaultLastName}
                    autoComplete="family-name"
                    required
                  />
                </label>
              </div>

              <label>
                Phone number
                <input
                  name="phone"
                  type="tel"
                  defaultValue={profile?.phone ?? ''}
                  autoComplete="tel"
                  required
                />
              </label>

              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  defaultValue={profile?.email ?? ''}
                  autoComplete="email"
                  required
                />
              </label>

              <label>
                Pickup date
                <input
                  name="pickupDate"
                  type="date"
                  min={today}
                  value={pickupDate}
                  onChange={event => setPickupDate(event.target.value)}
                  required
                />
              </label>

              <p className="checkout-location-note">
                Pickup and return delivery are currently available in Riverside
                only.
              </p>

              <div className="order-summary">
                {cart.map((item, index) => (
                  <div
                    className="cart-total"
                    key={`${item.service.id}-${index}`}
                  >
                    <span>
                      {item.garment} · {item.service.name}
                      {item.quantity && item.quantity > 1
                        ? ` × ${item.quantity}`
                        : ''}
                    </span>
                    <strong>${getItemTotal(item).toFixed(2)}</strong>
                  </div>
                ))}

                <div className="cart-total">
                  <span>
                    Pickup and return
                    {cart.length > 1 ? ' (waived for 2+ items)' : ''}
                  </span>
                  <strong>${pickupFee.toFixed(2)}</strong>
                </div>

                <div className="cart-total">
                  <span>Total</span>
                  <strong>${total.toFixed(2)}</strong>
                </div>
              </div>

              {!firebaseConfigured && (
                <p className="form-error" role="alert">
                  Order saving is unavailable because Firebase isn&apos;t
                  configured.
                </p>
              )}

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              <button
                className="button button-primary"
                type="submit"
                disabled={!firebaseConfigured || busy || cart.length === 0}
              >
                {busy ? 'Saving order…' : 'Continue to payment'}
              </button>
            </form>

            <p className="auth-benefits">
              You will pay by credit or debit card on the next step.
            </p>
          </>
        ) : (
          <>
            <p>Review your order and pay securely by card.</p>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <StripePayment
              clientSecret={clientSecret}
              onComplete={completePayment}
            />
          </>
        )}
      </section>
    </main>
  )
}