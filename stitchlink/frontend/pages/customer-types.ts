import type { OrderPhotos, Service } from '../types'

export type CustomerCartItem = {
  service: Service
  garment: string
  material: string
  answers: Record<string, string>
  photos?: OrderPhotos
  quantity?: number
}