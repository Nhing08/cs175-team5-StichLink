import type { Address } from '../types'

export type CheckoutFormValues = {
  firstName: string
  lastName: string
  email: string
  phone: string
  pickupDate: string
  pickupAddress: Address
  sameReturnAddress: boolean
  returnAddress: Address
}

export type CheckoutErrors = Partial<{
  firstName: string
  lastName: string
  contact: string
  email: string
  phone: string
  pickupDate: string
  pickupStreet: string
  pickupCity: string
  pickupPostcode: string
  returnStreet: string
  returnCity: string
  returnPostcode: string
}>

export const CONTACT_REQUIRED_MESSAGE = 'Please provide a valid email address or phone number.'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const POSTCODE_PATTERN = /^\d{5}(-\d{4})?$/

export function isValidEmail(value: string) {
  return value.length <= 254 && EMAIL_PATTERN.test(value.trim())
}

// Accepts common US formats ((951) 555-0123, 951-555-0123, +1 951 555 0123) and international
// numbers that start with "+". Letters and other characters are rejected.
export function isValidPhone(value: string) {
  const text = value.trim()
  if (!/^\+?[\d\s().-]+$/.test(text)) return false
  const digits = text.replace(/\D/g, '')
  if (text.startsWith('+') && !digits.startsWith('1')) {
    return digits.length >= 8 && digits.length <= 15
  }
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(national)
}

function validateAddress(address: Address, prefix: 'pickup' | 'return', errors: CheckoutErrors) {
  const street = address.street.trim()
  const city = address.city.trim()
  const postcode = address.postcode.trim()
  const key = (field: 'Street' | 'City' | 'Postcode') => `${prefix}${field}` as keyof CheckoutErrors
  const label = prefix === 'pickup' ? 'pickup' : 'return'

  if (!street) errors[key('Street')] = `Enter the ${label} street address.`
  else if (street.length < 5 || !/\d/.test(street) || !/[A-Za-z]/.test(street)) {
    errors[key('Street')] = 'Include the house number and street name, like 123 Main St.'
  } else if (street.length > 120) errors[key('Street')] = 'Street address is too long.'

  if (!city) errors[key('City')] = 'Enter the city.'
  else if (city.length < 2 || !/[A-Za-z]/.test(city) || city.length > 80) errors[key('City')] = 'Enter a valid city.'

  if (!postcode) errors[key('Postcode')] = 'Enter the ZIP code.'
  else if (!POSTCODE_PATTERN.test(postcode)) errors[key('Postcode')] = 'Enter a 5-digit ZIP code.'
}

export function validateCheckoutForm(values: CheckoutFormValues, today: string): CheckoutErrors {
  const errors: CheckoutErrors = {}
  const email = values.email.trim()
  const phone = values.phone.trim()

  if (!values.firstName.trim()) errors.firstName = 'Enter your first name.'
  if (!values.lastName.trim()) errors.lastName = 'Enter your last name.'

  // At least one valid contact method; anything that is entered must be valid.
  if (!email && !phone) {
    errors.contact = CONTACT_REQUIRED_MESSAGE
  } else {
    if (email && !isValidEmail(email)) errors.email = 'Enter a valid email address, like name@example.com.'
    if (phone && !isValidPhone(phone)) errors.phone = 'Enter a valid phone number, like (951) 555-0123.'
  }

  if (!values.pickupDate) errors.pickupDate = 'Choose a pickup date.'
  else if (values.pickupDate < today) errors.pickupDate = 'Pickup date cannot be in the past.'

  validateAddress(values.pickupAddress, 'pickup', errors)
  if (!values.sameReturnAddress) validateAddress(values.returnAddress, 'return', errors)

  return errors
}

export function cleanAddress(address: Address): Address {
  return {
    street: address.street.trim(),
    city: address.city.trim(),
    postcode: address.postcode.trim(),
  }
}