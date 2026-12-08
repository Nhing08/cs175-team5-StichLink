'use client'

import { firebaseAuth } from '../database/firebase/client'

export async function notifyOrderByEmail(
  event: 'created' | 'status',
  orderId: string,
  ownerId?: string
) {
  const user = firebaseAuth?.currentUser
  if (!user) return

  const token = await user.getIdToken()
  const response = await fetch('/api/order-notifications', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ event, orderId, ownerId }),
  })

  // Email is optional until Gmail is configured. The in-app bell still records the update.
  if (response.status === 503) return
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(payload?.error || 'The order email could not be sent.')
  }
}
