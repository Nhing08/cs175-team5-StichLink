import type { Order, Service } from '../../frontend/types'

export const sampleServices: Service[] = [
  { id: 'zipper', name: 'Fix zipper', price: '$18', turnaround: '2–3 days', questions: ['What is wrong with the zipper?'] },
  { id: 'button', name: 'Replace button', price: '$8', turnaround: '1–2 days', questions: ['How many buttons need replacing?'] },
  { id: 'hole', name: 'Fix a hole', price: '$15', turnaround: '2–3 days', questions: ['Where is the hole located?'] },
  { id: 'pants-hem', name: 'Hem pants', price: '$20', turnaround: '1–2 days', questions: ['How many inches should be removed?'] },
  { id: 'top-hem', name: 'Hem top', price: '$18', turnaround: '1–2 days', questions: ['What length should the top be?'] },
]

export const sampleOrders: Order[] = [
  { id: 'SL-4K7Q2', customer: 'Jordan Lee', email: 'jordan@example.com', phone: '(555) 210-7788', garment: 'Pants', service: 'Hem pants', price: 20, pickup: 'Nov 7', status: 'In Progress', paymentStatus: 'Pay at pickup' },
  { id: 'SL-9M2PX', customer: 'Morgan Chen', email: 'morgan@example.com', garment: 'Dress', service: 'Fix zipper', price: 18, pickup: 'Nov 7', status: 'Ready for Return', paymentStatus: 'Paid' },
  { id: 'SL-1R8TZ', customer: 'Taylor Smith', email: 'taylor@example.com', garment: 'Jacket', service: 'Fix a hole', price: 15, pickup: 'Nov 8', status: 'Completed', paymentStatus: 'Paid' },
  { id: 'SL-7H3KD', customer: 'Avery Brown', phone: '(555) 431-9920', garment: 'Blouse', service: 'Replace button', price: 8, pickup: 'Nov 8', status: 'Pickup Scheduled', paymentStatus: 'Unpaid' },
  { id: 'SL-2P8LM', customer: 'Casey Rivera', email: 'casey@example.com', garment: 'T-shirt', service: 'Hem top', price: 18, pickup: 'Nov 9', status: 'Order Received', paymentStatus: 'Pay at pickup' },
  { id: 'SL-6N4QW', customer: 'Riley Davis', email: 'riley@example.com', garment: 'Sweater', service: 'Fix a hole', price: 15, pickup: 'Nov 9', status: 'Action Needed', paymentStatus: 'Unpaid' },
  { id: 'SL-8C1VX', customer: 'Jamie Wilson', phone: '(555) 777-1212', garment: 'Pants', service: 'Hem pants', price: 20, pickup: 'Nov 10', status: 'Picked Up', paymentStatus: 'Paid' },
  { id: 'SL-3B5RT', customer: 'Sam Patel', email: 'sam@example.com', garment: 'Jacket', service: 'Replace button', price: 8, pickup: 'Nov 10', status: 'Cancelled', paymentStatus: 'Refunded' },
  { id: 'SL-5F9YK', customer: 'Drew Martin', email: 'drew@example.com', garment: 'Dress', service: 'Fix zipper', price: 18, pickup: 'Nov 11', status: 'Out for Delivery', paymentStatus: 'Paid' },
  { id: 'SL-0G2SA', customer: 'Quinn Lee', phone: '(555) 222-5454', garment: 'Blouse', service: 'Hem top', price: 18, pickup: 'Nov 11', status: 'Ready for Return', paymentStatus: 'Paid' },
]
