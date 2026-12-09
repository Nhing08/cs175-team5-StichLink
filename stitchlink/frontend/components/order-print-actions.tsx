'use client'

import type { Order } from '../types'
import { printBagSlip, printTickets } from '../print-order'

export function OrderPrintActions({ order }: { order: Order }) {
  return (
    <div className="print-actions">
      <button type="button" className="order-action-button" onClick={() => printBagSlip(order)}>
        Print Bag Slip
      </button>
      <button type="button" className="order-action-button" onClick={() => printTickets(order)}>
        Print Tickets
      </button>
    </div>
  )
}