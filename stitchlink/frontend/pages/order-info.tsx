'use client'

import { ORDER_STATUSES, type Order, type Status } from '../types'
import { STATUS_STEPS, statusIndex } from '../../backend/status'
import { describePayment } from '../checkout/payment'

type Address = { street?: string; city?: string; postcode?: string }

type OrderInfoPageProps = {
  order: Order
  onBack: () => void
  // The address saved in the customer's profile, used when the order has none saved.
  profileAddress?: Address | null
}

// Older orders (and orders without pickup/return) have no address saved,
// so this accepts undefined and returns '' in that case.
function formatAddress(address?: Address | null) {
  if (!address) return ''
  return [address.street, address.city, address.postcode].filter(Boolean).join(', ')
}

function formatDate(value: unknown): string {
  if (value == null || value === '') return 'To be confirmed'
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value))
      return new Date(`${value}T00:00:00`).toLocaleDateString()
    if (/^\d{4}-\d{2}-\d{2}T/.test(value))
      return new Date(value).toLocaleDateString()
    return value // already a display string like "Tue, Dec 3"
  }
  if (typeof value === 'number') return new Date(value).toLocaleDateString()
  if (value instanceof Date) return value.toLocaleDateString()
  if (
    typeof value === 'object' &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  )
    return (value as { toDate: () => Date }).toDate().toLocaleDateString()
  return 'To be confirmed'
}

const money = (n?: number) => `$${Number(n ?? 0).toFixed(2)}`

export function OrderInfoPage({ order, onBack, profileAddress }: OrderInfoPageProps) {
  const currentStep = statusIndex(order.status)

  const contactName = order.contact
    ? `${order.contact.firstName} ${order.contact.lastName}`
    : order.customer
  const contactEmail = order.contact?.email ?? order.email ?? '—'
  const contactPhone = order.contact?.phone ?? order.phone ?? '—'

  // Use the address saved on the order; if it has none, use the profile address.
  const fallbackAddress = formatAddress(profileAddress)
  const pickupAddress = formatAddress(order.pickupAddress) || fallbackAddress
  const returnAddress = formatAddress(order.returnAddress) || fallbackAddress

  // Assumes describePayment(order) returns { method, status }, for example
  // { method: 'Pay at pickup', status: 'Unpaid (due at pickup)' }.
  const payment = describePayment(order)

  const backButton = (
    <button
      type="button"
      className="button"
      onClick={onBack}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        width: 'auto',
        minHeight: 0,
        margin: '20px 0',
        padding: '10px 0',
        fontSize: '1.2rem',
      }}
    >
      <span aria-hidden="true" style={{ fontSize: '1.1em' }}>←</span> Back to order history
    </button>
  )

  return (
    <main className="flow-page">
      <section className="flow-card order-info-card">
        {backButton}
        <p className="eyebrow">Order details</p>
        <h1>{order.id}</h1>

        <div
          className="tracking-steps"
          aria-label={`Order status: ${order.status}`}
        >
          {STATUS_STEPS.map((step: Status, index: number) => (
            <span
              className={index <= currentStep ? 'active' : ''}
              aria-current={step === order.status ? 'step' : undefined}
              key={step}
            >
              {step}
            </span>
          ))}
        </div>

        <div className="order-info-grid">
          <section>
            <h2>Order and pickup</h2>
            <dl>
              <dt>Name for the order</dt>
              <dd>{order.customer ?? contactName}</dd>

              <dt>Status</dt>
              <dd>{order.status}</dd>

              <dt>Order date</dt>
              <dd>{formatDate(order.orderDate)}</dd>

              <dt>Pickup date</dt>
              <dd>{formatDate(order.pickupWindow?.date ?? order.pickup)}</dd>

              <dt>Estimated return</dt>
              <dd>{formatDate(order.estimatedReturn)}</dd>
            </dl>
          </section>

          <section>
            <h2>Contact</h2>
            <dl>
              <dt>Name</dt>
              <dd>{contactName}</dd>

              <dt>Email</dt>
              <dd>{contactEmail}</dd>

              <dt>Phone</dt>
              <dd>{contactPhone}</dd>
            </dl>
          </section>
        </div>

        <section className="order-info-addresses">
          <h2>Addresses</h2>
          <dl>
            <dt>Pickup address</dt>
            <dd>{pickupAddress || 'Not provided'}</dd>

            <dt>Return address</dt>
            <dd>{returnAddress || 'Not provided'}</dd>
          </dl>
        </section>

        <section className="order-items-detail">
          <h2>Items and instructions</h2>

          {order.items?.length ? (
            order.items.map((item, index) => (
              <article
                className="cart-item"
                key={item.id || `${item.service}-${index}`}
              >
                <div>
                  <h3>
                    {item.garment} · {item.service}
                  </h3>
                  <p>{item.material ?? 'Material not specified'}</p>

                  {Object.entries(item.answers ?? {}).map(
                    ([question, answer]) => (
                      <p key={question}>
                        <strong>{question}:</strong> {answer}
                      </p>
                    )
                  )}

                  {item.photoUrl && (
                    <img
                      className="order-item-photo"
                      src={item.photoUrl}
                      alt={`${item.garment} ${item.service} reference photo`}
                    />
                  )}
                </div>

                <strong>{money(item.price)}</strong>
              </article>
            ))
          ) : (
            <article className="cart-item">
              <div>
                <h3>
                  {order.garment} · {order.service}
                </h3>
                <p>Item details will appear here when saved with the order.</p>
              </div>
              <strong>{money(order.price)}</strong>
            </article>
          )}
        </section>
          {(() => {
          const itemsTotal = (order.items ?? []).reduce((sum, i) => sum + Number(i.price ?? 0), 0)
          const fee = Number(order.price ?? 0) - itemsTotal
          return order.items?.length && fee > 0 ? (
            <div className="order-info-payment">
              <span>Pickup and return fee</span>
              <strong>{money(fee)}</strong>
            </div>
          ) : null
        })()}
        <div className="order-info-payment">
          <span>Total cost</span>
          <strong>{money(order.price)}</strong>
          <span>Payment method</span>
          <strong>{payment.method}</strong>
          <span>Payment status</span>
          <strong>{payment.status}</strong>
        </div>

        {order.status === 'Action Needed' && (
          <p className="form-error" role="status">
            We need a little more information to continue. Please contact StitchLink.
          </p>
        )}

        {!ORDER_STATUSES.includes(order.status) && (
          <p className="form-error" role="status">
            We couldn&apos;t determine this order&apos;s current status.
          </p>
        )}

        {backButton}
      </section>
    </main>
  )
}