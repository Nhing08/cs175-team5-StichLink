'use client'

import { useState } from 'react'
import type { Order } from '../types'
import { getCustomerName } from '../order-view'
import { ConfirmDialog } from './confirm-dialog'

type Props = {
  order: Order
  // Same delete handler workspace.tsx already uses (removeOrder(ownerId, orderId)).
  onDelete: (orderId: string) => Promise<void> | void
}

export function OrderDangerZone({ order, onDelete }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await onDelete(order.id) // only ever the order this panel is showing
      setOpen(false)
    } catch {
      setError('Could not delete this order. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="danger-zone" aria-labelledby="danger-zone-title">
      <h3 id="danger-zone-title">Danger zone</h3>
      <p>Deleting an order removes it and its customer tracking page. This cannot be undone.</p>
      <button type="button" className="danger-button" onClick={() => setOpen(true)}>
        Delete order
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <ConfirmDialog
        open={open}
        title="Delete this order?"
        confirmLabel="Delete order"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      >
        <p>
          You are about to permanently delete <strong>{order.id}</strong> for{' '}
          <strong>{getCustomerName(order)}</strong>. This cannot be undone.
        </p>
      </ConfirmDialog>
    </section>
  )
}