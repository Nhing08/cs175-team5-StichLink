export type Role = 'customer' | 'staff'

export const ORDER_STATUSES = [
  'Order Received',
  'Pickup Scheduled',
  'Picked Up',
  'In Progress',
  'Ready for Return',
  'Out for Delivery',
  'Completed',
  'Action Needed',
  'Cancelled',
] as const

export type Status = (typeof ORDER_STATUSES)[number]
export type PaymentStatus = 'Unpaid' | 'Paid' | 'Pay at pickup' | 'Refunded'

export type Service = {
  id?: string
  name: string
  price: string
  turnaround: string
  description?: string
  questions?: string[]
}

export type OrderItem = {
  id: string
  garment: string
  material?: string
  service: string
  answers: Record<string, string>
  price: number
  quantity?: number
  photoUrl?: string
  photos?: {
    frontPath?: string
    backPath?: string
    detailPath?: string
  }
}

export type CartItem = OrderItem & {
  pickupFee?: number
}

export type OrderContact = {
  firstName: string
  lastName: string
  email?: string
  phone?: string
}

export type PickupWindow = {
  date: string
  start: string
  end: string
}

export type PaymentMethod = 'card' | 'pay-at-pickup'

export type PaymentRecord = {
  status: PaymentStatus
  method: PaymentMethod
  reference?: string
}

export type TrackingRecord = {
  status: Status
  timestamp: string
  note?: string
  notifyCustomer?: boolean
}

export type Notification = {
  id: string
  title: string
  message: string
  read: boolean
  createdAt: string
}

export type Order = {
  id: string
  ownerId?: string
  customerId?: string
  customer: string
  email?: string
  phone?: string
  contact?: OrderContact
  garment: string
  service: string
  price: number
  pickup: string
  pickupWindow?: PickupWindow
  status: Status
  notes?: string
  items?: OrderItem[]
  tracking?: TrackingRecord[]
  paymentStatus?: PaymentStatus
  payment?: PaymentRecord
  orderDate?: string
  estimatedReturn?: string
}

export type Address = {
  street: string
  city: string
  postcode: string
}

export type UserProfile = {
  id: string
  name: string
  email: string
  phone?: string
  address?: Address
  role: Role
  isGuest?: boolean
}

export type Session = Pick<UserProfile, 'name' | 'email' | 'role'>