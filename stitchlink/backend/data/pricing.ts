export const TAX_RATE_PERCENT = 7.75
const TAX_BASIS_POINTS = 775

export const FLAT_PICKUP_FEE_CENTS = 1000

export function taxCents(taxableCents: number) {
  return Math.round((taxableCents * TAX_BASIS_POINTS) / 10000)
}

export function cardFeeCents(amountBeforeFeeCents: number) {
  return Math.ceil((amountBeforeFeeCents + 30) / (1 - 0.029)) - amountBeforeFeeCents
}

export type OrderChargeSplit = {
  pickup: number
  tax: number
  cardFee: number
  taxed: boolean
}

export function splitOrderTotal(
  itemsSubtotal: number,
  itemCount: number,
  total: number,
  paidByCard: boolean
): OrderChargeSplit | null {
  const totalCents = Math.round(total * 100)
  const pickupCents = itemCount === 1 ? FLAT_PICKUP_FEE_CENTS : 0
  const baseCents = Math.round(itemsSubtotal * 100) + pickupCents
  for (const taxed of [true, false]) {
    const tax = taxed ? taxCents(baseCents) : 0
    const beforeFee = baseCents + tax
    const fee = paidByCard ? cardFeeCents(beforeFee) : 0
    if (beforeFee + fee === totalCents) {
      return { pickup: pickupCents / 100, tax: tax / 100, cardFee: fee / 100, taxed }
    }
  }
  return null
}