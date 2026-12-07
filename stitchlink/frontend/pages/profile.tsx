'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { changePassword, updateUserProfile } from '../../backend/auth/firebase-auth'
import { loadCustomerPreferences } from '../../database/repositories/customer-profile'
import type { UserProfile } from '../types'
import { ClothingPreferencesForm } from './profile-clothing'
import { NotificationPreferencesForm } from './profile-notifications'

export type ProfileFocus = { section: 'notifications'; id: number }

const focusTargets: Record<ProfileFocus['section'], string> = {
  notifications: 'notification-preferences',
}

type ProfilePageProps = {
  profile: UserProfile
  onProfileUpdated: (profile: UserProfile) => void
  onViewOrders: () => void
  focus?: ProfileFocus | null
  // Goes to the Home page (customer Home, or the dashboard for staff).
  onHome?: () => void
}

export function ProfilePage({ profile, onProfileUpdated, onViewOrders, focus, onHome }: ProfilePageProps) {
  const isCustomer = profile.role === 'customer' && !profile.isGuest
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const {
    data: preferences,
    error: preferencesError,
    isLoading: preferencesLoading,
    mutate: reloadPreferences,
  } = useSWR(
    isCustomer ? `customer-preferences-${profile.id}` : null,
    () => loadCustomerPreferences(profile.id)
  )

  useEffect(() => {
    if (!focus || !isCustomer || preferencesLoading) return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(focusTargets[focus.section])
      if (!target) return
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [focus, isCustomer, preferencesLoading])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setMessage('')
    setError('')
    try {
      const updated = await updateUserProfile({
        ...profile,
        name: String(form.get('name') ?? ''),
        phone: String(form.get('phone') ?? ''),
        address: {
          street: String(form.get('street') ?? ''),
          city: String(form.get('city') ?? ''),
          postcode: String(form.get('postcode') ?? ''),
        },
      })
      onProfileUpdated(updated)
      setMessage('Your profile has been updated.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save your profile.') }
    finally { setSaving(false) }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('newPassword') ?? '')
    if (password !== String(form.get('confirmPassword') ?? '')) { setError('The passwords do not match.'); return }
    setError('')
    setMessage('')
    try {
      const formElement = event.currentTarget
      await changePassword(password)
      formElement.reset()
      setMessage('Your password has been changed.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not change your password.') }
  }

  const homeButton = onHome ? (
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
        padding: '10px 0',
        fontSize: '1.2rem',
      }}
    >
      <span aria-hidden="true" style={{ fontSize: '1.1em' }}>←</span> Back to Home
    </button>
  ) : null

  return <main className="workspace-page"><section className="workspace-card profile-account">{homeButton}<h1>Profile</h1><p>Manage your contact information and order updates.</p>
    <form className="profile-form" onSubmit={saveProfile}><label>Name<input name="name" defaultValue={profile.name} autoComplete="name" required /></label><label>Email<input value={profile.email} readOnly disabled /></label><label>Phone<input name="phone" type="tel" defaultValue={profile.phone ?? ''} autoComplete="tel" /></label><label className="full-row">Street address<input name="street" defaultValue={profile.address?.street ?? ''} autoComplete="street-address" maxLength={120} /></label><label>City<input name="city" defaultValue={profile.address?.city ?? ''} autoComplete="address-level2" maxLength={80} /></label><label>Postcode<input name="postcode" defaultValue={profile.address?.postcode ?? ''} autoComplete="postal-code" maxLength={12} /></label><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button></form>
    {isCustomer && <>
      <section className="profile-section" aria-labelledby="clothing-title">
        <h2 id="clothing-title">Clothing preferences</h2>
        <p>Optional. Save your sizes and fit so future orders are quicker to fill in.</p>
        {preferencesLoading ? <p>Loading your saved preferences…</p>
          : preferencesError ? <p className="form-error" role="alert">Your saved preferences couldn&apos;t be loaded right now.</p>
          : preferences ? <ClothingPreferencesForm uid={profile.id} initial={preferences.clothing} onSaved={() => void reloadPreferences()} />
          : null}
      </section>
      <section className="profile-section" id="notification-preferences" aria-labelledby="notifications-title">
        <h2 id="notifications-title">Notification preferences</h2>
        <p>Choose which order updates we email you about.</p>
        {preferencesLoading ? <p>Loading your saved preferences…</p>
          : preferencesError ? <p className="form-error" role="alert">Your saved preferences couldn&apos;t be loaded right now.</p>
          : preferences ? <NotificationPreferencesForm uid={profile.id} initial={preferences.notifications} onSaved={() => void reloadPreferences()} />
          : null}
      </section>
    </>}
    <div className="profile-actions"><button className="button button-secondary" onClick={onViewOrders}>Order history</button><section><h2>Password</h2>{<form className="profile-form" onSubmit={savePassword}><label>New password<input name="newPassword" type="password" minLength={8} autoComplete="new-password" required /></label><label>Confirm new password<input name="confirmPassword" type="password" minLength={8} autoComplete="new-password" required /></label><button className="button button-secondary" type="submit">Change password</button></form>}</section></div>
    {(message || error) && <p className={error ? 'form-error' : 'success-message'} role={error ? 'alert' : 'status'}>{error || message}</p>}
    {homeButton}
  </section></main>
}