'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { listOrders } from '../../database/repositories/orders'
import type { Order, UserProfile } from '../types'
import { OrderInfoPage } from './order-info'

type OrderHistoryPageProps = {
  profile: UserProfile | null
  onSignIn: () => void
}

export function OrderHistoryPage({ profile, onSignIn }: OrderHistoryPageProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  const {
    data: orders = [],
    isLoading,
    error,
  } = useSWR(
    profile ? `order-history-${profile.id}` : null,
    () => listOrders(profile!.id, 'customer')
  )

  if (!profile) {
    return (
      <main className="flow-page">
        <section className="flow-card">
          <p className="eyebrow">Your account</p>
          <h1>Order history</h1>
          <p>Continue as a guest or sign in to view saved orders and track their status.</p>
          <button
            className="button button-primary"
            onClick={onSignIn}>
            Sign in or continue as guest
          </button>
        </section>
      </main>
    )
  }

  if (selectedOrder) {
    return (
      <OrderInfoPage
        order={selectedOrder}
        onBack={() => setSelectedOrder(null)}
      />
    )
  }
  return (
    <main className="flow-page">
      <section className="flow-card">
        <p className="eyebrow">Your account</p>
        <h1>Order history</h1>

        {profile.isGuest && (
          <p className="checkout-status-note">
            These orders are saved to this guest session. Create an account to access order history on other devices.
          </p>
        )}

        {isLoading ? (
          <p>Loading your orders…</p>
        ) : error ? (
          <p className="form-error" role="alert">
            We couldn&apos;t load your orders. Please refresh and try again.
          </p>
        ) : orders.length ? (
          orders.map(order => (
            <button
              className="history-order"
              type="button"
              key={order.id}
              onClick={() => setSelectedOrder(order)}
              aria-label={`View order ${order.id}`}
            >
              <span>
                <strong>{order.id}</strong>
                <small>{order.service} · {order.status}</small>
              </span>

              <span>
                <strong>${order.price.toFixed(2)}</strong>
                <small>{order.paymentStatus ?? 'Unpaid'}</small>
              </span>
            </button>
          ))
        ) : (
          <p>
            No orders are connected to this account yet. Your future orders will appear here.
          </p>
        )}
      </section>
    </main>
  )
}