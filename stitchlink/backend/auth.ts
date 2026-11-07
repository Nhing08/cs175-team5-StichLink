import type { ReactNode } from 'react'
import type { Role, UserProfile } from '../frontend/types'

export const testUser: UserProfile = {
  id: 'sample-staff',
  name: 'StitchLink Tailor',
  email: 'shop@stitchlink.com',
  phone: '(555) 000-1234',
  role: 'staff',
}

export function useAuth() {
  return { user: testUser, loading: false, signedIn: true }
}

export function RequireRole({ role, children }: { role: Role; children: React.ReactNode }) {
  return testUser.role === role ? children : null
}
