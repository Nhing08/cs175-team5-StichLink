'use client'

import { useState, type FormEvent } from 'react'
import {
  saveNotificationPreferences,
  type NotificationPreferences,
} from '../../database/repositories/customer-profile'

type NotificationPreferencesFormProps = {
  uid: string
  initial: NotificationPreferences
  onSaved: () => void
}

const notificationOptions: { name: keyof NotificationPreferences; label: string }[] = [
  { name: 'orderStatusUpdates', label: 'Order status changes' },
  { name: 'orderCompleted', label: 'Order completed and ready' },
  { name: 'orderIssues', label: 'An issue needs my attention' },
  { name: 'pickupReminders', label: 'Pickup and delivery reminders' },
]

export function NotificationPreferencesForm({ uid, initial, onSaved }: NotificationPreferencesFormProps) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setMessage('')
    setError('')
    try {
      await saveNotificationPreferences(uid, {
        orderStatusUpdates: form.get('orderStatusUpdates') === 'on',
        orderCompleted: form.get('orderCompleted') === 'on',
        orderIssues: form.get('orderIssues') === 'on',
        pickupReminders: form.get('pickupReminders') === 'on',
      })
      onSaved()
      setMessage('Your notification preferences have been saved.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save your notification preferences.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="profile-form" onSubmit={handleSubmit}>
      <fieldset className="preference-options full-row">
        <legend>Email me when</legend>
        {notificationOptions.map(option => (
          <label className="preference-option" key={option.name}>
            <input type="checkbox" name={option.name} defaultChecked={initial[option.name]} />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
      <button className="button button-secondary" type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Save notification preferences'}
      </button>
      {(message || error) && (
        <p className={error ? 'form-error full-row' : 'success-message full-row'} role={error ? 'alert' : 'status'}>
          {error || message}
        </p>
      )}
    </form>
  )
}