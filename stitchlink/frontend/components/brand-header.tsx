'use client'

import { useState } from 'react'
import { OrderNoticesBell } from './order-notices'
import Link from 'next/link'

type View = 'dashboard' | 'orders' | 'completed' | 'create' | 'profile' | 'settings' | 'home' | 'cart' | 'track' | 'questions'


type HeaderProps = {
  signedIn: boolean
  role?: 'customer' | 'staff'
  isGuest?: boolean
  userId?: string
  cartCount: number
  onNavigate: (view: View) => void
  onLogout: () => void
  onSignIn: () => void
  onCart: () => void
}

export function BrandHeader({
  signedIn,
  role,
  isGuest,
  userId,
  cartCount,
  onNavigate,
  onLogout,
  onSignIn,
  onCart,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [noticesOpen, setNoticesOpen] = useState(false)
  const navigate = (view: View) => {
    setMenuOpen(false)
    setNoticesOpen(false)
    onNavigate(view)
  }
  const openCart = () => {
    setMenuOpen(false)
    setNoticesOpen(false)
    onCart()
  }
  const openNotifications = () => {
    setMenuOpen(false)
    setNoticesOpen(true)
  }
  const logout = () => {
    setMenuOpen(false)
    onLogout()
  }

  return (
    <>
      <header className="site-header">
        <button className="brand"
          onClick={() => role === 'staff'
            ? navigate('dashboard')
            : navigate('home')}
          aria-label="StitchLink Alterations home"
        >
          <img src="../stitchlink.png" alt="" />
          <span aria-hidden="true">StitchLink</span>
        </button>

        <div className="header-actions">
          {role !== 'staff' && signedIn && userId && (
            <OrderNoticesBell
              userId={userId}
              open={noticesOpen}
              onOpenChange={open => {
                setNoticesOpen(open)
                if (open) setMenuOpen(false)
              }}
            />
          )}

          <button
            className="header-icon-button"
            onClick={() => navigate('questions')}
          >
            Start an order
          </button>

          {role !== 'staff' && <button className="header-icon-button header-cart-button"
            aria-label={`Open cart, ${cartCount} orders`}
            onClick={openCart}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6" />
              <circle cx="10" cy="20" r="1" />
              <circle cx="18" cy="20" r="1" />
            </svg>
            <span>Cart</span>
            <span className="cart-count">{cartCount}</span>
          </button>}
          {signedIn && !isGuest ? <>
            <button className="profile-button"
              aria-label="Open profile"
              onClick={() => navigate('profile')}
            >
              <span className="profile-icon" />
              <span>{role === 'staff' ? 'Shop' : 'Profile'}</span>
            </button>
          </> : <button className="header-icon-button" onClick={onSignIn}>Sign in</button>}
          <button className="menu-button"
            aria-expanded={menuOpen}
            aria-controls="workspace-menu"
            aria-label={menuOpen
              ? 'Close menu'
              : 'Open menu'
            }
            onClick={() => {
              setMenuOpen(!menuOpen)
              setNoticesOpen(false)
            }}
          >
            <span /><span /><span />
          </button>
        </div>
      </header>
      {menuOpen && <nav className="workspace-menu" id="workspace-menu" aria-label="Main navigation">
        {role === 'staff' ? <>
          <button onClick={() => navigate('dashboard')}>Dashboard</button>
          <button onClick={() => navigate('orders')}>Orders</button>
          <button onClick={() => navigate('completed')}>Completed Orders</button>
          <button onClick={() => navigate('profile')}>Shop Profile</button>
          <button onClick={() => navigate('settings')}>Settings</button>
          <button onClick={logout}>Logout</button>
        </> : <>
          <button onClick={() => navigate('home')}>Home</button>
          <button onClick={() => navigate('track')}>Track an Order</button>
          {signedIn && <>
            <button onClick={() => navigate('orders')}>Order History</button>
            <button onClick={openNotifications}>Notifications</button>
            {!isGuest && <>
              <button onClick={() => navigate('profile')}>Profile</button>
              <button onClick={logout}>Sign out</button>
            </>}
          </>}
        </>}
      </nav>}
    </>
  )
}