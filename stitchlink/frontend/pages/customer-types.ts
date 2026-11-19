import type { Service } from '../types'

export type CustomerCartItem = {
  service: Service
  garment: string
  material: string
  answers: Record<string, string>
  photos?: {
    front?: File
    back?: File
    detail?: File
  }
  quantity?: number
}