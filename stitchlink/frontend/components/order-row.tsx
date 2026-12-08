'use client'

import type { Order } from '../types'
import { formatPlaced, getCheckoutEmail, getCustomerName, getPaymentLabel, money } from '../order-view'

type Props = {
  order: Order
  selected: boolean
  onSelect: (order: Order) => void
  photoCount?: number
}

export function OrderRow({ order, selected, onSelect, photoCount = 0 }: Props) {
  const placed = formatPlaced(order)
  const email = getCheckoutEmail(order)
  const payment = getPaymentLabel(order)

  return (
    <button
      type="button"
      className={`order-row${selected ? ' selected' : ''}`}
      aria-current={selected ? 'true' : undefined}
      onClick={() => onSelect(order)}
    >
      <span className="order-row-who">
        <strong>{getCustomerName(order)}</strong>
        <span className="order-row-email">{email || 'No email on order'}</span>
        <span className="order-row-id">
          {order.id}
          {photoCount > 0 && ` · ${photoCount} photo${photoCount === 1 ? '' : 's'}`}
        </span>
      </span>

      <span className="order-row-placed">
        <span>{placed.date}</span>
        {placed.time && <span>{placed.time}</span>}
      </span>

      <span className="order-row-total">
        <strong>{money(order.price)}</strong>
        <span className={`payment-pill payment-${payment.toLowerCase()}`}>{payment}</span>
      </span>

      <span className="order-row-status">
        <span className={`status-badge status-${order.status.toLowerCase().replaceAll(' ', '-')}`}>
          {order.status}
        </span>
      </span>
    </button>
  )
}