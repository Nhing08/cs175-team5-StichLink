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
import type { Role, UserProfile } from '../../frontend/types'

export function getFirebaseErrorMessage(error: unknown, fallback: string) {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : ''

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Email or password is incorrect. If you are new, create an account first.'
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account already uses this email. Sign in or request a password reset.'
  }
  if (code === 'auth/weak-password') {
    return 'Choose a stronger password with at least 8 characters.'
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
  }
}

export async function signIn(email: string, password: string): Promise<UserProfile> {
  const { auth } = requireFirebase()
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password)
  return getUserProfile(credential.user)
}

export async function signUp(name: string, email: string, password: string): Promise<UserProfile> {
  const { auth, db } = requireFirebase()
  const currentUser = auth.currentUser
  const credential = currentUser?.isAnonymous
    ? await linkWithCredential(currentUser, EmailAuthProvider.credential(email.trim(), password))
    : await createUserWithEmailAndPassword(auth, email.trim(), password)
  await updateProfile(credential.user, { displayName: name.trim() })
  await sendEmailVerification(credential.user)
  const profile: UserProfile = {
    id: credential.user.uid,
    name: name.trim(),
    email: credential.user.email ?? email.trim(),
    phone: '',
    role: 'customer'
  }
  await setDoc(doc(db, 'users', credential.user.uid), { ...profile, createdAt: new Date().toISOString() })
  return profile
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { auth } = requireFirebase()
  if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    throw new Error('Enter the email address for your account.')
  }
  await sendPasswordResetEmail(auth, email.trim())
}

export async function continueAsGuest(): Promise<UserProfile> {
  const { auth } = requireFirebase()
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user
  return getUserProfile(user)
}

export async function ensureCustomerIdentity(): Promise<UserProfile> {
  const { auth } = requireFirebase()
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user
  return getUserProfile(user)
}

export async function updateUserProfile(profile: UserProfile): Promise<UserProfile> {
  const { auth, db } = requireFirebase()
  const user = auth.currentUser
  if (!user || user.uid !== profile.id) {
    throw new Error('Please sign in again before editing your profile.')
  }
  await updateProfile(user, { displayName: profile.name.trim() })
  await setDoc(doc(db, 'users', user.uid), {
    id: user.uid,
    name: profile.name.trim(),
    email: user.email ?? profile.email,
    phone: profile.phone?.trim() ?? '',
    role: profile.role,
    updatedAt: new Date().toISOString(),
  }, { merge: true })
  return {
    ...profile,
    name: profile.name.trim(),
    email: user.email ?? profile.email,
    phone: profile.phone?.trim() ?? ''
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