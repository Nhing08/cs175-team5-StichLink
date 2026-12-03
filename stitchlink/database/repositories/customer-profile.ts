import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { firebaseAuth, firebaseConfigured, firestore } from '../firebase/client'

export const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
export const FIT_OPTIONS = ['Relaxed', 'Regular', 'Slim', 'Tailored'] as const

const MEASUREMENT_PATTERN = /^\d{1,2}(\.\d)?$/
const MIN_INCHES = 15
const MAX_INCHES = 60
const MAX_NOTES_LENGTH = 500

export type ClothingPreferences = {
  pantsWaist: string
  inseam: string
  shirtSize: string
  preferredFit: string
  notes: string
}

export type NotificationPreferences = {
  orderStatusUpdates: boolean
  orderCompleted: boolean
  orderIssues: boolean
  pickupReminders: boolean
}

export type CustomerPreferences = {
  clothing: ClothingPreferences
  notifications: NotificationPreferences
}

const defaultNotifications: NotificationPreferences = {
  orderStatusUpdates: true,
  orderCompleted: true,
  orderIssues: true,
  pickupReminders: false,
}

function requireDb() {
  if (!firebaseConfigured || !firestore) {
    throw new Error('Firebase is not configured. Add the values from .env.local.')
  }
  return firestore
}

function requireSignedInOwner(uid: string) {
  if (firebaseAuth?.currentUser?.uid !== uid) {
    throw new Error('You can only manage your own preferences.')
  }
}

function profileRef(uid: string) {
  return doc(requireDb(), 'profiles', uid)
}

function readText(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function readFlag(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback
}

function cleanMeasurement(value: string, label: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const inches = Number(trimmed)
  if (!MEASUREMENT_PATTERN.test(trimmed) || inches < MIN_INCHES || inches > MAX_INCHES) {
    throw new Error(`${label} must be between ${MIN_INCHES} and ${MAX_INCHES} inches, such as 32 or 30.5.`)
  }
  return trimmed
}

function cleanChoice(value: string, options: readonly string[], label: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (!options.includes(trimmed)) {
    throw new Error(`Choose a valid ${label}.`)
  }
  return trimmed
}

function cleanClothingPreferences(input: ClothingPreferences): ClothingPreferences {
  const notes = input.notes.trim()
  if (notes.length > MAX_NOTES_LENGTH) {
    throw new Error(`Notes must be ${MAX_NOTES_LENGTH} characters or fewer.`)
  }
  return {
    pantsWaist: cleanMeasurement(input.pantsWaist, 'Pants waist'),
    inseam: cleanMeasurement(input.inseam, 'Inseam'),
    shirtSize: cleanChoice(input.shirtSize, SHIRT_SIZES, 'shirt size'),
    preferredFit: cleanChoice(input.preferredFit, FIT_OPTIONS, 'fit'),
    notes,
  }
}

export async function loadCustomerPreferences(uid: string): Promise<CustomerPreferences> {
  const snapshot = await getDoc(profileRef(uid))
  const stored = snapshot.data() ?? {}
  const clothing: Record<string, unknown> = stored.clothing ?? {}
  const notifications: Record<string, unknown> = stored.notifications ?? {}

  return {
    clothing: {
      pantsWaist: readText(clothing.pantsWaist),
      inseam: readText(clothing.inseam),
      shirtSize: readText(clothing.shirtSize),
      preferredFit: readText(clothing.preferredFit),
      notes: readText(clothing.notes),
    },
    notifications: {
      orderStatusUpdates: readFlag(notifications.orderStatusUpdates, defaultNotifications.orderStatusUpdates),
      orderCompleted: readFlag(notifications.orderCompleted, defaultNotifications.orderCompleted),
      orderIssues: readFlag(notifications.orderIssues, defaultNotifications.orderIssues),
      pickupReminders: readFlag(notifications.pickupReminders, defaultNotifications.pickupReminders),
    },
  }
}

export async function saveClothingPreferences(uid: string, input: ClothingPreferences) {
  requireSignedInOwner(uid)
  const clothing = cleanClothingPreferences(input)
  await setDoc(profileRef(uid), { clothing, updatedAt: serverTimestamp() }, { merge: true })
  return clothing
}

export async function saveNotificationPreferences(uid: string, input: NotificationPreferences) {
  requireSignedInOwner(uid)
  const notifications: NotificationPreferences = {
    orderStatusUpdates: input.orderStatusUpdates === true,
    orderCompleted: input.orderCompleted === true,
    orderIssues: input.orderIssues === true,
    pickupReminders: input.pickupReminders === true,
  }
  await setDoc(profileRef(uid), { notifications, updatedAt: serverTimestamp() }, { merge: true })
  return notifications
}