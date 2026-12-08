import type { Order, Status } from './types'
import { getCreatedAtMillis } from './order-filters'

/* ---------- Display helpers (read-only, no database changes) ---------- */

// The email the customer typed at checkout, not the account profile email.
export function getCheckoutEmail(order: Order): string {
  return order.contact?.email?.trim() || order.email?.trim() || ''
}

export function getCustomerName(order: Order): string {
  const first = order.contact?.firstName?.trim() ?? ''
  const last = order.contact?.lastName?.trim() ?? ''
  const full = `${first} ${last}`.trim()
  return full || order.customer || 'Unknown customer'
}

export function getCheckoutPhone(order: Order): string {
  return order.contact?.phone?.trim() || order.phone?.trim() || ''
}

// Milliseconds the order was placed. 0 means unknown (e.g. server timestamp still pending).
export function getPlacedMillis(order: Order): number {
  const fromCreatedAt = getCreatedAtMillis(order)
  if (fromCreatedAt) return fromCreatedAt
  const value = order.orderDate
  if (!value) return 0
  // A bare YYYY-MM-DD must be read as a local date, otherwise it shifts a day in US time zones.
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00`) : Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

export function formatPlaced(order: Order): { date: string; time: string } {
  const ms = getPlacedMillis(order)
  if (!ms) return { date: 'Date unavailable', time: '' }
  const when = new Date(ms)
  const date = when.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  // An orderDate with no time part has no real clock time, so do not invent one.
  const hasClockTime = Boolean(getCreatedAtMillis(order)) || !/^\d{4}-\d{2}-\d{2}$/.test(order.orderDate ?? '')
  const time = hasClockTime ? when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : ''
  return { date, time }
}

export type PaymentLabel = 'Paid' | 'Unpaid' | 'Refunded'

// "Pay at pickup" and "Unpaid" both mean money has not been collected yet.
export function getPaymentLabel(order: Order): PaymentLabel {
  const raw = order.payment?.status ?? order.paymentStatus
  if (raw === 'Paid') return 'Paid'
  if (raw === 'Refunded') return 'Refunded'
  return 'Unpaid'
}

export const money = (n?: number) => `$${Number(n ?? 0).toFixed(2)}`

export function formatAddress(a?: { street: string; city: string; postcode: string }): string {
  if (!a) return ''
  return [a.street, [a.city, a.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ')
}

/* ---------- Filtering and sorting ---------- */

export type PaymentFilter = 'all' | 'paid' | 'unpaid'
export type SortOrder = 'newest' | 'oldest'

export type OrderFilters = {
  query: string
  status: Status | 'all'
  payment: PaymentFilter
  sort: SortOrder
}

export const defaultOrderFilters: OrderFilters = {
  query: '',
  status: 'all',
  payment: 'all',
  sort: 'newest',
}

export function areFiltersDefault(f: OrderFilters): boolean {
  return (
    f.query.trim() === '' &&
    f.status === defaultOrderFilters.status &&
    f.payment === defaultOrderFilters.payment &&
    f.sort === defaultOrderFilters.sort
  )
}

function searchText(order: Order): string {
  const parts: (string | undefined)[] = [
    order.id,
    order.customer, // "name for the order"
    getCustomerName(order),
    order.contact?.email,
    order.email,
    order.garment,
    order.service,
  ]
  for (const item of order.items ?? []) parts.push(item.garment, item.service)
  return parts.filter(Boolean).join(' ').toLowerCase()
}

export function applyOrderFilters(orders: Order[], filters: OrderFilters): Order[] {
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = orders.filter(order => {
    if (filters.status !== 'all' && order.status !== filters.status) return false
    if (filters.payment !== 'all') {
      const label = getPaymentLabel(order)
      if (filters.payment === 'paid' && label !== 'Paid') return false
      if (filters.payment === 'unpaid' && label !== 'Unpaid') return false
    }
    if (terms.length) {
      const text = searchText(order)
      if (!terms.every(term => text.includes(term))) return false
    }
    return true
  })

  const direction = filters.sort === 'newest' ? -1 : 1
  return matches.sort((a, b) => {
    const am = getPlacedMillis(a)
    const bm = getPlacedMillis(b)
    // Orders with no known date always sink to the bottom, whichever way we sort.
    if (!am && !bm) return a.id.localeCompare(b.id)
    if (!am) return 1
    if (!bm) return -1
    return am === bm ? a.id.localeCompare(b.id) : (am - bm) * direction
  })
}