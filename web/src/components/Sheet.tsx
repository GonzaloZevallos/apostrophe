/**
 * `Sheet`: what draws a form on a phone (ADR-0062). Presentational only: its host owns the
 * guard, the sending state, Escape and where the form goes. It always renders the same
 * element tree, `main > div.cuerpo > children` and then `aside` inside `main`, so a resize
 * across 900 px keeps what was typed; `computer` changes only the class, the dialog
 * attributes and whether the backdrop listener is attached.
 *
 * - On a phone the sheet fills the screen (`.sheet`), is a modal dialog named by the form's
 *   title, and has no outside: the form's own Close (pinned to its top) and the system back
 *   are its exits, so nothing here listens for a tap outside. Focus goes to `initialFocus`,
 *   or to the first control in DOM order that can take it, once the form is drawn.
 * - On a computer it is the host's own frame (`computerClass`); with `computerDialog` it is
 *   the design's modal over a backdrop, and a click on the backdrop itself calls `onClose`,
 *   but never while the form is `touched`. It opens no dialog of its own.
 *
 * `aside` renders beside the dialog, never inside it (the leave confirmation, the gone notice).
 *
 * The sheet is a content area (`ContentArea`), and on a phone its modal body is the only owner:
 * the frame is a plain element, so a load drawn in the form marks the dialog, not the screen under
 * it. On a computer the frame is the owner and the body is not, unless the body is a dialog too.
 */

import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import { useViewport } from '../shell/useViewport'
import ContentArea from './ContentArea'
import { useVisualViewport } from './useVisualViewport'

export interface SheetProps {
  /** True on a computer: the frame is the host's `computerClass`. */
  computer: boolean
  /** The classes `main` takes on a computer, e.g. `pantalla cobro-modal`. */
  computerClass: string
  /** True when the computer frame is a modal dialog; a phone sheet always is. */
  computerDialog: boolean
  /** The class of the dialog's body on a computer, when it is not `cuerpo` (the in-page `.capa`). */
  computerBodyClass?: string
  /** `div` for a sheet drawn inside a screen that already is the page's `main` (an in-page sheet). */
  frameTag?: 'main' | 'div'
  /** The id of the element that holds the dialog's title; without one, `label` names it. */
  titleId?: string
  label?: string
  /** Whether the form holds something typed: the host's `dirty`, the one `useLeaveGuard` reads. */
  touched: boolean
  /** A role the computer frame keeps (the in-page edit `.capa` is `presentation`). */
  computerFrameRole?: 'presentation'
  /** A click on the computer backdrop itself, while untouched. */
  onClose: () => void
  /** The control that takes focus on a phone, instead of the first one. */
  initialFocus?: RefObject<HTMLElement | null>
  /** For a computer frame sitting behind something else: the frame takes the `inert` attribute. Ignored on
   * a phone, where the frame holds the dialog body and `inert` would break the first focus. */
  inert?: boolean
  /** The form (inside the dialog). */
  children?: ReactNode
  /** What sits beside the dialog. */
  aside?: ReactNode
}

const CONTROLS = 'input, select, textarea, button'
const FIELDS = 'input, select, textarea'

/** A control inside a closed details' own `summary` is still reachable. */
function isInSummary(control: HTMLElement, details: HTMLDetailsElement): boolean {
  const summary = details.querySelector(':scope > summary')
  return summary !== null && summary.contains(control)
}

/** A control that is neither disabled nor hidden, inert, aria-hidden or inside a closed details. */
function canTakeFocus(control: HTMLElement): boolean {
  if (control.matches(':disabled') || control.closest('[hidden], [inert], [aria-hidden="true"]') !== null) return false
  if (control instanceof HTMLInputElement && control.type === 'hidden') return false
  for (let node: HTMLElement | null = control; node !== null; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return false
    if (node instanceof HTMLDetailsElement && !node.open && !isInSummary(control, node)) return false
  }
  return true
}

