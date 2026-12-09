'use client'

import { ArrowLeft } from 'lucide-react'
import type { CustomerCartItem } from './customer-types'
import { MULTI_ITEM_PICKUP_DISCOUNT_PERCENT, pickupFeeCents, taxCents } from '../../backend/data/pricing'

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
  const pickupFee = pickupFeeCents(cart.length) / 100
  const tax = taxCents(Math.round((subtotal + pickupFee) * 100)) / 100
  const total = subtotal + pickupFee + tax

  const cardStyle: React.CSSProperties = {
    padding: '32px 28px',
    marginBottom: '24px',
    background: '#fffdfb',
    borderRadius: '28px',
    border: '1px solid rgba(186, 154, 136, 0.28)',
    boxShadow: '0 4px 20px rgba(51, 31, 15, 0.04)',
  }

  return (
    <main
      style={{
        width: '100%',
        minHeight: '100vh',
        background: 'var(--paper, #f5eae6)',
        paddingTop: '110px',
        paddingBottom: '80px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ maxWidth: '780px', margin: '0 auto', padding: '0 20px' }}>
        <button
          className="back-button"
          type="button"
          onClick={onBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '20px',
            background: 'none',
            border: 'none',
            color: '#331f0f',
            cursor: 'pointer',
            fontSize: '16px',
            padding: 0,
          }}
        >
          <ArrowLeft aria-hidden="true" size={18} />
          <span>Back to fixes</span>
        </button>

        <section className="flow-card" style={cardStyle}>
          <h1 style={{ fontSize: '30px', color: '#331f0f', margin: '0 0 24px', fontWeight: 500 }}>
            Your Cart
          </h1>

          {cart.length === 0 ? (
            <p style={{ color: '#634d3f', fontSize: '16px' }}>
              Your cart is empty. Choose a fix to get started.
            </p>
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
                {cart.map((item, index) => (
                  <article
                    className="cart-item"
                    key={`${item.service.id}-${index}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      paddingBottom: '16px',
                    }}
                  >
                    <div>
                      <h2 style={{ fontSize: '18px', color: '#331f0f', margin: '0 0 4px', fontWeight: 600 }}>
                        {item.service.name}
                      </h2>
                      <p style={{ margin: '0 0 4px', color: '#634d3f', fontSize: '14px' }}>
                        {item.garment}
                        {item.material ? ` · ${item.material}` : ''}
                      </p>
                      <small style={{ color: '#8c7668', fontSize: '13px' }}>
                        {Object.values(item.answers).filter(Boolean).join(' · ')}
                      </small>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ fontSize: '16px', color: '#331f0f' }}>
                        ${getItemTotal(item).toFixed(2)}
                      </strong>
                      <div className="cart-item-actions" style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                        <button
                          className="table-action"
                          type="button"
                          onClick={() => onEdit(index)}
                          style={{ background: 'none', border: 'none', color: '#331f0f', cursor: 'pointer', fontSize: '13px', textDecoration: 'underline' }}
                        >
                          Edit
                        </button>
                        <button
                          className="table-action"
                          type="button"
                          onClick={() => onRemove(index)}
                          style={{ background: 'none', border: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: '13px', textDecoration: 'underline' }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid rgba(186, 154, 136, 0.3)', paddingTop: '16px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#634d3f', fontSize: '15px' }}>
                  <span>Subtotal</span>
                  <strong>${subtotal.toFixed(2)}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#634d3f', fontSize: '15px' }}>
                  <span>
                    Pickup and return
                    {cart.length > 1 ? ` (${MULTI_ITEM_PICKUP_DISCOUNT_PERCENT}% discount)` : ''}
                  </span>
                  <strong>${pickupFee.toFixed(2)}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#634d3f', fontSize: '15px' }}>
                  <span>Sales tax (7.75%)</span>
                  <strong>${tax.toFixed(2)}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#331f0f', fontSize: '18px', fontWeight: 600, borderTop: '1px solid rgba(186, 154, 136, 0.2)', paddingTop: '10px' }}>
                  <span>Total</span>
                  <strong>${total.toFixed(2)}</strong>
                </div>

                <small style={{ color: '#8c7668', fontSize: '13px' }}>
                  If you pay by card, a card processing fee (2.9% + $0.30) is added at checkout.
                </small>
              </div>

              <button
                className="button button-primary"
                type="button"
                onClick={onCheckout}
                style={{
                  width: '100%',
                  padding: '16px 24px',
                  fontSize: '17px',
                  borderRadius: '999px',
                  cursor: 'pointer',
                }}
              >
                Continue to checkout
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  )
}