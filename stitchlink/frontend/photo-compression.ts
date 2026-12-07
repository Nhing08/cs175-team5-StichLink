import type { OrderItem, OrderPhotos, PhotoSide, StoredPhoto } from './types'

// Limits for garment photos stored inside Firestore order documents.
// Firestore documents are capped at 1 MiB, so photos are small and limited in number.
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_ORIGINAL_PHOTO_BYTES = 8 * 1024 * 1024 // chosen file, before compression
export const TARGET_PHOTO_BYTES = 60 * 1024 // compression aims for this
export const MAX_PHOTO_BYTES = 75 * 1024 // hard cap after compression
export const MAX_PHOTOS_PER_ORDER = 6
export const MAX_TOTAL_PHOTO_BYTES = 400 * 1024 // all photos on one order (before base64)
export const MAX_ORDER_DOC_BYTES = 800 * 1024 // stays well under Firestore's 1 MiB limit

const START_DIMENSION = 1024
const MIN_DIMENSION = 400
const QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.4]

export class OrderPhotoError extends Error {}

export function formatKb(bytes: number) {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function photoDataUrl(photo: StoredPhoto) {
  return `data:${photo.mimeType};base64,${photo.data}`
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new OrderPhotoError('This image could not be read. Try a different JPG, PNG, or WebP photo.'))
    }
    image.src = url
  })
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality))
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result)
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.onerror = () => reject(new OrderPhotoError('The compressed photo could not be prepared.'))
    reader.readAsDataURL(blob)
  })
}

export function validatePhotoFile(file: File) {
  if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
    throw new OrderPhotoError('Choose a JPG, PNG, or WebP image.')
  }
  if (file.size > MAX_ORIGINAL_PHOTO_BYTES) {
    throw new OrderPhotoError(`Each photo must be ${MAX_ORIGINAL_PHOTO_BYTES / 1024 / 1024} MB or smaller before compression.`)
  }
}

// Resizes (keeping aspect ratio) and re-encodes in the browser. WebP is used where the
// browser can encode it, otherwise JPEG. Transparent areas are flattened onto white.
export async function compressPhoto(file: File): Promise<StoredPhoto> {
  validatePhotoFile(file)
  const image = await loadImage(file)
  const sourceWidth = image.naturalWidth
  const sourceHeight = image.naturalHeight
  if (!sourceWidth || !sourceHeight) {
    throw new OrderPhotoError('This image could not be read. Try a different photo.')
  }

  let scale = Math.min(1, START_DIMENSION / Math.max(sourceWidth, sourceHeight))
  let best: { blob: Blob; width: number; height: number } | null = null

  while (true) {
    const width = Math.max(1, Math.round(sourceWidth * scale))
    const height = Math.max(1, Math.round(sourceHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new OrderPhotoError('Your browser cannot compress photos. Try a different browser.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)

    for (const quality of QUALITIES) {
      let blob = await encode(canvas, 'image/webp', quality)
      if (!blob || blob.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', quality)
      if (!blob) continue
      if (!best || blob.size < best.blob.size) best = { blob, width, height }
      if (blob.size <= TARGET_PHOTO_BYTES) return finish(file, { blob, width, height })
    }

    if (Math.max(width, height) <= MIN_DIMENSION) break
    scale *= 0.85
  }

  if (best && best.blob.size <= MAX_PHOTO_BYTES) return finish(file, best)
  throw new OrderPhotoError(
    `This photo is too detailed to compress below ${formatKb(MAX_PHOTO_BYTES)}. Try a simpler photo or take it from a bit farther away.`,
  )
}

async function finish(
  file: File,
  result: { blob: Blob; width: number; height: number },
): Promise<StoredPhoto> {
  return {
    mimeType: result.blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
    data: await blobToBase64(result.blob),
    width: result.width,
    height: result.height,
    bytes: result.blob.size,
    name: file.name.slice(0, 80),
  }
}

export function countPhotos(photos: Array<OrderPhotos | undefined>) {
  return photos.reduce((sum, item) => sum + Object.values(item ?? {}).filter(Boolean).length, 0)
}

function isStoredPhoto(value: unknown): value is StoredPhoto {
  const photo = value as StoredPhoto
  return Boolean(
    photo &&
      (photo.mimeType === 'image/jpeg' || photo.mimeType === 'image/webp') &&
      typeof photo.data === 'string' &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(photo.data) &&
      photo.bytes > 0 &&
      photo.bytes <= MAX_PHOTO_BYTES,
  )
}

// Checks photo count and sizes before anything is written to Firestore.
export function validateOrderPhotos(photos: Array<OrderPhotos | undefined>) {
  const count = countPhotos(photos)
  if (count > MAX_PHOTOS_PER_ORDER) {
    throw new OrderPhotoError(
      `An order can include up to ${MAX_PHOTOS_PER_ORDER} photos, but this cart has ${count}. Remove some photos from your cart items and try again.`,
    )
  }
  let total = 0
  for (const item of photos) {
    for (const photo of Object.values(item ?? {})) {
      if (!photo) continue
      if (!isStoredPhoto(photo)) {
        throw new OrderPhotoError('One of the photos is invalid or too large. Remove it and add it again.')
      }
      total += photo.bytes
    }
  }
  if (total > MAX_TOTAL_PHOTO_BYTES) {
    throw new OrderPhotoError(
      `The photos on this order add up to ${formatKb(total)}, over the ${formatKb(MAX_TOTAL_PHOTO_BYTES)} limit. Remove a photo and try again.`,
    )
  }
}

export function assertOrderFitsFirestore(document: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(document)).length
  if (bytes > MAX_ORDER_DOC_BYTES) {
    throw new OrderPhotoError(
      `This order is too large to save (${formatKb(bytes)}). Remove a photo or shorten your notes and try again.`,
    )
  }
}

export function itemPhotoEntries(item: Pick<OrderItem, 'photos'>): Array<[PhotoSide, StoredPhoto]> {
  return (['front', 'back', 'detail'] as const).flatMap(side => {
    const photo = item.photos?.[side]
    return photo && photo.data ? [[side, photo] as [PhotoSide, StoredPhoto]] : []
  })
}
