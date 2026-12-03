'use client'

import { useEffect, useMemo, useState } from 'react'
import { itemPhotoEntries, photoDataUrl } from '../photo-compression'
import type { OrderItem, PhotoSide, StoredPhoto } from '../types'

const SIDE_LABELS: Record<PhotoSide, string> = {
  front: 'Front',
  back: 'Back',
  detail: 'Close-up',
}

export function countOrderPhotos(items?: OrderItem[]) {
  return (items ?? []).reduce((sum, item) => sum + itemPhotoEntries(item).length, 0)
}

// Photos come from the order document that the page already loaded, so showing them
// costs no extra Firestore reads. Clicking a thumbnail opens a larger preview.
export function OrderPhotoGallery({
  orderId,
  items,
  heading = 'Garment photos',
}: {
  orderId: string
  items?: OrderItem[]
  heading?: string
}) {
  const [open, setOpen] = useState<{ photo: StoredPhoto; caption: string } | null>(null)
  const groups = (items ?? [])
    .map(item => ({ item, entries: itemPhotoEntries(item) }))
    .filter(group => group.entries.length)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!groups.length) return null

  return (
    <section className="order-photos" aria-label={`${heading} for order ${orderId}`}>
      <h3>{heading} · Order {orderId}</h3>
      {groups.map(({ item, entries }, index) => (
        <div className="order-photo-group" key={item.id || index}>
          <strong>
            {item.garment} · {item.service}
          </strong>
          {entries.map(([side, photo]) => {
            const caption = `${item.garment} ${SIDE_LABELS[side].toLowerCase()} · order ${orderId}`
            return (
              <figure className="order-photo" key={side}>
                <PhotoThumb photo={photo} alt={caption} onOpen={() => setOpen({ photo, caption })} />
                <figcaption>{SIDE_LABELS[side]}</figcaption>
              </figure>
            )
          })}
        </div>
      ))}
      {open && (
        <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={open.caption} onClick={() => setOpen(null)}>
          <button className="photo-lightbox-close" type="button" onClick={() => setOpen(null)} aria-label="Close photo preview">
            ×
          </button>
          <img src={photoDataUrl(open.photo)} alt={open.caption} onClick={event => event.stopPropagation()} />
          <p>{open.caption}</p>
        </div>
      )}
    </section>
  )
}

function PhotoThumb({ photo, alt, onOpen }: { photo: StoredPhoto; alt: string; onOpen: () => void }) {
  const src = useMemo(() => photoDataUrl(photo), [photo])
  return (
    <button className="order-photo-button" type="button" onClick={onOpen} aria-label={`Enlarge photo: ${alt}`}>
      <img className="order-item-photo" src={src} alt={alt} loading="lazy" decoding="async" />
    </button>
  )
}