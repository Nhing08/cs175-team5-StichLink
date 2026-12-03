'use client'

import { FormEvent, useState } from 'react'
import { createStaffOrder } from '../../database/repositories/orders'
import type { UserProfile } from '../types'

type CreateOrderPageProps = {
  profile: UserProfile
  onCreated: () => void
}

const garments = ['Dress', 'Pants', 'Shirt', 'Jacket', 'Skirt', 'Other']
const services = [
  'Hem',
  'Waist adjustment',
  'Zipper repair',
  'Sleeve adjustment',
  'Resizing',
  'Other',
]

export function CreateOrderPage({ profile, onCreated }: CreateOrderPageProps) {
  const [submitted, setSubmitted] = useState(false)
  const [contactError, setContactError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    if (!form.get('email') && !form.get('phone')) {
      setContactError('Please provide an email address or phone number.')
      setSubmitted(false)
      return
    }

    setSaving(true)
    setSaveError('')
    const orderId = `SL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
    const name = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const phone = String(form.get('phone') ?? '').trim()
    const garment = String(form.get('garment') ?? '')
    const service = String(form.get('service') ?? '')
    const notes = String(form.get('notes') ?? '').trim()

    try {
      await createStaffOrder(profile.id, orderId, {
        customer: name,
        email: email || undefined,
        phone: phone || undefined,
        garment,
        service,
        price: 0,
        pickup: 'To be scheduled',
        status: 'Order Received',
        notes: notes || undefined,
        orderDate: new Date().toISOString(),
      })
      setSubmitted(true)
      onCreated()
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'The order could not be created.')
    } finally {
      setSaving(false)
    }
    setContactError('')
  }

  function handleReset() {
    setSubmitted(false)
    setContactError('')
    setSaveError('')
  }

  return (
    <main className="order-page">
      <section className="order-card">
        <div className="order-heading">
          <p className="eyebrow">StitchLink workspace</p>
          <h1>Create New Order</h1>
        </div>

        <form onSubmit={submit} onReset={handleReset}>
          <section className="form-section">
            <h2>Customer Information</h2>

            <label>
              Name
              <input name="name" required placeholder="Customer name" />
            </label>

            <label>
              Email
              <input
                name="email"
                type="email"
                placeholder="customer@email.com"
              />
            </label>

            <label>
              Phone
              <input name="phone" type="tel" placeholder="(555) 000-0000" />
            </label>

            {contactError && (
              <p className="form-error" role="alert">
                {contactError}
              </p>
            )}
          </section>

          <section className="form-section">
            <h2>Order Details</h2>

            <div className="form-grid">
              <label>
                Select Garment
                <select name="garment" required defaultValue="">
                  <option value="" disabled>
                    Choose garment
                  </option>
                  {garments.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Alteration Service
                <select name="service" required defaultValue="">
                  <option value="" disabled>
                    Choose service
                  </option>
                  {services.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              Special Instructions <span>(Optional)</span>
              <textarea
                name="notes"
                rows={6}
                placeholder="Add measurements, fabric notes, or other instructions"
              />
            </label>
          </section>

          <div className="form-actions">
            <button type="reset" className="button button-secondary">
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create Order'}
            </button>
          </div>

          {submitted && (
            <p className="success-message" role="status">
              Order created successfully. The shop can now review it and confirm the price.
            </p>
          )}
          {saveError && (
            <p className="form-error" role="alert">{saveError}</p>
          )}
        </form>
      </section>
    </main>
  )
}