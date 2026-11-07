import { ORDER_STATUSES, type Status } from '../frontend/types'

export { ORDER_STATUSES }
export const STATUS_LABELS: Record<Status, string> = {
  'Order Received': 'Order Received',
  'Pickup Scheduled': 'Pickup Scheduled',
  'Picked Up': 'Picked Up',
  'In Progress': 'In Progress',
  'Ready for Return': 'Ready for Return',
  'Out for Delivery': 'Out for Delivery',
  Completed: 'Completed',
  'Action Needed': 'Action Needed',
  Cancelled: 'Cancelled',
}

export const STATUS_STEPS: Status[] = [
  'Order Received',
  'Pickup Scheduled',
  'Picked Up',
  'In Progress',
  'Ready for Return',
  'Out for Delivery',
  'Completed',
]

export function statusIndex(status: Status) {
  return STATUS_STEPS.indexOf(status)
}

export function canReverseStatus(status: Status) {
  return status !== 'Order Received'
}