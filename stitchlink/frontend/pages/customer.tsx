'use client'

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import useSWR from 'swr'
import { pricingDisclaimer, sampleServices } from '../../backend/data/sample'
import { listRecentOrders } from '../../database/repositories/orders'
import type { UserProfile } from '../types'
import { CartPage } from './cart'
import type { CustomerCartItem } from './customer-types'
import { CheckoutPage } from './checkout'
import { useTrackingLink } from '../checkout/tracking-link'
import { OrderHistoryPage } from './order-history'
import { QuestionScreen } from './question-screen'
import { TrackOrderPage } from './track-order'

type CustomerView = 'home' | 'questions' | 'cart' | 'checkout' | 'track' | 'history'
type CustomerExperienceProps = {
  onSignIn: () => void
  signedIn: boolean
  profile: UserProfile | null
  showHistory?: boolean
  externalView?: 'home' | 'cart' | 'track' | 'history' | 'questions'
  navKey?: number
  cart: CustomerCartItem[]
  setCart: Dispatch<SetStateAction<CustomerCartItem[]>>
  // Goes to the Profile page. Handled by the parent, same as the header's Profile button.
  onProfile?: () => void
}

export function CustomerExperience({
  onSignIn,
  signedIn,
  profile,
  showHistory = false,
  externalView,
  navKey = 0,
  cart,
  setCart,
  onProfile,
}: CustomerExperienceProps) {
  const [view, setView] = useState<CustomerView>(
    externalView ?? (showHistory ? 'history' : 'home')
  )
  const [selected, setSelected] = useState<CustomerCartItem | undefined>()
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [orderCode, setOrderCode] = useState('')
  const [trackFromLink, setTrackFromLink] = useState(false)

  // Checkout's tracking link (/?track=SL-...) opens the tracking page.
  useTrackingLink(code => {
    setOrderCode(code)
    setTrackFromLink(true)
    setView('track')
  })

  useEffect(() => {
    if (externalView) {
      setView(externalView)
      if (externalView === 'questions' && !selected) {
        setSelected({
          service: undefined as any,
          garment: '',
          material: '',
          answers: {},
        })
      }
    }
  }, [externalView, navKey])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [view])

  const {
    data: recentOrders = [],
    isLoading: ordersLoading,
    error: ordersError,
  } = useSWR(
    profile ? `recent-customer-orders-${profile.id}` : null,
    () => listRecentOrders(profile!.id, 5)
  )

  const startOrder = () => {
    setSelected({
      service: undefined as any,
      garment: '',
      material: '',
      answers: {},
    })
    setView('questions')
  }

  function saveItem(item: CustomerCartItem) {
    setCart(current =>
      editingIndex === null
        ? [...current, item]
        : current.map((existing, index) => (index === editingIndex ? item : existing))
    )
    setEditingIndex(null)
    setSelected(undefined)
    setView('cart')
  }

  if (view === 'questions' && selected) {
    return (
      <QuestionScreen
        service={selected.service}
        initialItem={editingIndex === null ? undefined : selected}
        onBack={() => {
          setSelected(undefined)
          setView('home')
        }}
        onAdd={saveItem}
      />
    )
  }

  if (view === 'cart') {
    return (
      <CartPage
        cart={cart}
        onBack={() => setView('home')}
        onCheckout={() => setView('checkout')}
        onRemove={index =>
          setCart(current => current.filter((_, itemIndex) => itemIndex !== index))
        }
        onEdit={index => {
          setEditingIndex(index)
          setSelected(cart[index])
          setView('questions')
        }}
      />
    )
  }

  if (view === 'checkout') {
    return (
      <CheckoutPage
        cart={cart}
        profile={profile}
        onBack={() => setView('cart')}
        onOrderSaved={() => setCart([])}
        onTrackOrder={code => {
          setOrderCode(code)
          setTrackFromLink(true)
          setView('track')
        }}
      />
    )
  }

  if (view === 'track') {
    return (
      <TrackOrderPage
        orderCode={orderCode}
        setOrderCode={setOrderCode}
        autoLookup={trackFromLink}
        viewerId={profile?.id}
        onHome={() => {
          setTrackFromLink(false)
          window.history.replaceState(null, '', window.location.pathname)
          setView('home')
        }}
      />
    )
  }

  if (view === 'history') {
    return (
      <OrderHistoryPage
        profile={profile}
        onSignIn={onSignIn}
        onHome={() => setView('home')}
        onProfile={onProfile ?? (() => setView('home'))}
      />
    )
  }

  return (
    <main className="customer-home">
      <section className="home-hero">
        <p className="eyebrow">Riverside alterations, made simple</p>
        <h1>
          <span className="hero-line">Bought something you love,</span>
          <span className="hero-line">but it doesn’t quite fit?</span>
        </h1>

        <p>Flat prices upfront, convenient pickup and return, and clear order tracking from start to finish.</p>
        <div className="home-actions">
          <button className="button button-primary" onClick={startOrder}>
            Start an order
          </button>
          <button
            className="button button-secondary"
            onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Browse fixes
          </button>
          <button className="button button-secondary" onClick={() => setView('track')}>
            Track an order
          </button>
        </div>
      </section>

      <section className="service-menu" id="services">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Choose a fix</p>
            <h2>Simple services, flat prices.</h2>
          </div>
          <button className="text-button" onClick={() => setView('cart')}>
            Cart ({cart.length})
          </button>
        </div>

        <div className="service-grid">
          {sampleServices.map(service => (
            <button
              className="service-card"
              key={service.id}
              onClick={() => {
                setSelected({
                  service,
                  garment: 'Pants',
                  material: '',
                  answers: {},
                })
                setView('questions')
              }}
            >
              <span>{service.name}</span>
              <strong>
                {service.id === 'button' || service.id === 'button-store'
                  ? `Starting at ${service.price} / button`
                  : service.price}
              </strong>
              <small>{service.turnaround}</small>
            </button>
          ))}
        </div>

        <p className="pricing-note">
          <strong>Starting prices; custom work welcome for assessment.</strong>
          {pricingDisclaimer}
        </p>
      </section>

      <section className="recent-orders">
        <div className="section-heading">
          <div>
            <p className="eyebrow">For your convenience</p>
            <h2>{profile ? 'Recent Orders' : 'Keep up with your order'}</h2>
          </div>
          {profile && (
            <button className="text-button" type="button" onClick={() => setView('history')}>
              View All
            </button>
          )}
        </div>
        {profile ? (
          ordersLoading ? (
            <p>Loading your orders…</p>
          ) : ordersError ? (
            <p className="form-error" role="alert">
              Your orders couldn&apos;t be loaded right now.
            </p>
          ) : recentOrders.length ? (
            recentOrders.map(order => (
              <article className="recent-order-card" key={order.id}>
                <div>
                  <strong>{order.id}</strong>
                  <span>{order.service}</span>
                </div>
                <span className="status-pill">{order.status}</span>
              </article>
            ))
          ) : (
            <p>
              No orders yet. Orders from this signed-in or guest session will appear here.
            </p>
          )
        ) : (
          <>
            <p>
              Continue as a guest or sign in to save an order and track its status.
            </p>
            <button className="button button-secondary" onClick={onSignIn}>
              Sign in or continue as guest
            </button>
          </>
        )}
      </section>

      <section className="home-note">
        <h2>Made for Riverside</h2>
        <p>Pickup and return delivery are currently available within Riverside only.</p>
        <p>Flat prices shown upfront, convenient pickup and return, and order tracking with status updates.</p>
      </section>
    </main>
  )
}