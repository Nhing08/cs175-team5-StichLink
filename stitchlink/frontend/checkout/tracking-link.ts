'use client'

import { useEffect, useRef } from 'react'

// Part of checkout / order confirmation (to-do items 9 and 10).
// Confirmation screens and emails link to /?track=SL-...; this reads that
// order number once after the page loads, removes it from the address bar,
// and hands it to the caller so the tracking page can open with it.
export function useTrackingLink(onTrackingCode: (orderCode: string) => void) {
  const handler = useRef(onTrackingCode)

  useEffect(() => {
    handler.current = onTrackingCode
  })

  useEffect(() => {
    const url = new URL(window.location.href)
    const code = url.searchParams.get('track')?.trim()
    if (!code) return
    url.searchParams.delete('track')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    handler.current(code)
  }, [])
}
