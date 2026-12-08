import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type User
} from 'firebase/auth'
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'
import { firebaseAuth, firebaseConfigured, firestore } from '../../database/firebase/client'
import type { Address, Role, UserProfile } from '../../frontend/types'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type AccountResult =
  | { status: 'guest'; profile: UserProfile }
  | { status: 'verified'; profile: UserProfile }
  | { status: 'unverified'; email: string }

export function getFirebaseErrorMessage(error: unknown, fallback: string) {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : ''

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Email or password is incorrect. Check them and try again.'
  }
  if (code === 'auth/user-not-found') {
    return 'No account exists for this email. Create an account first.'
  }
  if (code === 'auth/invalid-email') {
    return 'Enter a valid email address.'
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account already uses this email. Sign in or request a password reset.'
  }
  if (code === 'auth/weak-password') {
    return 'Choose a stronger password with at least 8 characters.'
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled. Contact StitchLink for help.'
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Wait a few minutes before trying again.'
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/password sign-in is disabled. Enable it in Firebase Authentication settings.'
  }
  if (code === 'auth/network-request-failed') {
    return 'Could not reach Firebase. Check your internet connection and try again.'
  }
  if (code === 'permission-denied' || code === 'firestore/permission-denied') {
    return 'Firebase denied access to this data. Confirm Firestore is created, deploy database/firestore.rules to the project named in .env.local, and try again.'
  }
  if (code === 'auth/invalid-api-key' || code === 'auth/invalid-project-id') {
    return 'Firebase configuration is invalid. Check the web app values in .env.local and restart the dev server.'
  }

  return error instanceof Error ? error.message : fallback
}

export function validateSignUpInput(name: string, email: string, password: string) {
  if (!name.trim()) {
    throw new Error('Enter your name.')
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    throw new Error('Enter a valid email address.')
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Use at least 8 characters with a letter and a number.')
  }
}

function requireFirebase() {
  if (!firebaseConfigured || !firebaseAuth || !firestore) {
    throw new Error(
      'Firebase is not configured. Add the Firebase web app values to .env.local, then restart the dev server.'
    )
  }
  return { auth: firebaseAuth, db: firestore }
}

function profileFromAuthUser(user: User, role: Role = 'customer'): UserProfile {
  return {
    id: user.uid,
    name: user.displayName ?? '',
    email: user.email ?? '',
    phone: user.phoneNumber ?? '',
    role,
  }
}

const ADDRESS_LIMITS = { street: 120, city: 80, postcode: 12 } as const

function readAddress(value: unknown): Address {
  const stored = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  return {
    street: typeof stored.street === 'string' ? stored.street : '',
    city: typeof stored.city === 'string' ? stored.city : '',
    postcode: typeof stored.postcode === 'string' ? stored.postcode : '',
  }
}

function cleanAddress(address: Address | undefined): Address {
  const cleaned = {
    street: address?.street.trim() ?? '',
    city: address?.city.trim() ?? '',
    postcode: address?.postcode.trim() ?? '',
  }
  if (
    cleaned.street.length > ADDRESS_LIMITS.street ||
    cleaned.city.length > ADDRESS_LIMITS.city ||
    cleaned.postcode.length > ADDRESS_LIMITS.postcode
  ) {
    throw new Error('Address details are too long. Shorten the street, city, or postcode.')
  }
  return cleaned
}

export async function getUserProfile(user: User): Promise<UserProfile> {
  const { db } = requireFirebase()
  const profileRef = doc(db, 'users', user.uid)
  const snapshot = await getDoc(profileRef)
  if (!snapshot.exists()) {
    const profile = profileFromAuthUser(user)
    await setDoc(profileRef, { ...profile, createdAt: new Date().toISOString() })
    return profile
  }
  const data = snapshot.data()
  return {
    ...profileFromAuthUser(user, data.role === 'staff' ? 'staff' : 'customer'),
    name: typeof data.name === 'string' ? data.name : user.displayName ?? '',
    phone: typeof data.phone === 'string' ? data.phone : user.phoneNumber ?? '',
    address: readAddress(data.address),
  }
}

/**
 * Decides what a Firebase user may access. Registered email/password accounts
 * are only "verified" after a fresh reload and token refresh, so the ID token
 * carries the current email_verified claim that Firestore rules check.
 */
