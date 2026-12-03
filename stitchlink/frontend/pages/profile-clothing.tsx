'use client'

import { useState, type FormEvent } from 'react'
import {
  FIT_OPTIONS,
  SHIRT_SIZES,
  saveClothingPreferences,
  type ClothingPreferences,
} from '../../database/repositories/customer-profile'

type ClothingPreferencesFormProps = {
  uid: string
  initial: ClothingPreferences
  onSaved: () => void
}

export function ClothingPreferencesForm({ uid, initial, onSaved }: ClothingPreferencesFormProps) {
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
      await saveClothingPreferences(uid, {
        pantsWaist: String(form.get('pantsWaist') ?? ''),
        inseam: String(form.get('inseam') ?? ''),
        shirtSize: String(form.get('shirtSize') ?? ''),
        preferredFit: String(form.get('preferredFit') ?? ''),
        notes: String(form.get('notes') ?? ''),
      })
      onSaved()
      setMessage('Your clothing preferences have been saved.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save your clothing preferences.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="profile-form" onSubmit={handleSubmit}>
      <label>
        Pants waist (inches)
        <input name="pantsWaist" inputMode="decimal" placeholder="e.g. 32" defaultValue={initial.pantsWaist} />
      </label>
      <label>
        Inseam (inches)
        <input name="inseam" inputMode="decimal" placeholder="e.g. 30" defaultValue={initial.inseam} />
      </label>
      <label>
        Shirt size
        <select name="shirtSize" defaultValue={initial.shirtSize}>
          <option value="">Not set</option>
          {SHIRT_SIZES.map(size => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <label>
        Preferred fit
        <select name="preferredFit" defaultValue={initial.preferredFit}>
          <option value="">Not set</option>
          {FIT_OPTIONS.map(fit => <option key={fit} value={fit}>{fit}</option>)}
        </select>
      </label>
      <label className="full-row">
        Other measurements or notes
        <textarea
          name="notes"
          rows={3}
          maxLength={500}
          placeholder="For example: hip measurement, rise, or how you like hems finished"
          defaultValue={initial.notes}
        />
      </label>
      <button className="button button-secondary" type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Save clothing preferences'}
      </button>
      {(message || error) && (
        <p className={error ? 'form-error full-row' : 'success-message full-row'} role={error ? 'alert' : 'status'}>
          {error || message}
        </p>
      )}
    </form>
  )
}