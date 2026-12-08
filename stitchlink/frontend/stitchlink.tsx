'use client'

import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { BrandHeader } from './components/brand-header'
import { BrandFooter } from './components/brand-footer'
import { Workspace } from './pages/workspace'
import { AuthPage } from './pages/auth'
import { CustomerExperience } from './pages/customer'
import { ProfilePage, type ProfileFocus } from './pages/profile'
import {
  type AccountResult,
  checkEmailVerification,
  continueAsGuest,
  getFirebaseErrorMessage,
  logOut,
  resendVerificationEmail,
  resolveAccount,
  sendPasswordReset,
  signIn,
  signUp
} from '../backend/auth/firebase-auth'
import { firebaseAuth, firebaseConfigured } from '../database/firebase/client'
import type { UserProfile } from './types'
import type { CustomerCartItem } from './pages/customer-types'

type View = 'dashboard' | 'orders' | 'completed' | 'create' | 'profile' | 'settings' | 'home' | 'cart' | 'track' | 'questions'

export default function StitchLinkApp() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null)
  const [view, setView] = useState<View>('dashboard')
  const [showAuth, setShowAuth] = useState(false)
  const [authReady, setAuthReady] = useState(!firebaseConfigured)
  const [sessionError, setSessionError] = useState('')
  const [cart, setCart] = useState<CustomerCartItem[]>([])
  const [navKey, setNavKey] = useState(0)
  const [profileFocus, setProfileFocus] = useState<ProfileFocus | null>(null)

  const applyAccount = useCallback((account: AccountResult) => {
    if (account.status === 'unverified') {
      setProfile(null)
      setPendingVerificationEmail(account.email)
      return
    }
    setPendingVerificationEmail(null)
    setProfile(account.profile)
  }, [])

  useEffect(() => {
    if (!firebaseConfigured || !firebaseAuth) return
    return onAuthStateChanged(firebaseAuth, async user => {
      try {
        if (user) {
          applyAccount(await resolveAccount(user))
        } else {
          setProfile(null)
          setPendingVerificationEmail(null)
        }
      } catch (error) {
        setSessionError(getFirebaseErrorMessage(error, 'Could not load your account.'))
        setProfile(null)
      } finally {
        setAuthReady(true)
      }
    })
  }, [applyAccount])

  async function handleSignIn(email: string, password: string) {
    applyAccount(await signIn(email, password))
    setShowAuth(false)
    setSessionError('')
  }

  async function handleSignUp(name: string, email: string, password: string) {
    const { email: createdEmail } = await signUp(name, email, password)
    setProfile(null)
    setPendingVerificationEmail(createdEmail)
    setSessionError('')
  }

  async function handleCheckVerification() {
    const account = await checkEmailVerification()
    if (account.status === 'unverified') {
      throw new Error('Your email is still not verified. Open the verification link in your inbox, then check again.')
    }
    applyAccount(account)
    setShowAuth(false)
    setSessionError('')
  }

  async function handleReturnToSignIn() {
    await logOut()
    setPendingVerificationEmail(null)
    setShowAuth(true)
  }

  async function handlePasswordReset(email: string) {
    await sendPasswordReset(email)
  }

  async function handleGuest() {
    applyAccount(await continueAsGuest())
    setShowAuth(false)
    setSessionError('')
  }

  async function handleLogout() {
    if (firebaseAuth?.currentUser) await logOut()
    setProfile(null)
    setPendingVerificationEmail(null)
    setView('dashboard')
    setShowAuth(false)
    setSessionError('')
  }

  function handleNavigate(nextView: View) {
    setView(nextView)
    setShowAuth(false)
    setProfileFocus(null)
    setNavKey(current => current + 1)
  }

  function handleNotifications() {
    setView('profile')
    setShowAuth(false)
    setProfileFocus({ section: 'notifications', id: Date.now() })
    setNavKey(current => current + 1)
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
  const registeredProfile = canEditProfile ? profile : null
  const showAuthPage = Boolean(pendingVerificationEmail) || showAuth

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
        userId={profile?.id}
        cartCount={cart.length}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onSignIn={() => setShowAuth(true)}
        onCart={() => handleNavigate(isStaff ? 'create' : 'cart')}
      />

      {isStaff ? (
        view === 'profile' && profile ? (
          <ProfilePage
            profile={profile}
            onProfileUpdated={setProfile}
            onViewOrders={() => setView('orders')}
            onHome={() => handleNavigate('dashboard')}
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
      ) : showAuthPage ? (
        <AuthPage
          pendingVerificationEmail={pendingVerificationEmail}
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
          onPasswordReset={handlePasswordReset}
          onGuest={handleGuest}
          onResendVerification={resendVerificationEmail}
          onCheckVerification={handleCheckVerification}
          onReturnToSignIn={handleReturnToSignIn}
          error={sessionError}
        />
      ) : canEditProfile && profile && view === 'profile' ? (
        <ProfilePage
          profile={profile}
          onProfileUpdated={setProfile}
          onViewOrders={() => setView('orders')}
          focus={profileFocus}
          onHome={() => handleNavigate('home')}
        />
      ) : (
        <CustomerExperience
          cart={cart}
          setCart={setCart}
          onSignIn={() => setShowAuth(true)}
          onViewOrders={() => setView('orders')}
          signedIn={signedIn}
          profile={registeredProfile}
          showHistory={view === 'orders'}
          externalView={customerExternalView}
          navKey={navKey}
          onProfile={() => handleNavigate('profile')}
        />
      )}

      <BrandFooter />
    </>
  )
}