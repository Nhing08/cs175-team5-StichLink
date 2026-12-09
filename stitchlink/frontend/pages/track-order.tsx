'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { STATUS_STEPS, statusIndex } from '../../backend/status'
import { getCustomerOrder, getPublicTrackingOrder, type PublicTrackingOrder } from '../../database/repositories/orders'
import { OrderPhotoGallery } from '../components/order-photos'
import type { Status } from '../types'
import { ArrowLeft } from 'lucide-react'

type TrackOrderPageProps = {
  orderCode: string
  setOrderCode: (value: string) => void
  autoLookup?: boolean
  // Signed-in (non-guest) customer id. Photos are private, so they are only shown to the order's owner.
  viewerId?: string
  // Goes to the customer Home page (same as the StitchLink logo in the header).
  onHome: () => void
}

// Fields the spec wants that the lookup may not return yet.
// They are optional, so nothing breaks while they are missing.
type TrackingView = PublicTrackingOrder & {
  firstName?: string
  items?: { garment: string; service: string }[]
  estimatedReturn?: unknown
}

function formatDate(value: unknown): string {
  if (value == null || value === '') return 'To be confirmed'
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value))
      return new Date(`${value}T00:00:00`).toLocaleDateString()
    if (/^\d{4}-\d{2}-\d{2}T/.test(value))
      return new Date(value).toLocaleDateString()
    return value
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

export function TrackOrderPage({
  orderCode,
  setOrderCode,
  autoLookup = false,
  viewerId,
  onHome,
}: TrackOrderPageProps) {
  const [submittedOrderCode, setSubmittedOrderCode] = useState(() =>
    autoLookup ? orderCode.trim().toUpperCase() : ''
  )
  const {
    data: order,
    error,
    isLoading,
  } = useSWR<PublicTrackingOrder | undefined>(
    submittedOrderCode ? `public-tracking-${submittedOrderCode}` : null,
    () => getPublicTrackingOrder(submittedOrderCode),
    {
      // Stop polling when the order is completed or wasn't found.
      refreshInterval: latest =>
        !latest || latest.status === 'Completed' ? 0 : 15000,
      revalidateOnFocus: true,
    }
  )
  // The public tracking record has no photos. If the viewer is signed in, try their own copy of
  // the order (one read, not repeated); anyone else simply sees no photos.
  const { data: ownOrder } = useSWR(
    viewerId && order ? ['own-order-photos', viewerId, order.id] : null,
    () => getCustomerOrder(viewerId!, order!.id),
    { revalidateOnFocus: false, shouldRetryOnError: false }
  )
  const lookupError = error
    ? 'Order tracking is temporarily unavailable. Please try again.'
    : ''
  const notFound = Boolean(submittedOrderCode) && !isLoading && !error && !order
  const currentOrder = (
    submittedOrderCode === orderCode.trim().toUpperCase() ? order : undefined
  ) as TrackingView | undefined

  const currentStep = currentOrder ? statusIndex(currentOrder.status) : -1

  const itemLabels: string[] = currentOrder
    ? currentOrder.items?.length
      ? currentOrder.items.map(item => `${item.garment} · ${item.service}`)
      : [`${currentOrder.garment} · ${currentOrder.service}`]
    : []

  function findOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmittedOrderCode(orderCode.trim().toUpperCase())
  }

  const homeButton = (
    <button
      type="button"
      className="button"
      onClick={onHome}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        width: 'auto',
        minHeight: 0,
        margin: '20px 0',
        padding: '6px 14px',
        fontSize: '1.1rem',
      }}
    >
      <span aria-hidden="true" style={{ fontSize: '1.1em' }}>←</span>Back to Home
    </button>
  )

  return (
    <main className="flow-page">
      <section className="flow-card">
        {homeButton}

        <p className="eyebrow">Private order tracking</p>
        <h1>Track your order</h1>

        <p>
          Enter the order number from your confirmation email. No sign-in is
          needed. Keep the number private because it provides access to this
          order&apos;s status.
        </p>

        <form onSubmit={findOrder}>
          <label>
            Order number
            <input
              value={orderCode}
              onChange={event => setOrderCode(event.target.value)}
              placeholder="SL-…"
              autoCapitalize="characters"
              autoComplete="off"
              required
            />
          </label>

          <button
            className="button button-primary"
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? 'Looking up order…' : 'View status'}
          </button>
        </form>

        {lookupError && (
          <p className="form-error" role="alert">
            {lookupError}
          </p>
        )}

        {notFound && (
          <p className="form-error" role="status">
            We couldn&apos;t find that order. Check the number in your email and
            try again.
          </p>
        )}

        {currentOrder && (
          <div className="tracking-result">
            <h2>{currentOrder.id}</h2>

            {currentOrder.firstName && (
              <p>Hi {currentOrder.firstName}, here&apos;s where your order is.</p>
            )}

            <div
              className="tracking-steps"
              aria-label={`Order status: ${currentOrder.status}`}
            >
              {STATUS_STEPS.map((step: Status, index: number) => (
                <span
                  className={index <= currentStep ? 'active' : ''}
                  aria-current={step === currentOrder.status ? 'step' : undefined}
                  key={step}
                >
                  {step}
                </span>
              ))}
            </div>

            <h3>Items</h3>
            <ul>
              {itemLabels.map((label, index) => (
                <li key={`${label}-${index}`}>{label}</li>
              ))}
            </ul>
            <p>
              {currentStep >= 2
                ? `Pickup: Completed (scheduled for ${formatDate(currentOrder.pickup)})`
                : `Pickup scheduled: ${formatDate(currentOrder.pickup)}`}
            </p>
            <p>Estimated return: {formatDate(currentOrder.estimatedReturn)}</p>
            {ownOrder && ownOrder.id === currentOrder.id && (
              <OrderPhotoGallery orderId={ownOrder.id} items={ownOrder.items} />
            )}
          </div>
        )}

        {homeButton}
      </section>
    </main>
  )
}