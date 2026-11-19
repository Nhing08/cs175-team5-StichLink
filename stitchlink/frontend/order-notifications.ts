'use client'

import { firebaseAuth } from '../database/firebase/client'

export async function notifyOrderByEmail(
  event: 'created' | 'status',
  orderId: string,
  ownerId?: string
) {
  const user = firebaseAuth?.currentUser
  if (!user) throw new Error('Sign in to send an order update email.')

  const idToken = await user.getIdToken()
  const response = await fetch('/api/order-notifications', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ event, orderId, ...(ownerId ? { ownerId } : {}) }),
  })

  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as
      | { error?: string }
      | null
    throw new Error(result?.error ?? 'The order email could not be sent.')
  }
}