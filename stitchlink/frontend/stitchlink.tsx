'use client'

import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { BrandHeader } from './components/brand-header'
import { BrandFooter } from './components/brand-footer'
import { Workspace } from './pages/workspace'
import { AuthPage } from './pages/auth'
import { CustomerExperience } from './pages/customer'
import { ProfilePage } from './pages/profile'
import {
  continueAsGuest, getFirebaseErrorMessage, getUserProfile,
  logOut, sendPasswordReset, signIn, signUp
} from '../backend/auth/firebase-auth'
import { firebaseAuth, firebaseConfigured } from '../database/firebase/client'
import type { UserProfile } from './types'
import type { CustomerCartItem } from './pages/customer-types'

type View =
  | 'dashboard'
  | 'orders'
  | 'create'
  | 'profile'
  | 'settings'
  | 'home'
  | 'cart'
  | 'track'
  | 'questions' 

export default function StitchLinkApp() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [view, setView] = useState<View>('dashboard')
  const [showAuth, setShowAuth] = useState(false)
  const [authReady, setAuthReady] = useState(!firebaseConfigured)
  const [sessionError, setSessionError] = useState('')
  const [cart, setCart] = useState<CustomerCartItem[]>([])

  const acceptUser = useCallback(async (user: User) => {
    const nextProfile = await getUserProfile(user)
    setProfile({ ...nextProfile, isGuest: user.isAnonymous })
  }, [])

  useEffect(() => {
    if (!firebaseConfigured || !firebaseAuth) return
    return onAuthStateChanged(firebaseAuth, async user => {
      try {
        if (user) await acceptUser(user)
        else setProfile(null)
      } catch (error) {
        setSessionError(getFirebaseErrorMessage(error, 'Could not load your account.'))
        setProfile(null)
      } finally {
        setAuthReady(true)
      }
    })
  }, [acceptUser])

  async function handleSignIn(email: string, password: string) {
    await signIn(email, password)
    setShowAuth(false)
    setSessionError('')
  }

  async function handleSignUp(name: string, email: string, password: string) {
    await signUp(name, email, password)
    setSessionError('')
  }

  async function handlePasswordReset(email: string) {
    await sendPasswordReset(email)
  }

  async function handleGuest() {
    await continueAsGuest()
    setShowAuth(false)
    setSessionError('')
  }

  async function handleLogout() {
    if (firebaseAuth?.currentUser) await logOut()
    setProfile(null)
    setView('dashboard')
    setShowAuth(false)
  }

  function handleNavigate(nextView: View) {
    setView(nextView)
    setShowAuth(false)
  }

  if (!authReady) {
    return (
      <main className="auth-page">
        <p role="status">Checking your account…</p>
      </main>
    )
  }

  const signedIn = Boolean(profile)
  const isStaff = profile?.role === 'staff'
  const canEditProfile = signedIn && !profile?.isGuest

  const customerExternalView =
    view === 'home' || view === 'cart' || view === 'track' || view === 'questions'
      ? view
      : view === 'orders'
        ? 'history'
        : undefined

  return (
    <>
      <BrandHeader signedIn={signedIn}
        role={profile?.role}
        isGuest={profile?.isGuest}
        cartCount={cart.length}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onSignIn={() => setShowAuth(true)}
        onCart={() => handleNavigate(isStaff ? 'create' : 'cart')}
        onNotifications={() => handleNavigate('profile')}
      />

      {isStaff ? (
        view === 'profile' && profile ? (
          <ProfilePage
            profile={profile}
            onProfileUpdated={setProfile}
            onViewOrders={() => setView('orders')}
          />
        ) : (
          <Workspace
            view={
              view === 'home' || view === 'cart' || view === 'track' || view === 'questions'
                ? 'dashboard'
                : view
            }
            profile={profile}
            onNavigate={setView}
            onLogout={handleLogout}
          />
        )
      ) : showAuth ? (
        <AuthPage
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
          onPasswordReset={handlePasswordReset}
          onGuest={handleGuest}
          error={sessionError}
        />
      ) : canEditProfile && profile && view === 'profile' ? (
        <ProfilePage
          profile={profile}
          onProfileUpdated={setProfile}
          onViewOrders={() => setView('orders')}
        />
      ) : (
        <CustomerExperience
          cart={cart}
          setCart={setCart}
          onSignIn={() => setShowAuth(true)}
          signedIn={signedIn}
          profile={profile}
          showHistory={view === 'orders'}
          externalView={customerExternalView}
        />
      )}

      <BrandFooter />
    </>
  )
}