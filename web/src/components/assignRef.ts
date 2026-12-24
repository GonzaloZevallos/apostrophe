import type { Ref } from 'react'

/** Hands `element` to a caller's ref, whether it is a callback or an object. */
export function assignRef<T>(ref: Ref<T> | undefined, element: T | null): void {
  if (typeof ref === 'function') ref(element)
  else if (ref) ref.current = element
}
