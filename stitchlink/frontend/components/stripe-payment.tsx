'use client'

import { useCallback } from 'react'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { STRIPE_PUBLISHABLE_KEY } from '../checkout/payment'

// Only load Stripe when a publishable key is set; never call loadStripe('').
const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null

export function StripePayment({ clientSecret, onComplete }: { clientSecret: string; onComplete: () => void }) {
  const options = useCallback(() => Promise.resolve(clientSecret), [clientSecret])
  if (!stripePromise) {
    return (
      <p className="form-error" role="alert">
        Card payments are not configured. Please go back and choose pay at pickup.
      </p>
    )
  }
  return (
    <div className="stripe-checkout">
      <EmbeddedCheckoutProvider
        stripe={stripePromise}
        options={{ fetchClientSecret: options, onComplete }}
      >
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  )
}
