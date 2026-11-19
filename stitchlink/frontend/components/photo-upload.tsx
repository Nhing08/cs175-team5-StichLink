'use client'

import { useEffect, useState } from 'react'

type PhotoUploadProps = {
  label: string
  description: string
  file?: File
  onFileChange: (file?: File) => void
  required?: boolean
}

const MAX_PHOTO_SIZE = 8 * 1024 * 1024

export function PhotoUpload({ label, description, file, onFileChange, required = false }: PhotoUploadProps) {
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function handleChange(selected?: File) {
    if (!selected) {
      setError('')
      onFileChange(undefined)
      return
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      setError('Choose a JPG, PNG, or WebP image.')
      onFileChange(undefined)
      return
    }
    if (selected.size > MAX_PHOTO_SIZE) {
      setError('Each photo must be 8 MB or smaller.')
      onFileChange(undefined)
      return
    }
    setError('')
    onFileChange(selected)
  }

  return <div className="photo-upload-field">
    <label className="photo-upload-label">
      <span>{label}{required ? ' *' : ''}</span>
      <small>{description}</small>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required={required && !file}
        onChange={event => handleChange(event.currentTarget.files?.[0])}
      />
    </label>
    {previewUrl && <img className="photo-upload-preview" src={previewUrl} alt={`${label} preview`} />}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>
}