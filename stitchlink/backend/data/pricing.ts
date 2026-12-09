// Shared money rules for the cart, checkout, the payments server and the staff order summary.
// Everything here works in whole cents so the browser and the server always agree.

// Sales tax is charged on the items plus the pickup and return fee, not on the card fee.
export const TAX_RATE_PERCENT = 7.75
const TAX_BASIS_POINTS = 775

// Flat pickup and return fee for a one-garment order.
export const FLAT_PICKUP_FEE_CENTS = 1000
// Orders with two or more garments get this percent off the flat pickup fee (20% off $10 = $8).
// Change this one number to change it everywhere.
export const MULTI_ITEM_PICKUP_DISCOUNT_PERCENT = 20

// Pickup and return fee for an order with this many garments, in cents.
export function pickupFeeCents(itemCount: number) {
  if (itemCount < 1) return 0
  if (itemCount === 1) return FLAT_PICKUP_FEE_CENTS
  return Math.round((FLAT_PICKUP_FEE_CENTS * (100 - MULTI_ITEM_PICKUP_DISCOUNT_PERCENT)) / 100)
}

export function taxCents(taxableCents: number) {
  return Math.round((taxableCents * TAX_BASIS_POINTS) / 10000)
}

// Card processing fee shown as "2.9% + $0.30": 2.9% of the amount before the fee, plus 30 cents,
// rounded to the nearest cent. Checkout, the payments server and the staff summary all use
// this one function, so the cart page, the Stripe page and the saved order always agree.
export function cardFeeCents(amountBeforeFeeCents: number) {
  return Math.round(amountBeforeFeeCents * 0.029) + 30
}

export type OrderChargeSplit = {
  pickup: number
  tax: number
  cardFee: number
  taxed: boolean
}

// Works out the parts of a saved order total (in dollars) using the same rules as checkout.
// Orders saved before tax was added come back with taxed = false. Returns null when the saved
// total does not match, for example when staff edited the price.
// savedCardFee is the card fee stored on the order. With it, an order that was charged an older
// pickup fee (for example a test order at a different fee) still splits into separate lines.
export function splitOrderTotal(
  itemsSubtotal: number,
  itemCount: number,
  total: number,
  paidByCard: boolean,
  savedCardFee?: number
): OrderChargeSplit | null {
  const totalCents = Math.round(total * 100)
  const itemsCents = Math.round(itemsSubtotal * 100)

  // 1) The current rules. Orders saved before the reduced multi-garment fee had no pickup fee.
  const pickupOptions = itemCount === 1 ? [FLAT_PICKUP_FEE_CENTS] : [pickupFeeCents(itemCount), 0]
  for (const pickupCents of pickupOptions) {
    const baseCents = itemsCents + pickupCents
    for (const taxed of [true, false]) {
      const tax = taxed ? taxCents(baseCents) : 0
      const beforeFee = baseCents + tax
      const fee = paidByCard ? cardFeeCents(beforeFee) : 0
      if (beforeFee + fee === totalCents) {
        return { pickup: pickupCents / 100, tax: tax / 100, cardFee: fee / 100, taxed }
      }
    }
  }

  // 2) The order saved its own card fee, so find the pickup fee that makes the rest add up.
  if (paidByCard && savedCardFee && savedCardFee > 0) {
    const feeCents = Math.round(savedCardFee * 100)
    for (const taxed of [true, false]) {
      for (let pickupCents = 0; pickupCents <= FLAT_PICKUP_FEE_CENTS; pickupCents++) {
        const baseCents = itemsCents + pickupCents
        const tax = taxed ? taxCents(baseCents) : 0
        if (baseCents + tax + feeCents === totalCents) {
          return { pickup: pickupCents / 100, tax: tax / 100, cardFee: feeCents / 100, taxed }
        }
      }
    }
  }
  return null
}