import { sampleServices } from '../data/sample'

export const PICKUP_FEE_CENTS = 1000

export const ALLOWED_GARMENTS = new Set([
  'Blouse',
  'T-shirt',
  'Jacket',
  'Dress',
  'Pants',
  'Sweater',
  'Skirt',
  'Coat',
  'Suit',
  'Gown',
  'Other',
])

export type CheckoutItemInput = {
  serviceId: string
  garment: string
  material: string
  answers: Record<string, string>
  quantity?: number
}

export type CheckoutContact = {
  firstName: string
  lastName: string
  email: string
  phone: string
  pickupDate: string
}

export async function preparePayAtPickupOrder(
  items: CheckoutItemInput[],
  contact: CheckoutContact
) {
  if (
    !contact ||
    typeof contact.firstName !== 'string' ||
    typeof contact.lastName !== 'string' ||
    typeof contact.email !== 'string' ||
    typeof contact.phone !== 'string' ||
    typeof contact.pickupDate !== 'string' ||
    !contact.firstName.trim() ||
    contact.firstName.length > 80 ||
    !contact.lastName.trim() ||
    contact.lastName.length > 80 ||
    contact.email.length > 254 ||
    !/^\S+@\S+\.\S+$/.test(contact.email) ||
    contact.phone.length > 40 ||
    contact.phone.replace(/\D/g, '').length < 7
  ) {
    throw new Error('Enter a valid name, email address, and phone number.')
  }

  const pickupTime = Date.parse(`${contact.pickupDate}T00:00:00`)
  if (
    !Number.isFinite(pickupTime) ||
    pickupTime < new Date(new Date().toDateString()).getTime()
  ) {
    throw new Error('Choose a valid pickup date that is today or later.')
  }

  if (!Array.isArray(items) || items.length < 1 || items.length > 10) {
    throw new Error('Choose between 1 and 10 garments per order.')
  }

  const validatedItems = items.map(item => {
    const service = sampleServices.find(candidate => candidate.id === item.serviceId)
    if (
      !service ||
      !ALLOWED_GARMENTS.has(item.garment) ||
      typeof item.material !== 'string' ||
      item.material.length > 100 ||
      !item.answers ||
      typeof item.answers !== 'object' ||
      Object.keys(item.answers).length > 10
    ) {
      throw new Error('One of the garment details is invalid. Please review your cart.')
    }

    const answers = Object.fromEntries(
      Object.entries(item.answers).map(([key, value]) => {
        if (key.length > 80 || typeof value !== 'string' || value.length > 500) {
          throw new Error('One of the answers is too long.')
        }
        return [key, value.trim()]
      })
    )
    const isButtonService = service.id === 'button-byo' || service.id === 'button-shop'
    const quantity = isButtonService ? item.quantity ?? 1 : 1
    if (
      isButtonService &&
      ((quantity !== 1 && quantity !== 2) ||
        answers['Number of buttons to replace'] !== `${quantity} ${quantity === 1 ? 'button' : 'buttons'}`)
    ) {
      throw new Error('Choose one or two buttons to replace.')
    }

    const unitAmount = Number(service.price.replace(/[^0-9.]/g, '')) * 100
    if (!Number.isInteger(unitAmount) || unitAmount <= 0) {
      throw new Error('This service does not have a valid price.')
    }

    return {
      serviceId: service.id ?? '',
      service: service.name,
      garment: item.garment,
      material: item.material.trim(),
      answers,
      quantity,
      price: unitAmount * quantity / 100,
    }
  })

  const pickupFee = validatedItems.length === 1 ? PICKUP_FEE_CENTS : 0
  const totalCents = validatedItems.reduce(
    (total, item) => total + item.price * 100,
    pickupFee
  )
  return { items: validatedItems, totalCents }
}