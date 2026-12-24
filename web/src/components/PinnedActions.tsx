/**
 * The main button of a form outside a `Sheet`, fixed to the bottom of a phone, with the form's
 * errors above it (`shared-controls.md`, "Botón principal de un formulario"). It stays inside the
 * caller's `<form>`, so submitting is the browser's own. On a computer the children render as if
 * this were not there.
 *
 * It is fixed and measured, not sticky: a sticky row is released where the form ends, and content
 * can follow the form. The row's height goes to `--pinned-actions-height` on the root, which only
 * this component writes; CSS reserves the space through `--pinned-actions-share`.
 */

import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { useViewport } from '../shell/useViewport'

const HEIGHT_PROPERTY = '--pinned-actions-height'

export default function PinnedActions({ children }: { children: ReactNode }) {
  if (useViewport() === 'computer') return <>{children}</>
  return <PinnedRow>{children}</PinnedRow>
}

function PinnedRow({ children }: { children: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const row = rowRef.current
    if (row === null) return undefined
    const root = document.documentElement
    const measure = () =>
      root.style.setProperty(HEIGHT_PROPERTY, `${Math.ceil(row.getBoundingClientRect().height)}px`)
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(row)
    return () => {
      observer?.disconnect()
      root.style.removeProperty(HEIGHT_PROPERTY)
    }
  }, [])

  return (
    <div className="pinned-actions">
      <div className="pinned-actions__row" ref={rowRef}>
        {children}
      </div>
    </div>
  )
}
