'use client'

import { ArrowLeft } from 'lucide-react'
import type { CustomerCartItem } from './customer-types'

export const TEMPORARY_PICKUP_FEE = 5

type CartPageProps = {
  cart: CustomerCartItem[]
  onBack: () => void
  onCheckout: () => void
  onRemove: (index: number) => void
  onEdit: (index: number) => void
}

function getItemTotal(item: CustomerCartItem) {
  const unitPrice = Number(item.service.price.replace(/[^0-9.]/g, ''))
  return unitPrice * (item.quantity ?? 1)
}

export function CartPage({
  cart,
  onBack,
  onCheckout,
  onRemove,
  onEdit,
}: CartPageProps) {
  const subtotal = cart.reduce((sum, item) => sum + getItemTotal(item), 0)
  const pickupFee = cart.length > 1 ? 0 : cart.length === 1 ? TEMPORARY_PICKUP_FEE : 0
  const total = subtotal + pickupFee
  return (
    <main className="flow-page">
      <section className="flow-card">
        <button className="back-button" type="button" onClick={onBack}>
          <ArrowLeft aria-hidden="true" size={16} />
          <span>Back to fixes</span>
        </button>

        <h1>Your Cart</h1>

        {cart.length === 0 ? (
          <p>Your cart is empty. Choose a fix to get started.</p>
        ) : (
          <>
            {cart.map((item, index) => (
              <article
                className="cart-item"
                key={`${item.service.id}-${index}`}
              >
                <div>
                  <h2>{item.service.name}</h2>
                  <p>
                    {item.garment}
                    {item.material ? ` · ${item.material}` : ''}
                  </p>
                  <small>
                    {Object.values(item.answers).filter(Boolean).join(' · ')}
                  </small>
                </div>

                <div>
                  <strong>${getItemTotal(item).toFixed(2)}</strong>
                  <div className="cart-item-actions">
                    <button
                      className="table-action"
                      type="button"
                      onClick={() => onEdit(index)}
                    >
                      Edit
                    </button>
                    <button
                      className="table-action"
                      type="button"
                      onClick={() => onRemove(index)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            ))}

            <p>
              {cart.length > 1
                ? 'Pickup fee waived for two or more items.'
                : 'Temporary Riverside pickup and return fee: $5. Confirm the fee before launch.'}
            </p>

            <div className="cart-total">
              <span>Subtotal</span>
              <strong>${subtotal.toFixed(2)}</strong>
            </div>

            <div className="cart-total">
              <span>Pickup and return</span>
              <strong>${pickupFee.toFixed(2)}</strong>
            </div>

            <div className="cart-total">
              <span>Total</span>
              <strong>${total.toFixed(2)}</strong>
            </div>
            <button
              className="button button-primary"
              type="button"
              onClick={onCheckout}
            >
              Continue to checkout
            </button>
          </>
        )}
      </section>
    </main>
  )
}