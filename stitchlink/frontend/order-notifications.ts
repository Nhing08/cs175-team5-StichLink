'use client'

import { firebaseAuth } from '../database/firebase/client'

export async function notifyOrderByEmail(
  event: 'created' | 'status',
  orderId: string,
  ownerId?: string
) {
  return
}