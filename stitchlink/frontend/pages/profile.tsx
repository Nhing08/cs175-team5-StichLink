'use client'

import { useState, type FormEvent } from 'react'
import {
  changePassword,
  updateUserProfile,
} from '../../backend/auth/firebase-auth'
import type { UserProfile } from '../types'

type ProfilePageProps = {
  profile: UserProfile
  onProfileUpdated: (profile: UserProfile) => void
  onViewOrders: () => void
}

export function ProfilePage({
  profile,
  onProfileUpdated,
  onViewOrders,
}: ProfilePageProps) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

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
      })
      onProfileUpdated(updated)
      setMessage('Your profile has been updated.')
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not save your profile.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const password = String(form.get('newPassword') ?? '')

    if (password !== String(form.get('confirmPassword') ?? '')) {
      setError('The passwords do not match.')
      return
    }

    setError('')
    setMessage('')

    try {
      await changePassword(password)
      formElement.reset()
      setMessage('Your password has been changed.')
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Could not change your password.'
      )
    }
  }

  return (
    <main className="workspace-page">
      <section className="workspace-card profile-account">
        <p className="eyebrow">Your account</p>
        <h1>Profile</h1>
        <p>Manage your contact information and order updates.</p>

        {/* Contact Details Form */}
        <form className="profile-form" onSubmit={saveProfile}>
          <label>
            Name
            <input
              name="name"
              defaultValue={profile.name}
              autoComplete="name"
              required
            />
          </label>

          <label>
            Email
            <input value={profile.email} readOnly disabled />
          </label>

          <label>
            Phone
            <input
              name="phone"
              type="tel"
              defaultValue={profile.phone ?? ''}
              autoComplete="tel"
            />
          </label>

          <button
            className="button button-primary"
            type="submit"
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>

        {/* Order History & Password Reset */}
        <div className="profile-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={onViewOrders}
          >
            Order history
          </button>

          <section>
            <h2>Password</h2>
            <form className="profile-form" onSubmit={savePassword}>
              <label>
                New password
                <input
                  name="newPassword"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </label>

              <label>
                Confirm new password
                <input
                  name="confirmPassword"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </label>

              <button className="button button-secondary" type="submit">
                Change password
              </button>
            </form>
          </section>
        </div>

        {(message || error) && (
          <p
            className={error ? 'form-error' : 'success-message'}
            role={error ? 'alert' : 'status'}
          >
            {error || message}
          </p>
        )}
      </section>
    </main>
  )
}