'use client'

import { useRef, useState, type FormEvent } from 'react'
import { notifyOrderByEmail } from '../order-notifications'
import { ensureCustomerIdentity } from '../../backend/auth/firebase-auth'
import { firebaseConfigured } from '../../database/firebase/client'
import { createCustomerOrder } from '../../database/repositories/orders'
import { StripePayment } from '../components/stripe-payment'
import { OrderPhotoGallery } from '../components/order-photos'
import type { Order, OrderItem, UserProfile } from '../types'
import type { CustomerCartItem } from './customer-types'
import { TEMPORARY_PICKUP_FEE } from './cart'
import { localDateString } from '../checkout/local-date'

type CheckoutPageProps = {
  cart: CustomerCartItem[]
  profile: UserProfile | null
  onBack: () => void
  onOrderSaved?: () => void
  onTrackOrder?: (orderCode: string) => void
}

function getItemTotal(item: CustomerCartItem) {
  const unitPrice = Number(item.service.price.replace(/[^0-9.]/g, ''))
  return unitPrice * (item.quantity ?? 1)
}

export function CheckoutPage({ cart, profile, onBack, onOrderSaved, onTrackOrder }: CheckoutPageProps) {
  const [clientSecret, setClientSecret] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pickupDate, setPickupDate] = useState(() => localDateString())
  const [savedOrderId, setSavedOrderId] = useState('')
  const [savedPaymentMethod, setSavedPaymentMethod] = useState<'card' | 'pay-at-pickup'>('card')
  const [notificationError, setNotificationError] = useState('')
  const [confirmedItems, setConfirmedItems] = useState<OrderItem[]>([])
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
    if (!firebaseConfigured || submissionLock.current || cart.length === 0) return

    submissionLock.current = true
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setNotificationError('')
    let persistedOrderId = ''
    let orderSaved = false

    try {
      const contact = {
        firstName: String(form.get('firstName') ?? '').trim(),
        lastName: String(form.get('lastName') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        phone: String(form.get('phone') ?? '').trim(),
        pickupDate: String(form.get('pickupDate') ?? ''),
      }

      setPickupDate(contact.pickupDate)

      const paymentMethod =
        form.get('paymentMethod') === 'pay-at-pickup' ? 'pay-at-pickup' : 'card'
      const identity = await ensureCustomerIdentity()
      const stableAttemptId = attemptId.current ?? crypto.randomUUID()
      attemptId.current = stableAttemptId
      const orderId = `SL-${stableAttemptId.replaceAll('-', '').toUpperCase()}`
      if (paymentMethod === 'card') {
        throw new Error('Card payments are not available yet. Please choose pay at pickup.')
      }

      const session = {
        totalCents: Math.round(total * 100),
        items: cart.map(item => ({
          garment: item.garment,
          material: item.material,
          service: item.service.name,
          answers: item.answers,
          price: getItemTotal(item) / (item.quantity ?? 1),
          quantity: item.quantity ?? 1,
        })),
      }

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
        paymentStatus: paymentMethod === 'pay-at-pickup' ? 'Pay at pickup' : 'Unpaid',
        payment: {
          status: paymentMethod === 'pay-at-pickup' ? 'Pay at pickup' : 'Unpaid',
          method: paymentMethod,
        },
        items: orderItems,
        orderDate: new Date().toISOString(),
      }

      await createCustomerOrder(
        identity.id,
        orderId,
        order,
        cart.map(item => item.photos)
      )

      persistedOrderId = orderId
      orderSaved = true
      setConfirmedItems(
        cart.map((item, index) => ({
          id: `${orderId}-${index + 1}`,
          garment: item.garment,
          service: item.service.name,
          answers: {},
          price: 0,
          photos: item.photos,
        }))
      )
      setSavedOrderId(orderId)
      setSavedPaymentMethod(paymentMethod)
      onOrderSaved?.()
      if (paymentMethod === 'pay-at-pickup') {
        setConfirmed(true)
        void notifyOrderByEmail('created', orderId).catch(() => {
          setNotificationError('Your order is saved, but we could not send the confirmation email.')
        })
      } else if (
        'clientSecret' in session &&
        typeof session.clientSecret === 'string'
      ) {
        setClientSecret(session.clientSecret)
      } else {
        throw new Error('Stripe did not return a secure checkout session.')
      }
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
      if (!orderSaved) submissionLock.current = false
      setBusy(false)
    }
  }

  function completePayment() {
    setConfirmed(true)
    void notifyOrderByEmail('created', savedOrderId).catch(() => {
      setNotificationError('Your order is paid, but we could not send the confirmation email.')
    })
  }

  if (confirmed) {
    return (
      <main className="flow-page">
        <section className="flow-card">
          <p className="eyebrow">
            {savedPaymentMethod === 'pay-at-pickup' ? 'Order received' : 'Payment complete'}
          </p>
          <h1>Thank you.</h1>
          <p>
            Your order {savedOrderId} is saved. You can check its status anytime
            with this order number, even without signing in.
          </p>
          <p>
            {savedPaymentMethod === 'pay-at-pickup'
              ? 'Payment is due at pickup. We will contact you to coordinate your Riverside pickup.'
              : 'We will contact you to coordinate your Riverside pickup. The final quote may change after the garment is reviewed.'}
          </p>
          {notificationError && (
            <p className="checkout-status-note" role="status">
              {notificationError}
            </p>
          )}
          <OrderPhotoGallery
            orderId={savedOrderId}
            heading="Photos you sent"
            items={confirmedItems}
          />
          <a
            className="button button-secondary"
            href={`/?track=${encodeURIComponent(savedOrderId)}`}
            onClick={event => {
              if (!onTrackOrder) return
              event.preventDefault()
              onTrackOrder(savedOrderId)
            }}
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

              <fieldset className="payment-options">
                <legend>Payment method</legend>
                <label>
                  <input type="radio" name="paymentMethod" value="card" disabled />
                  Pay by card with Stripe (coming soon)
                </label>
                <label>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="pay-at-pickup"
                    defaultChecked
                  />
                  Pay at pickup (no card needed)
                </label>
              </fieldset>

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
                    Pickup and return{' '}
                    {cart.length > 1 ? '(waived)' : '(temporary fee)'}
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
                  configured. Pay-at-pickup skips Stripe, but Firebase is still
                  required to store and track an order.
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
                {busy ? 'Saving order…' : 'Continue'}
              </button>
            </form>

            <p className="auth-benefits">
              Choose pay at pickup to test order placement without Stripe.
              Orders and garment photos still require Firebase to be configured.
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