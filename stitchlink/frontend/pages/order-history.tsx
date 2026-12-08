'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { listOrders } from '../../database/repositories/orders'
import { sortNewestFirst } from '../order-filters'
import type { Order, UserProfile } from '../types'
import { OrderInfoPage } from './order-info'
import { ArrowLeft } from 'lucide-react'

type OrderHistoryPageProps = {
  profile: UserProfile | null
  onSignIn: () => void
  onBackHome?: () => void
}

function isCompleted(order: Order) {
  return String(order.status).toLowerCase() === 'completed'
}

export function OrderHistoryPage({ profile, onSignIn, onBackHome }: OrderHistoryPageProps) {
  const backHome = onBackHome && (
    <button className="back-button" type="button" onClick={onBackHome}>
      <ArrowLeft aria-hidden="true" size={18} />
      Back to Home
    </button>
  )
  
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const {
    data: fetchedOrders = [],
    isLoading,
    error,
  } = useSWR(
    profile ? `order-history-${profile.id}` : null,
    () => listOrders(profile!.id, 'customer')
  )
  const orders = sortNewestFirst(fetchedOrders)

  const selectedOrder = orders.find(order => order.id === selectedId) ?? null

  if (!profile) {
    return (
      <main className="flow-page">
        <section className="flow-card">
          {backHome}
          <p className="eyebrow">Your account</p>
          <h1>Order history</h1>
          <p>Continue as a guest or sign in to view saved orders and track their status.</p>
          <button className="button button-primary" onClick={onSignIn}>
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
        onBack={() => setSelectedId(null)}
      />
    )
  }

  return (
    <main className="flow-page">
      <section className="flow-card">
        {backHome}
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
          orders.map(order => {
            const completed = isCompleted(order)
            return (
              <button
                className="history-order"
                type="button"
                key={order.id}
                onClick={() => setSelectedId(order.id)}
                aria-label={`View order ${order.id}, ${completed ? 'completed' : 'in progress'}, $${order.price.toFixed(2)}`}
              >
                <span>
                  <strong>{order.id}</strong>
                  <small>{completed ? 'Completed' : 'In progress'}</small>
                </span>

                <span>
                  <strong>${order.price.toFixed(2)}</strong>
                </span>
              </button>
            )
          })
        ) : (
          <p>
            No orders are connected to this account yet. Your future orders will appear here.
          </p>
        )}
      </section>
    </main>
  )
}