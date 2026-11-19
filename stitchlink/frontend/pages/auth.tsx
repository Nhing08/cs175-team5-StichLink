'use client'

import { useState, type FormEvent } from 'react'
import { getFirebaseErrorMessage } from '../../backend/auth/firebase-auth'

type AuthPageProps = {
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (name: string, email: string, password: string) => Promise<void>
  onPasswordReset: (email: string) => Promise<void>
  onGuest: () => Promise<void>
  error?: string
}

export function AuthPage({
  onSignIn,
  onSignUp,
  onPasswordReset,
  onGuest,
  error,
}: AuthPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  function switchMode(nextMode: 'signin' | 'signup' | 'reset') {
    setMode(nextMode)
    setFormError('')
    setMessage('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    setBusy(true)
    setFormError('')
    setMessage('')
    try {
      const email = String(form.get('email') ?? '')

      if (mode === 'signup') {
        await onSignUp(
          String(form.get('name') ?? ''),
          email,
          String(form.get('password') ?? '')
        )
        setMessage(
          'Account created. Check your inbox and spam folder for a Firebase verification link.'
        )
        setMode('signin')
      } else if (mode === 'reset') {
        await onPasswordReset(email)
        setMessage(
          'If an account uses that address, Firebase will email a password reset link.'
        )
      } else {
        await onSignIn(email, String(form.get('password') ?? ''))
      }
    } catch (reason) {
      setFormError(
        getFirebaseErrorMessage(
          reason,
          'We could not complete that request. Please try again.'
        )
      )
    } finally {
      setBusy(false)
    }
  }

  async function guest() {
    setBusy(true)
    setFormError('')
    try { await onGuest() }
    catch (reason) {
      setFormError(
        getFirebaseErrorMessage(reason, 'Guest sign-in is unavailable.'))
    }
    finally { setBusy(false) }
  }

  const title =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'reset'
        ? 'Reset your password'
        : 'Welcome back'

  const subtitle =
    mode === 'signup'
      ? 'Save your details and keep your order history close.'
      : mode === 'reset'
        ? 'Enter your account email and we will send a password reset link.'
        : 'Sign in to follow your alterations from pickup to return.'

  const submitLabel = busy
    ? 'Please wait…'
    : mode === 'signup'
      ? 'Create account'
      : mode === 'reset'
        ? 'Send reset link'
        : 'Sign in'

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="auth-title">
        <img className="auth-logo" src="/stitchlink.png" alt="StitchLink Alterations" />
        <p className="eyebrow">Riverside alterations, made simple</p>
        <h1 id="auth-title">{title}</h1>
        <p className="auth-copy">{subtitle}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <label>
              Name
              <input name="name" autoComplete="name" required />
            </label>
          )}

          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>

          {mode !== 'reset' && (
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={8}
                required
              />
            </label>
          )}

          {(formError || error) && (
            <p className="form-error" role="alert">
              {formError || error}
            </p>
          )}

          {message && (
            <p className="success-message" role="status">
              {message}
            </p>
          )}

          {mode === 'signup' && (
            <p className="auth-benefits">
              Create an account to view previous orders and save your contact information.
            </p>
          )}

          <button className="button button-primary" type="submit" disabled={busy}>
            {submitLabel}
          </button>
        </form>

        <div className="auth-links">
          {mode === 'signin' && (
            <button
              className="text-button"
              type="button"
              onClick={() => switchMode('reset')}
            >
              Forgot password?
            </button>
          )}

          <button
            className="text-button"
            type="button"
            onClick={() => switchMode(mode == 'signup' ? 'signin' : 'signup')}
          >
            {mode === 'signup'
              ? 'Already have an account? Sign in'
              : mode === 'reset'
                ? 'Back to sign in'
                : 'New to StitchLink? Create an account'}
          </button>

          {mode === 'signin' && (
            <button
              className="text-button guest-link"
              type="button"
              onClick={guest}
              disabled={busy}
            >
              Continue as a guest
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
