import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth'
import { firebaseAuth, firebaseConfigured } from '../../database/firebase/client'
import type { Role, Session } from '../../frontend/types'

export async function signIn(email: string, password: string): Promise<Session> {
  if (!firebaseConfigured || !firebaseAuth) throw new Error('Firebase is not configured. Add the values from .env.local.')
  const result = await signInWithEmailAndPassword(firebaseAuth, email, password)
  const role = (result.user.displayName?.startsWith('shop:') ? 'staff' : 'customer') as Role
  return { email: result.user.email ?? email, name: result.user.displayName?.replace(/^shop:/, '') || 'Customer', role }
}

export async function signUp(name: string, email: string, password: string, role: Role): Promise<Session> {
  if (!firebaseConfigured || !firebaseAuth) throw new Error('Firebase is not configured. Add the values from .env.local.')
  const result = await createUserWithEmailAndPassword(firebaseAuth, email, password)
  await updateProfile(result.user, { displayName: role === 'staff' ? `shop:${name}` : name })
  return { email, name, role }
}

export async function logOut() { if (firebaseAuth) await signOut(firebaseAuth) }
