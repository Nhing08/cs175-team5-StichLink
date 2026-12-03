import type { Order, Status } from './types'

// Chips shown on the dashboard: every workflow status, in order.
// 'pickup' and 'return' are grouped filters used by the dashboard summary cards only.
export const orderStatusFilters = [
  { key: 'all', label: 'All Orders' },
  { key: 'Order Received', label: 'Order Received' },
  { key: 'Pickup Scheduled', label: 'Pickup Scheduled' },
  { key: 'Picked Up', label: 'Picked Up' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Ready for Return', label: 'Ready for Return' },
  { key: 'Out for Delivery', label: 'Out for Delivery' },
  { key: 'completed', label: 'Completed' },
] as const

export type OrderStatusFilter =
  | (typeof orderStatusFilters)[number]['key']
  | 'pickup'
  | 'return'

export const pickupStatuses: Status[] = ['Pickup Scheduled', 'Picked Up']
export const returnStatuses: Status[] = ['Ready for Return', 'Out for Delivery']

export function getCreatedAtMillis(order: Order) {
  const { createdAt } = order
  if (typeof createdAt === 'string') return Date.parse(createdAt) || 0
  return createdAt?.toMillis() ?? 0
}

export function sortNewestFirst(orders: Order[]) {
  return [...orders].sort((a, b) => getCreatedAtMillis(b) - getCreatedAtMillis(a))
}

function matchesStatusFilter(order: Order, filter: OrderStatusFilter) {
  const isCompleted = order.status === 'Completed'
  if (filter === 'all') return true
  if (filter === 'completed') return isCompleted
  if (isCompleted) return false
  if (filter === 'pickup') return pickupStatuses.includes(order.status)
  if (filter === 'return') return returnStatuses.includes(order.status)
  return order.status === filter
}

export function selectOrders(orders: Order[], filter: OrderStatusFilter, query: string) {
  const term = query.trim().toLowerCase()
  const matches = orders.filter(
    order =>
      matchesStatusFilter(order, filter) &&
      (!term ||
        order.id.toLowerCase().includes(term) ||
        (order.customer ?? '').toLowerCase().includes(term))
  )
  return sortNewestFirst(matches)
}