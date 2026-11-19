'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { getBlob, ref } from 'firebase/storage'
import { firebaseStorage } from '../../database/firebase/client'

async function loadPrivatePhoto(path: string) {
  if (!firebaseStorage) throw new Error('Photo storage is not configured.')
  return getBlob(ref(firebaseStorage, path))
}

export function PrivateOrderPhoto({ path, alt }: { path: string; alt: string }) {
  const { data: blob, error } = useSWR(path, loadPrivatePhoto, { revalidateOnFocus: false })
  const [objectUrl, setObjectUrl] = useState('')

  useEffect(() => {
    if (!blob) {
      setObjectUrl('')
      return
    }
    const url = URL.createObjectURL(blob)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])

  if (error) return <p className="form-error" role="status">Photo unavailable for this account.</p>
  if (!objectUrl) return <p className="photo-loading" role="status">Loading photo…</p>
  return <img className="order-item-photo" src={objectUrl} alt={alt} />
}