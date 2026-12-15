/**
 * `useDeferredBlur(callback)`: the `onBlur` of a field whose neighbour is a button the seller is
 * pressing. Tapping a step button blurs the input before the tap's `click` lands, and a blur that
 * reformats the text there would undo the tap. So a blur that happens while a pointer is down is
 * held until the first of `pointerup`, `click` or `pointercancel` (capture phase on `document`),
 * then one animation frame, and only then runs the callback. A keyboard blur runs at once.
 * Only `QuantityField` uses it.
 */

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

const RELEASE_EVENTS = ['pointerup', 'click', 'pointercancel'] as const

export function useDeferredBlur(callback: () => void): () => void {
  const latest = useRef(callback)
  const pointerDown = useRef(false)
  const frame = useRef<number | null>(null)
  const release = useRef<(() => void) | null>(null)
  const stop = useRef<() => void>(() => undefined)

  useLayoutEffect(() => {
    latest.current = callback
  })

  useEffect(() => {
    const down = () => {
      pointerDown.current = true
    }
    const up = () => {
      pointerDown.current = false
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', up, true)
    document.addEventListener('pointercancel', up, true)

    const dropHeld = () => {
      if (release.current !== null) {
        for (const type of RELEASE_EVENTS) document.removeEventListener(type, release.current, true)
        release.current = null
      }
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current)
        frame.current = null
      }
    }
    stop.current = dropHeld

    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', up, true)
      document.removeEventListener('pointercancel', up, true)
      dropHeld()
    }
  }, [])

  return useCallback(() => {
    if (!pointerDown.current) {
      latest.current()
      return
    }
    // Only one blur is held: a later one replaces it.
    stop.current()
    const released = () => {
      for (const type of RELEASE_EVENTS) document.removeEventListener(type, released, true)
      release.current = null
      frame.current = requestAnimationFrame(() => {
        frame.current = null
        latest.current()
      })
    }
    release.current = released
    for (const type of RELEASE_EVENTS) document.addEventListener(type, released, true)
  }, [])
}
