'use client'

import { FormEvent, useState } from 'react'

const garments = ['Dress', 'Pants', 'Shirt', 'Jacket', 'Skirt', 'Other']
const services = [
  'Hem',
  'Waist adjustment',
  'Zipper repair',
  'Sleeve adjustment',
  'Resizing',
  'Other',
]

export function CreateOrderPage() {
  const [submitted, setSubmitted] = useState(false)
  const [contactError, setContactError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    if (!form.get('email') && !form.get('phone')) {
      setContactError('Please provide an email address or phone number.')
      setSubmitted(false)
      return
    }

    setContactError('')
    setSubmitted(true)
  }

  function handleReset() {
    setSubmitted(false)
    setContactError('')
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
            <button type="submit" className="button button-primary">
              Create Order
            </button>
          </div>

          {submitted && (
            <p className="success-message" role="status">
              Order drafted successfully. The shop will review the details and
              confirm the price.
            </p>
          )}
        </form>
      </section>
    </main>
  )
}