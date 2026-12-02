import { cert, getApps, initializeApp, applicationDefault, type App } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

// Server-only Firebase access. Used where the browser's security rules
// deliberately block the write, such as marking an order Paid after Stripe confirms it.
function getAdminApp(): App {
  const existing = getApps()[0]
  if (existing) return existing

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  if (serviceAccount) {
    return initializeApp({ credential: cert(JSON.parse(serviceAccount)), projectId })
  }
  // Falls back to Google's default credentials (for example on Firebase App Hosting).
  return initializeApp({ credential: applicationDefault(), projectId })
}

export function getAdminFirestore() {
  return getFirestore(getAdminApp())
}
