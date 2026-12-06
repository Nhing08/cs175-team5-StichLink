import type { Address } from '../types'

// Same format as the staff workspace: "123 Main St, Riverside, 92501".
export function formatAddress(address: Address) {
  return [address.street, address.city, address.postcode].filter(Boolean).join(', ')
}
