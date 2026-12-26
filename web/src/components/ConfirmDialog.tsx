/**
 * The "Antes de borrar" pattern (`varieties.md`, `expenses.md`): a fixed shape for
 * every destructive confirmation in the app — title, a detail line that says what the
 * action undoes or what takes its place, and "No, dejá…" / "Sí, borrá…" buttons. No
 * screen builds its own dialog markup.
 *
 * Keyboard and focus (ADR 20261126), the same on both viewports:
 * - It registers with `ConfirmLayer` whenever one is mounted; only the portal and the layer's DOM
 *   writes depend on the phone. It never writes `inert`, `aria-hidden` or `html--confirmando`.
 * - "No" takes focus (`preventScroll`) when focus is not already inside the dialog, which covers the
 *   first mount, the layer's host settling and a viewport crossing that replaces the node.
 * - The opener is the element focused at the first render. At true unmount it gets focus back, after
 *   `release` has cleared the inert, only if it is connected and not under `[inert]`.
 *   A confirmation that opens after a wait names its opener through `returnFocusTo`, since focus
 *   may have moved by then.
 * - Escape with no modifier, caught on `window` in the capture phase, is answered only by the top
 *   dialog (or the mounted one when there is no layer): default prevented, propagation stopped, then
 *   `onCancel`, unless it is a key repeat, which is swallowed and answers nothing.
 */

import { type RefObject, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMoney } from '../format/moneyContext'
import { useViewport } from '../shell/useViewport'
import AnswerButton from './AnswerButton'
import { useConfirmLayer } from './confirmLayerContext'
import Icono from './Icono'

export interface ConfirmDialogProps {
  title: string
  /** One sentence, or a list with each sentence on its own line. */
  detail: string | readonly string[]
  /** A second sentence after the detail, on its own line with an attention icon. */
  attention?: string
  confirmText: string
  cancelText: string
  onConfirm: () => void
  onCancel: () => void
  /** Gets focus on close in place of the element focused at the first render. */
  returnFocusTo?: RefObject<HTMLElement | null>
}

/** Focus goes back to the opener only if it is still on screen and usable. */
function returnFocus(opener: Element | null): void {
  if (opener instanceof HTMLElement && opener.isConnected && opener.closest('[inert]') === null) {
    opener.focus({ preventScroll: true })
  }
}

export default function ConfirmDialog({
  title,
  detail,
  attention,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
  returnFocusTo,
}: ConfirmDialogProps) {
  const money = useMoney()
  const layer = useConfirmLayer()
  const phone = useViewport() === 'phone'
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const no = useRef<HTMLButtonElement>(null)
  const registered = layer != null
  const inLayer = phone && layer?.host != null
  const [opener] = useState(() => document.activeElement)
  const lines = typeof detail === 'string' ? [detail] : detail

  // A: register (on both viewports) and make sure "No" has focus. Its cleanup only releases.
  useLayoutEffect(() => {
    const node = root.current
    if (!node) return
    if (layer) layer.register(id, node)
    // A microtask, not the commit itself: moving focus inside a commit fires blur/focus handlers
    // (and a test harness's focus listeners) while React is still rendering.
    queueMicrotask(() => {
      const current = root.current
      if (current && !current.contains(document.activeElement)) no.current?.focus({ preventScroll: true })
    })
    return layer ? () => layer.release(id) : undefined
  }, [registered, inLayer, layer, id])

  // B: declared after A, so at unmount its cleanup runs after `release` has cleared the inert.
  useLayoutEffect(() => () => returnFocus(returnFocusTo?.current ?? opener), [returnFocusTo, opener])

  const onCancelRef = useRef(onCancel)
  useLayoutEffect(() => {
    onCancelRef.current = onCancel
  })

  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      if (event.isComposing || event.defaultPrevented) return
      if (layer && !layer.isTop(id)) return
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) onCancelRef.current()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [layer, id])

  const dialog = (
    <div ref={root} className="confirmacion" role="alertdialog" aria-modal="true" aria-label={title}>
      <span className="confirmacion__texto">
        <span className="confirmacion__titulo">{money.keepTogether(title)}</span>
        {/* Keyed by place, so new words (a language switch) are written into the same element. */}
        {lines.map((line, place) => (
          <span key={place} className="confirmacion__detalle">
            {money.keepTogether(line)}
          </span>
        ))}
        {attention !== undefined && (
          <span className="confirmacion__atencion">
            <Icono nombre="atencion" />
            {attention}
          </span>
        )}
      </span>
      <div className="confirmacion__acciones">
        <AnswerButton ref={no} kind="keep" onClick={onCancel}>
          {cancelText}
        </AnswerButton>
        <AnswerButton kind="confirm" onClick={onConfirm}>
          {confirmText}
        </AnswerButton>
      </div>
    </div>
  )
  return inLayer && layer?.host ? createPortal(dialog, layer.host) : dialog
}