/**
 * The first control of the form (the form's own Close, above it, is not one). While the body holds
 * no form yet (a form still loading shows only its Close), a field counts and a button does not.
 */
function firstControl(root: HTMLElement): HTMLElement | null {
  const form = root.querySelector('form')
  const scope = form ?? root
  for (const control of scope.querySelectorAll<HTMLElement>(form === null ? FIELDS : CONTROLS)) {
    if (canTakeFocus(control)) return control
  }
  return null
}

export default function Sheet({
  computer,
  computerClass,
  computerDialog,
  computerBodyClass = 'cuerpo',
  frameTag: Frame = 'main',
  computerFrameRole,
  titleId,
  label,
  touched,
  onClose,
  initialFocus,
  inert = false,
  children,
  aside,
}: SheetProps) {
  // The backdrop is a pointer convenience, not a control: a keyboard user leaves by Escape
  // or Close. So it is a native listener, not a click handler the control scan would read
  // as a control without a name, a role or a pressed state.
  const frame = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const bodyIsDialog = !computer || computerDialog
  // On a phone the sheet's height and top follow the visible viewport (`--vv-alto`, `--vv-top`),
  // so the keyboard does not cover the pinned action. The hook does nothing on a computer.
  useVisualViewport(frame, { fixedForm: false })
  useEffect(() => {
    const element = frame.current
    if (!computer || !computerDialog || touched || element === null) return
    function onClick(event: MouseEvent): void {
      if (event.target === element) onClose()
    }
    element.addEventListener('click', onClick)
    return () => element.removeEventListener('click', onClick)
  }, [computer, computerDialog, touched, onClose])

  // Focus once, when the phone sheet first holds a control: the host may draw a loading state
  // first and the form after, and the form may arrive without the sheet rendering again, so the
  // body is watched until it has one. A sheet that mounted on a computer never takes it, so a
  // resize across 900 px does not steal focus from what is being typed. The first try is a layout
  // effect: focus is in place in the commit that draws the form.
  const settled = useRef(computer)
  function takeFocus(): void {
    if (settled.current || body.current === null) return
    const target = initialFocus?.current ?? firstControl(body.current)
    if (target === null) return
    settled.current = true
    target.focus({ preventScroll: true })
  }
  const latestTakeFocus = useRef(takeFocus)
  useLayoutEffect(() => {
    latestTakeFocus.current = takeFocus
    if (!computer) takeFocus()
  })
  useEffect(() => {
    const element = body.current
    if (settled.current || computer || element === null) return
    const watcher = new MutationObserver(() => {
      latestTakeFocus.current()
      if (settled.current) watcher.disconnect()
    })
    watcher.observe(element, { childList: true, subtree: true })
    return () => watcher.disconnect()
  }, [computer])

  return (
    <ContentArea
      as={Frame}
      ref={frame}
      owner={computer && Frame === 'main'}
      className={computer ? computerClass : 'pantalla sheet'}
      role={computer ? computerFrameRole : undefined}
      inert={computer && inert ? true : undefined}
    >
      <ContentArea
        as="div"
        ref={body}
        owner={bodyIsDialog}
        className={computer ? computerBodyClass : 'cuerpo sheet__body'}
        role={bodyIsDialog ? 'dialog' : undefined}
        aria-modal={bodyIsDialog ? true : undefined}
        aria-labelledby={bodyIsDialog ? titleId : undefined}
        aria-label={bodyIsDialog ? (titleId === undefined ? label : undefined) : undefined}
      >
        {children}
      </ContentArea>
      {aside}
    </ContentArea>
  )
}

/**
 * The pinned actions of a sheet's form: its last child, holding the errors above the main action.
 * Only a phone gets the container (`.sheet__actions`); on a computer the children render as they
 * did before, so a computer form's DOM and CSS are unchanged (ADR-0062). The form itself stays
 * mounted across 900 px; only this last row is redrawn.
 */
export function SheetActions({ children }: { children: ReactNode }) {
  if (useViewport() === 'computer') return <>{children}</>
  return <div className="sheet__actions">{children}</div>
}
