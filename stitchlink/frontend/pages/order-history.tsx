'use client'


import { useState } from 'react'
import useSWR from 'swr'
import { listOrders } from '../../database/repositories/orders'
import type { Order, UserProfile } from '../types'
import { OrderInfoPage } from './order-info'
import { ArrowLeft } from 'lucide-react'

type OrderHistoryPageProps = {
  profile: UserProfile | null
  onSignIn: () => void
  // Goes to the customer Home page (same as the StitchLink logo in the header).
  onHome: () => void
  // Goes to the customer Profile page (same as the Profile button in the header).
  onProfile: () => void
}

function isCompleted(order: Order) {
  return String(order.status).toLowerCase() === 'completed'
}

export function OrderHistoryPage({ profile, onSignIn, onHome, onProfile }: OrderHistoryPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const {
    data: orders = [],
    isLoading,
    error,
  } = useSWR(
    profile ? `order-history-${profile.id}` : null,
    () => listOrders(profile!.id, 'customer')
  )

  const selectedOrder = orders.find(order => order.id === selectedId) ?? null

  const backButtonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    width: 'auto',
    minHeight: 0,
    margin: '20px 0',
    padding: '10px 0',
    fontSize: '1.2rem',
  } as const

  const homeButton = (
    <button type="button" className="button" onClick={onHome} style={backButtonStyle}>
      <span aria-hidden="true" style={{ fontSize: '1.1em' }}>←</span> Back to Home
    </button>
  )

  const profileButton = (
    <button type="button" className="button" onClick={onProfile} style={backButtonStyle}>
      {/* <span aria-hidden="true" style={{ fontSize: '1.1em' }}>←</span> Back to Profile */}
    </button>
  )

  if (!profile) {
    return (
      <main className="flow-page">
        <section className="flow-card">
          {homeButton}

          <p className="eyebrow">Your account</p>
          <h1>Order history</h1>
          <p>Continue as a guest or sign in to view saved orders and track their status.</p>
          <button className="button button-primary" onClick={onSignIn}>
            Sign in or continue as guest
          </button>

          {homeButton}
        </section>
      </main>
    )
  }

  if (selectedOrder) {
    return (
      <OrderInfoPage
        order={selectedOrder}
        onBack={() => setSelectedId(null)}
        profileAddress={profile.address}
      />
    )
  }

  return (
    <main className="flow-page">
      <section className="flow-card">
        {homeButton}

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

        {profileButton}
      </section>
    </main>
  )
}
