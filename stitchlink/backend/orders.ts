import { sampleOrders, sampleServices } from './data/sample'
import type { Order, Service, Status } from '../frontend/types'

export function getServices(): Service[] {
  return sampleServices
}

export function getOrders(): Order[] {
  return sampleOrders
}

export function createOrder(order: Order) {
  return order
}

export function useOrder(orderId: string) {
  return sampleOrders.find(order => order.id === orderId)
}

export function updateOrder(orderId: string, changes: Partial<Order>) {
  const order = useOrder(orderId)
  return order ? { ...order, ...changes } : undefined
}

export function getTracking(orderId: string) {
  return useOrder(orderId)?.tracking ?? []
}

export function updateOrderStatus(orderId: string, status: Status) {
  return updateOrder(orderId, { status })
}
