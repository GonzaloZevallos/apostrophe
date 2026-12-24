/**
 * Brings a field's refusal into view on a phone, where it can be off screen or behind the pinned
 * button. It never moves focus. `refusal` is the current refusal, or `null`: each new one is
 * revealed, also one object replacing another. The returned ref goes on the message element.
 */

import { type RefObject, useEffect, useRef } from 'react'
import { currentViewport } from '../shell/useViewport'

export function useRevealRefusal<E extends HTMLElement>(
  refusal: object | string | null,
  enabled = true,
): RefObject<E | null> {
  const ref = useRef<E>(null)

  useEffect(() => {
    // Read when the refusal arrives: a later turn of the window is not a new refusal.
    if (!enabled || refusal === null || currentViewport() === 'computer') return
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [refusal, enabled])

  return ref
}
