/**
 * `useDeferredBlur(callback)`: the `onBlur` of a field whose neighbour is a button the seller is
 * pressing. Tapping a step button blurs the input before the tap's `click` lands, and a blur that
 * reformats the text there would undo the tap. So a blur that happens while a pointer is down is
 * held until the first of `pointerup`, `click` or `pointercancel` (capture phase on `document`),
 * then one animation frame, and only then runs the callback. A keyboard blur runs at once.
 * Only `useQuantityText` uses it.
 *
 * Unmounting while a blur is held (a release listener or a frame is pending) drops them and runs the
 * latest callback once, synchronously, and never again: a row that remounts (it renders in two
 * sections) must not lose the write its blur owed. That flush runs during the cleanup, so it may
 * call the owner's handler (a dispatch) during commit, and callers must accept a write for something
 * that is gone.
 */

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

const RELEASE_EVENTS = ['pointerup', 'click', 'pointercancel'] as const

export function useDeferredBlur(callback: () => void): () => void {
  const latest = useRef(callback)
  const pointerDown = useRef(false)
  const frame = useRef<number | null>(null)
  const release = useRef<(() => void) | null>(null)
  const stop = useRef<() => boolean>(() => false)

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

    /** Drops the held blur's listener and frame; true when there was one. */
    const dropHeld = () => {
      let held = false
      if (release.current !== null) {
        for (const type of RELEASE_EVENTS) document.removeEventListener(type, release.current, true)
        release.current = null
        held = true
      }
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current)
        frame.current = null
        held = true
      }
      return held
    }
    stop.current = dropHeld

    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', up, true)
      document.removeEventListener('pointercancel', up, true)
      if (dropHeld()) latest.current()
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