export async function resolveAccount(user: User): Promise<AccountResult> {
  if (user.isAnonymous) {
    return { status: 'guest', profile: { ...profileFromAuthUser(user), isGuest: true } }
  }

  await user.reload()
  if (!user.emailVerified) {
    return { status: 'unverified', email: user.email ?? '' }
  }

  await user.getIdToken(true)
  return { status: 'verified', profile: { ...(await getUserProfile(user)), isGuest: false } }
}

export async function signIn(email: string, password: string): Promise<AccountResult> {
  const { auth } = requireFirebase()
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password)
  return resolveAccount(credential.user)
}

export async function signUp(name: string, email: string, password: string): Promise<{ email: string }> {
  const { auth } = requireFirebase()
  validateSignUpInput(name, email, password)

  const trimmedEmail = email.trim()
  const currentUser = auth.currentUser
  const credential = currentUser?.isAnonymous
    ? await linkWithCredential(currentUser, EmailAuthProvider.credential(trimmedEmail, password))
    : await createUserWithEmailAndPassword(auth, trimmedEmail, password)

  await updateProfile(credential.user, { displayName: name.trim() })
  await sendEmailVerification(credential.user)
  return { email: trimmedEmail }
}

export async function checkEmailVerification(): Promise<AccountResult> {
  const { auth } = requireFirebase()
  if (!auth.currentUser) {
    throw new Error('Sign in to check your verification status.')
  }
  return resolveAccount(auth.currentUser)
}

export async function resendVerificationEmail(): Promise<void> {
  const { auth } = requireFirebase()
  const user = auth.currentUser
  if (!user || user.isAnonymous) {
    throw new Error('Sign in with your account to resend the verification email.')
  }
  await user.reload()
  if (user.emailVerified) {
    throw new Error('Your email is already verified. Check your status to continue.')
  }
  await sendEmailVerification(user)
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { auth } = requireFirebase()
  if (!EMAIL_PATTERN.test(email.trim())) {
    throw new Error('Enter the email address for your account.')
  }
  await sendPasswordResetEmail(auth, email.trim())
}

export async function continueAsGuest(): Promise<AccountResult> {
  const { auth } = requireFirebase()
  if (auth.currentUser && !auth.currentUser.isAnonymous) {
    await signOut(auth)
  }
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user
  return resolveAccount(user)
}

async function signInGuest(auth: NonNullable<typeof firebaseAuth>) {
  try {
    return (await signInAnonymously(auth)).user
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      throw new Error('Guest checkout is unavailable: Anonymous sign-in is not enabled in Firebase Authentication.')
    }
    throw error
  }
}

export async function ensureCustomerIdentity(): Promise<UserProfile> {
  const { auth } = requireFirebase()
  const user = auth.currentUser ?? (await signInGuest(auth))
  const account = await resolveAccount(user)
  if (account.status === 'unverified') {
    throw new Error('Verify your email before continuing.')
  }
  return account.profile
}

export async function updateUserProfile(profile: UserProfile): Promise<UserProfile> {
  const { auth, db } = requireFirebase()
  const user = auth.currentUser
  if (!user || user.uid !== profile.id) {
    throw new Error('Please sign in again before editing your profile.')
  }
  await updateProfile(user, { displayName: profile.name.trim() })
  const address = cleanAddress(profile.address)
  await setDoc(doc(db, 'users', user.uid), {
    id: user.uid,
    name: profile.name.trim(),
    email: user.email ?? profile.email,
    phone: profile.phone?.trim() ?? '',
    address,
    role: profile.role,
    updatedAt: new Date().toISOString(),
  }, { merge: true })
  return {
    ...profile,
    name: profile.name.trim(),
    email: user.email ?? profile.email,
    phone: profile.phone?.trim() ?? '',
    address,
  }
}

export async function changePassword(password: string) {
  const { auth } = requireFirebase()
  if (!auth.currentUser || auth.currentUser.isAnonymous) {
    throw new Error('Create an account to change your password.')
  }
  await updatePassword(auth.currentUser, password)
}

export async function logOut() {
  const { auth } = requireFirebase()
  await signOut(auth)
}

export async function setUserPhone(uid: string, phone: string) {
  const { auth, db } = requireFirebase()
  if (auth.currentUser?.uid !== uid) throw new Error('You can only update your own profile.')
  await updateDoc(doc(db, 'users', uid), { phone: phone.trim(), updatedAt: new Date().toISOString() })
}