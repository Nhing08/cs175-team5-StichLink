'use client'

import { useState, type FormEvent } from 'react'
import { getFirebaseErrorMessage } from '../../backend/auth/firebase-auth'

type AuthMode = 'signin' | 'signup' | 'reset'

type AuthPageProps = {
  pendingVerificationEmail?: string | null
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (name: string, email: string, password: string) => Promise<void>
  onPasswordReset: (email: string) => Promise<void>
  onGuest: () => Promise<void>
  onResendVerification: () => Promise<void>
  onCheckVerification: () => Promise<void>
  onReturnToSignIn: () => Promise<void>
  error?: string
}

export function AuthPage({
  pendingVerificationEmail,
  onSignIn,
  onSignUp,
  onPasswordReset,
  onGuest,
  onResendVerification,
  onCheckVerification,
  onReturnToSignIn,
  error,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('signin')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setFormError('')
    setMessage('')
  }

  async function runAction(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    setFormError('')
    setMessage('')
    try {
      await action()
    } catch (reason) {
      setFormError(getFirebaseErrorMessage(reason, fallback))
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '')
    const email = String(form.get('email') ?? '')
    const password = String(form.get('password') ?? '')

    if (mode === 'signup') {
      await runAction(
        () => onSignUp(name, email, password),
        'We could not create your account. Please try again.'
      )
      return
    }

    if (mode === 'reset') {
      await runAction(async () => {
        await onPasswordReset(email)
        setMessage('If an account uses that address, Firebase will email a password reset link.')
      }, 'We could not send the reset link. Please try again.')
      return
    }

    await runAction(
      () => onSignIn(email, password),
      'We could not sign you in. Please try again.'
    )
  }

  async function resendVerification() {
    await runAction(async () => {
      await onResendVerification()
      setMessage(`We sent a new verification link to ${pendingVerificationEmail}. It can take a few minutes to arrive.`)
    }, 'We could not resend the verification email. Please try again.')
  }

  async function returnToSignIn() {
    switchMode('signin')
    await runAction(onReturnToSignIn, 'We could not sign you out. Please try again.')
  }

  if (pendingVerificationEmail) {
    return (
      <main className="auth-page">
        <section className="auth-panel" aria-labelledby="verify-title">
          <img className="auth-logo" src="/stitchlink.png" alt="StitchLink Alterations" />
          <p className="eyebrow">One more step</p>
          <h1 id="verify-title">Verify your email</h1>
          <p className="auth-copy">
            Your email address has not been verified yet. We sent a verification link to{' '}
            <strong>{pendingVerificationEmail}</strong>. Open the link, then come back here to continue.
          </p>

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

          <button
            className="button button-primary"
            type="button"
            disabled={busy}
            onClick={() => runAction(
              onCheckVerification,
              'We could not check your verification status. Please try again.'
            )}
          >
            {busy ? 'Please wait…' : 'I have verified my email'}
          </button>
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={resendVerification}
          >
            Resend verification email
          </button>

          <p className="auth-benefits">
            Check your spam folder if the email does not arrive within a few minutes.
          </p>

          <div className="auth-links">
            <button className="text-button" type="button" disabled={busy} onClick={returnToSignIn}>
              Back to sign in
            </button>
          </div>
        </section>
      </main>
    )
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
                aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
              />
            </label>
          )}

          {mode === 'signup' && (
            <p className="auth-benefits" id="password-hint">
              At least 8 characters, including a letter and a number.
            </p>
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
            onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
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
              onClick={() => runAction(onGuest, 'Guest sign-in is unavailable right now.')}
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
