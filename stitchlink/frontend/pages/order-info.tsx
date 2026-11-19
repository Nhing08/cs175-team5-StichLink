'use client'

import { ORDER_STATUSES, type Order, type Status } from '../types'
import { PrivateOrderPhoto } from '../components/private-order-photo'
import { STATUS_STEPS, statusIndex } from '../../backend/status'

type OrderInfoPageProps = {
  order: Order
  onBack: () => void
}

export function OrderInfoPage({ order, onBack }: OrderInfoPageProps) {
  const currentStep = statusIndex(order.status)

  const contactName = order.contact
    ? `${order.contact.firstName} ${order.contact.lastName}`
    : order.customer
  const contactEmail = order.contact?.email ?? order.email ?? '—'
  const contactPhone = order.contact?.phone ?? order.phone ?? '—'

  return (
    <main className="flow-page">
      <section className="flow-card order-info-card">
        <button className="back-button" type="button" onClick={onBack}>
          Back to order history
        </button>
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
          ))}</div>

        <div className="order-info-grid">
          <section>
            <h2>Order and pickup</h2>
            <dl>
              <dt>Status</dt>
              <dd>{order.status}</dd>

              <dt>Order date</dt>
              <dd>{order.orderDate ?? 'To be confirmed'}</dd>

              <dt>Pickup date</dt>
              <dd>{order.pickupWindow?.date ?? order.pickup}</dd>

              <dt>Estimated return</dt>
              <dd>{order.estimatedReturn ?? 'To be confirmed'}</dd>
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

        <section className="order-items-detail">
          <h2>Items and instructions</h2>

          {order.items?.length ? (
            order.items.map((item, index) => (
              <article
                className="cart-item"
                key={item.id || `${item.service}-${index}`}
              >
                <div>
                  <h3>{item.garment} · {item.service}
                  </h3>
                  <p>{item.material ?? 'Material not specified'}</p>

                  {Object.entries(item.answers ?? {}).map(
                    ([question, answer]) => (
                      <p key={question}>
                        <strong>{question}:</strong> {answer}
                      </p>
                    )
                  )}

                  {item.photos?.frontPath && (
                    <PrivateOrderPhoto
                      path={item.photos.frontPath}
                      alt={`${item.garment} front view`}
                    />
                  )}

                  {item.photos?.backPath && (
                    <PrivateOrderPhoto
                      path={item.photos.backPath}
                      alt={`${item.garment} back view`}
                    />
                  )}

                  {item.photos?.detailPath && (
                    <PrivateOrderPhoto
                      path={item.photos.detailPath}
                      alt={`${item.garment} repair location close-up`}
                    />
                  )}

                  {item.photoUrl && !item.photos && (
                    <img
                      className="order-item-photo"
                      src={item.photoUrl}
                      alt={`${item.garment} ${item.service} reference photo`}
                    />
                  )}
                </div>

                <strong>${item.price.toFixed(2)}</strong>
              </article>
            ))
          ) : (
            <article className="cart-item">
              <div>
                <h3>{order.garment} · {order.service}</h3>
                <p>Item details will appear here when saved with the order.</p>
              </div>
              <strong>${order.price.toFixed(2)}</strong>
            </article>
          )}
        </section>

        <div className="order-info-payment">
          <span>Total cost</span>
          <strong>${order.price.toFixed(2)}</strong>
          <span>Payment status</span>
          <strong>{order.paymentStatus ?? 'Unpaid'}</strong>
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
      </section>
    </main>
  )
}