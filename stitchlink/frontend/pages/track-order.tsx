'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { STATUS_STEPS } from '../../backend/status'
import { getPublicTrackingOrder, type PublicTrackingOrder } from '../../database/repositories/orders'
import type { Status } from '../types'

type TrackOrderPageProps = {
  orderCode: string
  setOrderCode: (value: string) => void
  autoLookup?: boolean
}

export function TrackOrderPage({
  orderCode,
  setOrderCode,
  autoLookup = false,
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
    () => getPublicTrackingOrder(submittedOrderCode)
  )
  const lookupError = error
    ? 'Order tracking is temporarily unavailable. Please try again.'
    : ''
  const notFound = Boolean(submittedOrderCode) && !isLoading && !error && !order
  const currentOrder =
    submittedOrderCode === orderCode.trim().toUpperCase() ? order : undefined

  function findOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmittedOrderCode(orderCode.trim().toUpperCase())
  }

  return (
    <main className="flow-page">
      <section className="flow-card">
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

            <div
              className="tracking-steps"
              aria-label={`Order status: ${currentOrder.status}`}
            >
              {STATUS_STEPS.map((step: Status) => (
                <span
                  className={step === currentOrder.status ? 'active' : ''}
                  aria-current={step === currentOrder.status ? 'step' : undefined}
                  key={step}
                >
                  {step}
                </span>
              ))}
            </div>

            <p>
              {currentOrder.garment} · {currentOrder.service}
            </p>
            <p>Estimated return: {currentOrder.pickup || 'To be confirmed'}</p>
          </div>
        )}
      </section>
    </main>
  )
}