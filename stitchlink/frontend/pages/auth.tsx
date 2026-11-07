'use client'

import { FormEvent, useState } from 'react'

export function AuthPage({ onSubmit }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [signup, setSignup] = useState(false)

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <img className="auth-logo" src="/stitchlink-logo.png" alt="StitchLink Alterations" />
        <p className="eyebrow">StitchLink workspace</p>
        <h1>{signup ? 'Create your account' : 'Sign in to your workspace'}</h1>
        <p className="auth-copy">Manage tailoring orders with clarity and care.</p>
        <form onSubmit={onSubmit}>
          {signup && <label>Name<input name="name" required /></label>}
          <label>Email<input name="email" type="email" required /></label>
          <label>Password<input name="password" type="password" minLength={8} required /></label>
          <button className="button button-primary" type="submit">{signup ? 'Create account' : 'Sign in'}</button>
        </form>
        <button className="text-button" type="button" onClick={() => setSignup(!signup)}>
          {signup ? 'Already have an account? Sign in' : 'New to StitchLink? Create an account'}
        </button>
      </section>
    </main>
  )
}
