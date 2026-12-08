'use client'

import { Suspense, lazy, useRef, useState, type FormEvent } from 'react'
import { notifyOrderByEmail } from '../order-notifications'
import { ensureCustomerIdentity } from '../../backend/auth/firebase-auth'
import { firebaseConfigured } from '../../database/firebase/client'
import { createCustomerOrder } from '../../database/repositories/orders'
import { OrderPhotoGallery } from '../components/order-photos'
import type { Address, Order, OrderItem, UserProfile } from '../types'
import type { CustomerCartItem } from './customer-types'
import { PICKUP_FEE_CENTS } from './cart'
import { localDateString } from '../checkout/local-date'
import { taxCents } from '../../backend/data/pricing'
import { CARD_PAYMENTS_AVAILABLE, estimateCardFee } from '../checkout/payment'
import { confirmCardPayment, startCardCheckout } from '../checkout/card-checkout'
import { formatAddress } from '../checkout/address'
import {
  cleanAddress,
  validateCheckoutForm,
  type CheckoutErrors,
} from '../checkout/validation'

const StripePayment = lazy(() =>
  import('../components/stripe-payment').then(module => ({ default: module.StripePayment }))
)

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <small className="field-error" id={id} role="alert">
      {message}
    </small>
  ) : null
}

function AddressSummary({ addresses }: { addresses: { pickup: Address; return: Address } }) {
  return (
    <div className="order-summary">
      <div className="cart-total">
        <span>Pickup address</span>
        <strong>{formatAddress(addresses.pickup)}</strong>
      </div>
      <div className="cart-total">
        <span>Return address</span>
        <strong>{formatAddress(addresses.return)}</strong>
      </div>
    </div>
  )
}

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
  const [errors, setErrors] = useState<CheckoutErrors>({})
  const [sameReturnAddress, setSameReturnAddress] = useState(true)
  const [savedAddresses, setSavedAddresses] = useState<{ pickup: Address; return: Address } | null>(null)
  const [paymentChoice, setPaymentChoice] = useState<'card' | 'pay-at-pickup'>('pay-at-pickup')
  const [cardSessionId, setCardSessionId] = useState('')
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)
  const attemptId = useRef<string | null>(null)
  const submissionLock = useRef(false)

  const today = localDateString()
  const subtotal = cart.reduce((sum, item) => sum + getItemTotal(item), 0)
  const pickupFee = cart.length === 1 ? PICKUP_FEE_CENTS : 0
  const tax = taxCents(Math.round((subtotal + pickupFee) * 100)) / 100
  const total = subtotal + pickupFee + tax
  // Estimate only; the payments server works out the real fee when card checkout starts.
  const cardFee = paymentChoice === 'card' ? estimateCardFee(total) : 0

  const nameParts = (profile?.name ?? '').trim().split(' ')
  const defaultFirstName = nameParts[0] ?? ''
  const defaultLastName = nameParts.slice(1).join(' ')

  function clearFieldError(name: string) {
    setErrors(current => {
      const next = { ...current }
      delete next[name as keyof CheckoutErrors]
      if (name === 'email' || name === 'phone') delete next.contact
      return next
    })
  }

  async function beginPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!firebaseConfigured || submissionLock.current || cart.length === 0) return

    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const text = (name: string) => String(form.get(name) ?? '')
    const pickupAddress = cleanAddress({
      street: text('pickupStreet'),
      city: text('pickupCity'),
      postcode: text('pickupPostcode'),
    })
    const useSameAddress = form.get('sameReturnAddress') === 'on'
    const returnAddress = useSameAddress
      ? pickupAddress
      : cleanAddress({
          street: text('returnStreet'),
          city: text('returnCity'),
          postcode: text('returnPostcode'),
        })

    const found = validateCheckoutForm(
      {
        firstName: text('firstName'),
        lastName: text('lastName'),
        email: text('email'),
        phone: text('phone'),
        pickupDate: text('pickupDate'),
        pickupAddress,
        sameReturnAddress: useSameAddress,
        returnAddress,
      },
      today
    )
    setErrors(found)
    if (Object.keys(found).length) {
      setError('')
      window.setTimeout(() => {
        formElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      }, 0)
      return
    }

    submissionLock.current = true
    setBusy(true)
    setError('')
    setNotificationError('')
    let persistedOrderId = ''
    let orderSaved = false

    try {
      const contact = {
        firstName: text('firstName').trim(),
        lastName: text('lastName').trim(),
        email: text('email').trim(),
        phone: text('phone').trim(),
        pickupDate: text('pickupDate'),
      }

      setPickupDate(contact.pickupDate)

      const paymentMethod =
        form.get('paymentMethod') === 'pay-at-pickup' ? 'pay-at-pickup' : 'card'
      if (paymentMethod === 'card' && !CARD_PAYMENTS_AVAILABLE) {
        throw new Error('Card payments are not available yet. Please choose pay at pickup.')
      }
      const identity = await ensureCustomerIdentity()
      const stableAttemptId = attemptId.current ?? crypto.randomUUID()
      attemptId.current = stableAttemptId
      const orderId = `SL-${stableAttemptId.replaceAll('-', '').toUpperCase()}`

      // Card orders are priced by the payments server, so the saved total always
      // matches what Stripe charges. Pay at pickup keeps the cart's own prices.
      const cardSession =
        paymentMethod === 'card'
          ? await startCardCheckout(
              orderId,
              identity.id,
              cart.map(item => ({
                serviceId: item.service.id ?? '',
                garment: item.garment,
                quantity: item.quantity ?? 1,
              })),
              contact.email
            )
          : null

      const session = {
        totalCents: cardSession ? cardSession.totalCents : Math.round(total * 100),
        clientSecret: cardSession?.clientSecret,
        items: cart.map((item, index) => ({
          garment: item.garment,
          material: item.material,
          service: item.service.name,
          answers: item.answers,
          price: cardSession?.items[index]?.price ?? getItemTotal(item) / (item.quantity ?? 1),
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
        pickupAddress,
        returnAddress,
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
        ...(cardSession ? { cardFee: cardSession.feeCents / 100 } : {}),
        items: orderItems,
        orderDate: new Date().toISOString(),
      }

      await createCustomerOrder(
        identity.id,
        orderId,
        order,
        cart.map(item => item.photos),
        { saveProfile: !identity.isGuest }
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
      setSavedAddresses({ pickup: pickupAddress, return: returnAddress })
      onOrderSaved?.()
      if (paymentMethod === 'pay-at-pickup') {
        setConfirmed(true)
        void notifyOrderByEmail('created', orderId).catch(() => {
          setNotificationError('Your order is saved, but we could not send the confirmation email.')
        })
      } else if (session.clientSecret && cardSession) {
        setCardSessionId(cardSession.sessionId)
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

  async function completePayment() {
    // Only the payments server can mark the order Paid, after checking with Stripe.
    setPaymentConfirmed(await confirmCardPayment(cardSessionId))
    setConfirmed(true)
    void notifyOrderByEmail('created', savedOrderId).catch(() => {
      setNotificationError('Your order is saved, but we could not send the confirmation email.')
    })
  }

  if (confirmed) {
    return (
      <main className="flow-page">
        <section className="flow-card">
          <p className="eyebrow">
            {savedPaymentMethod === 'card' && paymentConfirmed ? 'Payment received' : 'Order received'}
          </p>
          <h1>Thank you.</h1>
          <p>
            Your order {savedOrderId} is saved. You can check its status anytime
            with this order number, even without signing in.
          </p>
          <p>
            {savedPaymentMethod === 'pay-at-pickup'
              ? 'Payment is due at pickup. We will contact you to coordinate your Riverside pickup.'
              : paymentConfirmed
                ? 'Your card payment is confirmed. We will contact you to coordinate your Riverside pickup.'
                : 'Payment processing: your order will show as paid once Stripe confirms the payment. We will contact you to coordinate your Riverside pickup.'}
          </p>
          {savedAddresses && <AddressSummary addresses={savedAddresses} />}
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
            <form
              onSubmit={beginPayment}
              onInput={event => {
                const name = (event.target as HTMLInputElement).name
                if (name) clearFieldError(name)
              }}
              noValidate
            >
              <div className="form-grid-two">
                <label>
                  First name
                  <input
                    name="firstName"
                    defaultValue={defaultFirstName}
                    autoComplete="given-name"
                    aria-invalid={Boolean(errors.firstName)}
                    aria-describedby={errors.firstName ? 'err-firstName' : undefined}
                  />
                  <FieldError id="err-firstName" message={errors.firstName} />
                </label>

                <label>
                  Last name
                  <input
                    name="lastName"
                    defaultValue={defaultLastName}
                    autoComplete="family-name"
                    aria-invalid={Boolean(errors.lastName)}
                    aria-describedby={errors.lastName ? 'err-lastName' : undefined}
                  />
                  <FieldError id="err-lastName" message={errors.lastName} />
                </label>
              </div>

              <p className="checkout-location-note">
                Enter an email address, a phone number, or both. At least one is required.
              </p>
              {errors.contact && (
                <p className="form-error" role="alert">{errors.contact}</p>
              )}

              <label>
                Phone number
                <input
                  name="phone"
                  type="tel"
                  defaultValue={profile?.phone ?? ''}
                  autoComplete="tel"
                  aria-invalid={Boolean(errors.phone || errors.contact)}
                  aria-describedby={errors.phone ? 'err-phone' : undefined}
                />
                <FieldError id="err-phone" message={errors.phone} />
              </label>

              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  defaultValue={profile?.email ?? ''}
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email || errors.contact)}
                  aria-describedby={errors.email ? 'err-email' : undefined}
                />
                <FieldError id="err-email" message={errors.email} />
              </label>

              <label>
                Pickup date
                <input
                  name="pickupDate"
                  type="date"
                  min={today}
                  value={pickupDate}
                  onChange={event => setPickupDate(event.target.value)}
                  aria-invalid={Boolean(errors.pickupDate)}
                  aria-describedby={errors.pickupDate ? 'err-pickupDate' : undefined}
                />
                <FieldError id="err-pickupDate" message={errors.pickupDate} />
              </label>

              <fieldset className="address-fieldset">
                <legend>Pickup address</legend>
                <label>
                  Street address
                  <input
                    name="pickupStreet"
                    defaultValue={profile?.address?.street ?? ''}
                    autoComplete="street-address"
                    aria-invalid={Boolean(errors.pickupStreet)}
                    aria-describedby={errors.pickupStreet ? 'err-pickupStreet' : undefined}
                  />
                  <FieldError id="err-pickupStreet" message={errors.pickupStreet} />
                </label>
                <div className="form-grid-two">
                  <label>
                    City
                    <input
                      name="pickupCity"
                      defaultValue={profile?.address?.city || 'Riverside'}
                      autoComplete="address-level2"
                      aria-invalid={Boolean(errors.pickupCity)}
                      aria-describedby={errors.pickupCity ? 'err-pickupCity' : undefined}
                    />
                    <FieldError id="err-pickupCity" message={errors.pickupCity} />
                  </label>
                  <label>
                    ZIP code
                    <input
                      name="pickupPostcode"
                      defaultValue={profile?.address?.postcode ?? ''}
                      autoComplete="postal-code"
                      inputMode="numeric"
                      aria-invalid={Boolean(errors.pickupPostcode)}
                      aria-describedby={errors.pickupPostcode ? 'err-pickupPostcode' : undefined}
                    />
                    <FieldError id="err-pickupPostcode" message={errors.pickupPostcode} />
                  </label>
                </div>
              </fieldset>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  name="sameReturnAddress"
                  checked={sameReturnAddress}
                  onChange={event => setSameReturnAddress(event.target.checked)}
                />
                Return to the same address
              </label>

              <fieldset className="address-fieldset" hidden={sameReturnAddress}>
                <legend>Return address</legend>
                <label>
                  Street address
                  <input
                    name="returnStreet"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.returnStreet)}
                    aria-describedby={errors.returnStreet ? 'err-returnStreet' : undefined}
                  />
                  <FieldError id="err-returnStreet" message={errors.returnStreet} />
                </label>
                <div className="form-grid-two">
                  <label>
                    City
                    <input
                      name="returnCity"
                      defaultValue="Riverside"
                      autoComplete="off"
                      aria-invalid={Boolean(errors.returnCity)}
                      aria-describedby={errors.returnCity ? 'err-returnCity' : undefined}
                    />
                    <FieldError id="err-returnCity" message={errors.returnCity} />
                  </label>
                  <label>
                    ZIP code
                    <input
                      name="returnPostcode"
                      autoComplete="off"
                      inputMode="numeric"
                      aria-invalid={Boolean(errors.returnPostcode)}
                      aria-describedby={errors.returnPostcode ? 'err-returnPostcode' : undefined}
                    />
                    <FieldError id="err-returnPostcode" message={errors.returnPostcode} />
                  </label>
                </div>
              </fieldset>

              <p className="checkout-location-note">
                Pickup and return delivery are currently available in Riverside
                only.
              </p>

              <fieldset className="payment-options">
                <legend>Payment method</legend>
                <label>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="card"
                    disabled={!CARD_PAYMENTS_AVAILABLE}
                    checked={paymentChoice === 'card'}
                    onChange={() => setPaymentChoice('card')}
                  />
                  Pay by card with Stripe{CARD_PAYMENTS_AVAILABLE ? '' : ' (coming soon)'}
                </label>
                <label>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="pay-at-pickup"
                    checked={paymentChoice === 'pay-at-pickup'}
                    onChange={() => setPaymentChoice('pay-at-pickup')}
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
                  <span>Sales tax (7.75%)</span>
                  <strong>${tax.toFixed(2)}</strong>
                </div>

                {paymentChoice === 'card' && (
                  <div className="cart-total">
                    <span>Card processing fee (2.9% + $0.30)</span>
                    <strong>${cardFee.toFixed(2)}</strong>
                  </div>
                )}

                <div className="cart-total">
                  <span>Total</span>
                  <strong>${(total + cardFee).toFixed(2)}</strong>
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
            {savedAddresses && <AddressSummary addresses={savedAddresses} />}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <Suspense fallback={<p role="status">Loading secure payment…</p>}>
              <StripePayment
                clientSecret={clientSecret}
                onComplete={completePayment}
              />
            </Suspense>
          </>
        )}
      </section>
    </main>
  )
}