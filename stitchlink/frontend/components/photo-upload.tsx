'use client'

import { useRef, useState } from 'react'
import { OrderPhotoError, compressPhoto, formatKb, photoDataUrl } from '../photo-compression'
import type { StoredPhoto } from '../types'

type PhotoUploadProps = {
  label: string
  description: string
  photo?: StoredPhoto
  onPhotoChange: (photo?: StoredPhoto) => void
  required?: boolean
}

export function PhotoUpload({ label, description, photo, onPhotoChange, required = false }: PhotoUploadProps) {
  const [error, setError] = useState('')
  const [compressing, setCompressing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function removePhoto() {
    if (inputRef.current) inputRef.current.value = ''
    setError('')
    onPhotoChange(undefined)
  }

  // The chosen file is compressed right away, so the preview shows exactly what will be saved.
  async function handleChange(selected?: File) {
    if (!selected) return
    setError('')
    setCompressing(true)
    try {
      onPhotoChange(await compressPhoto(selected))
    } catch (reason) {
      if (inputRef.current) inputRef.current.value = ''
      setError(reason instanceof OrderPhotoError ? reason.message : 'This photo could not be prepared. Try a different image.')
    } finally {
      setCompressing(false)
    }
  }

  return <div className="photo-upload-field"  style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%' }}>
    <label className="photo-upload-label" style={{ flex: 1, minHeight: '150px' }}>
      <span>{label}{required ? ' *' : ''}</span>
      <small>{description}</small>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required={required && !photo}
        disabled={compressing}
        onChange={event => void handleChange(event.currentTarget.files?.[0])}
      />
      {compressing && <small role="status">Compressing photo…</small>}
    </label>
    {photo && <div className="photo-upload-result">
      <img className="photo-upload-preview" src={photoDataUrl(photo)} alt={`${label} preview`} style={{ width: '100%', height: '140px' }} />
      <small>Compressed to {formatKb(photo.bytes)}</small>
      <div className="photo-upload-actions">
        <button type="button" onClick={() => inputRef.current?.click()}>Replace</button>
        <button type="button" onClick={removePhoto}>Remove</button>
      </div>
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>
}