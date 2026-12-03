export const STATUS_STEPS = [
  'Order Received',
  'Pickup Scheduled',
  'Picked up',
  'In progress',
  'Ready for Return',
  'Out for delivery',
  'Completed',
] as const

export type OrderStatus = (typeof STATUS_STEPS)[number]