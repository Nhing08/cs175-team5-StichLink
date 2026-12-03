'use client'

import { useState } from 'react'
import Link from 'next/link'

type View = 'dashboard' | 'orders' | 'create' | 'profile' | 'settings' | 'home' | 'cart' | 'track' | 'questions'

type HeaderProps = {
  signedIn: boolean
  role?: 'customer' | 'staff'
  isGuest?: boolean
  cartCount: number
  onNavigate: (view: View) => void
  onLogout: () => void
  onSignIn: () => void
  onCart: () => void
  onNotifications: () => void
}

export function BrandHeader({
  signedIn,
  role,
  isGuest,
  cartCount,
  onNavigate,
  onLogout,
  onSignIn,
  onCart,
  onNotifications
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = (view: View) => {
    setMenuOpen(false)
    onNavigate(view)
  }
  const openCart = () => {
    setMenuOpen(false)
    onCart()
  }
  const openNotifications = () => {
    setMenuOpen(false)
    onNotifications()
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
          
          <button
            className="header-icon-button"
            onClick={() => navigate('questions')}
          >
            Start an order
          </button>


          <button className="header-icon-button header-cart-button"
            aria-label={role === 'staff'
              ? 'Create a new order'
              : `Open cart, ${cartCount} orders`
            }
            onClick={openCart}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6" />
              <circle cx="10" cy="20" r="1" />
              <circle cx="18" cy="20" r="1" />
            </svg>
            <span>Cart</span>
            {role !== 'staff' && <span className="cart-count">{cartCount}</span>}
          </button>
          {signedIn && !isGuest ? <>
            <button className="header-icon-button"
              aria-label="Notifications"
              onClick={openNotifications}
            >
              Updates
            </button>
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
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span /><span /><span />
          </button>
        </div>
      </header>
      {menuOpen && <nav className="workspace-menu" id="workspace-menu" aria-label="Main navigation">
        {role === 'staff' ? <>
          <button onClick={() => navigate('dashboard')}>Dashboard</button>
          <button onClick={() => navigate('orders')}>Orders</button>
          <button onClick={() => navigate('create')}>Add New Order</button>
          <button onClick={() => navigate('profile')}>Shop Profile</button>
          <button onClick={() => navigate('settings')}>Settings</button>
          <button onClick={logout}>Logout</button>
        </> : <>
          <button onClick={() => navigate('home')}>Home</button>
          <button onClick={openCart}>Cart ({cartCount})</button>
          <button onClick={() => navigate('track')}>Track an Order</button>
          {signedIn && <>
            <button onClick={() => navigate('orders')}>Order History</button>
            {!isGuest && <>
              <button onClick={() => navigate('profile')}>Profile</button>
              <button onClick={openNotifications}>Notifications</button>
              <button onClick={logout}>Sign out</button>
            </>}
          </>}
        </>}
      </nav>}
    </>
  )
}