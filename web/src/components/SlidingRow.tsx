/**
 * The shared phone list row that slides left to reveal its actions (`docs/product/sliding-row.md`),
 * holding a strip for the phone's Back gesture, the content and the actions group, in that order.
 * The movement is still the browser's own scroll, laid out by `SlidingRow.css`: native listeners
 * decide which row is open, one in the whole page, and move a row only to close it or to open it
 * when an action takes focus. It is neutral about what it holds and has no
 * text of its own. It never asks for the viewport: a caller that mounts it does so in its phone
 * branch.
 */

import { type ReactElement, type ReactNode, useEffect, useRef } from 'react'
import './SlidingRow.css'
import { FULL_SLIDE_ATTRIBUTE, isOnRow, watchFullSlide } from './slidingRowFullSlide'

/** The class every action wears. */
export const SLIDING_ROW_ACTION_CLASS = 'sliding-row__action'

/** The marker of a list row: this row always carries it, and a row that does not slide may too. */
export const LIST_ROW_ATTRIBUTE = 'data-list-row'

/**
 * `actions`: in order, the last at the right end. The caller gives each one a stable `key` and the
 * class `SLIDING_ROW_ACTION_CLASS`: the row draws them as they are.
 *
 * `fullSlide`: sliding the row past 60 % of its width and letting go runs its one action and closes
 * it. The action's element is itself the `<a>` or `<button>`. The click is synthetic, so an action
 * that needs user activation (share, clipboard, a new window) must be proved on a real phone before
 * it uses the option.
 */
type SlidingRowProps = {
  /** The row's content, which holds its own link. */
  children: ReactNode
} & (
  | { actions: readonly [ReactElement]; fullSlide?: boolean }
  | { actions: readonly [ReactElement, ...ReactElement[]]; fullSlide?: false }
)

/** On the row from a full slide's run until it is touched again or an action takes focus: its
 * marker is no snap target then (`SlidingRow.css`), so the row reaches 0 and stays. Reaching 0 does
 * not end it: with no smooth scroll the row is there before the browser snaps the gesture. */
const CLOSING_ATTRIBUTE = 'data-full-slide-closing'

/** The one open row of the page. */
interface HeldRow {
  row: HTMLElement
  actions: HTMLElement
  close: () => void
}

/** A finger that went down while a row was held, until it lifts or the browser takes it over. */
interface Press {
  held: HeldRow
  /** The marked row it landed on, if any. */
  row: Element | null
  /** A press on the held row's actions is left to the action's own click. */
  onActions: boolean
}

let held: HeldRow | null = null
/** Set while the held row was opened by an action taking focus, until a press or its closing. */
let heldByFocus = false
let press: Press | null = null
/** The row whose actions took the last press, until its click or whatever ends it. The focus that
 * press causes, which a finger brings after its lift, neither opens, closes nor holds that row. */
let pressedActions: HeldRow | null = null
/** The marked row whose next click is consumed. */
let swallow: Element | null = null
let listening = false
/** The element that still had the focus when it sent a `focusout`: the window took it, and the
 * browser brings it back with a `focusin` from nowhere. */
let leftWithWindow: Element | null = null

const markedRow = (target: EventTarget | null) =>
  target instanceof Element ? target.closest(`[${LIST_ROW_ATTRIBUTE}]`) : null

/** Whether `target` is in the row's actions, by the DOM: a portal's content is not. */
const inActions = (row: HeldRow, target: EventTarget | null): target is Element =>
  target instanceof Element && row.actions.contains(target)

const isHeldByFocus = (row: HeldRow) => heldByFocus && inActions(row, document.activeElement)

function rememberWindowBlur(event: FocusEvent) {
  leftWithWindow = event.target === document.activeElement ? document.activeElement : null
}

/** Whether this `focusin` is the window giving the focus back. Each event is heard twice, on the
 * `document` and on the actions, so a match is left in place. */
function returnsWithWindow(event: FocusEvent): boolean {
  if (event.target === leftWithWindow && event.relatedTarget === null) return true
  leftWithWindow = null
  return false
}

function isUnavailable(target: Element, actions: HTMLElement): boolean {
  const unavailable = target.closest(':disabled, [aria-disabled="true"]')
  return unavailable !== null && actions.contains(unavailable)
}

/** Adds or removes one capture listener of `document`. */
function listen<K extends keyof DocumentEventMap>(on: boolean, type: K, listener: (event: DocumentEventMap[K]) => void) {
  if (on) document.addEventListener(type, listener, true)
  else document.removeEventListener(type, listener, true)
}

/** Keeps the one set of `document` listeners while there is a held row, a pending press or a swallow. */
function syncDocumentListeners() {
  const needed = held !== null || press !== null || pressedActions !== null || swallow !== null
  if (needed === listening) return
  listening = needed
  listen(needed, 'pointerdown', onPressStart)
  listen(needed, 'pointerup', onPressEnd)
  listen(needed, 'pointercancel', onPressCancel)
  listen(needed, 'click', onClick)
  listen(needed, 'keydown', onKeyDown)
  listen(needed, 'scroll', onPageScroll)
  listen(needed, 'focusin', onFocusLands)
  listen(needed, 'focusout', rememberWindowBlur)
}

function onPressStart(event: PointerEvent) {
  if (!event.isPrimary) return
  swallow = null
  press = null
  pressedActions = null
  if (held && held.row.scrollLeft <= 0 && !isHeldByFocus(held)) held = null
  if (held) press = { held, row: markedRow(event.target), onActions: inActions(held, event.target) }
  heldByFocus = false
  syncDocumentListeners()
}

/** A lift is the tap: iOS Safari sends no click for plain areas. */
function onPressEnd(event: PointerEvent) {
  if (!event.isPrimary) return
  const taken = press
  press = null
  if (taken && !taken.onActions) {
    swallow = taken.row
    if (taken.held === held) held.close()
  }
  syncDocumentListeners()
}

function onPressCancel(event: PointerEvent) {
  if (!event.isPrimary) return
  press = null
  pressedActions = null
  syncDocumentListeners()
}

/** A `detail` of 0 is a click from the keyboard or a screen reader: it is left alone. */
function onClick(event: MouseEvent) {
  const armed = swallow
  swallow = null
  pressedActions = null
  if (event.detail !== 0) {
    if (armed && markedRow(event.target) === armed) {
      event.preventDefault()
      event.stopPropagation()
    } else if (held && inActions(held, event.target) && !isUnavailable(event.target, held.actions)) {
      held.close()
    }
  }
  syncDocumentListeners()
}

function onKeyDown() {
  swallow = null
  pressedActions = null
  syncDocumentListeners()
}

/** A scroll of whatever holds the open row, the page included; a row's own scroll is not one. */
function onPageScroll(event: Event) {
  if (!held || isHeldByFocus(held)) return
  if (event.target instanceof Node && event.target !== held.row && event.target.contains(held.row)) {
    held.close()
  }
}

/** Focus that lands outside the held row's actions closes it, even if nothing said it left them. */
function onFocusLands(event: FocusEvent) {
  if (returnsWithWindow(event)) return
  if (held && held !== pressedActions && !inActions(held, event.target)) held.close()
}

/** Clears what an unmounting row owns. */
function forget(own: HeldRow) {
  if (press && (press.row === own.row || (press.row === null && press.held === own))) press = null
  if (swallow === own.row) swallow = null
  if (pressedActions === own) pressedActions = null
  release(own.row)
}

function release(row: Element) {
  if (held?.row === row) {
    held = null
    heldByFocus = false
  }
  syncDocumentListeners()
}

/** The row's own listeners, and what undoes them. */
function watchRow(row: HTMLElement, actions: HTMLElement, withFullSlide: boolean): () => void {
  /** Set while this row is on its way back to 0, so its own scroll does not mark it open again. */
  let closing = false

  function close() {
    release(row)
    if (row.scrollLeft > 0) closing = true
    row.scrollLeft = 0
  }
  const own: HeldRow = { row, actions, close }
  /** Kept from the touch events: the browser sends `pointercancel` when it takes the pan, with the
   * finger still down, and `targetTouches` misses a finger on another child of the row. */
  let fingerOnRow = false

  /** The action a release may run: the one the group holds now, while the tap could run it. */
  function availableAction() {
    const action = actions.lastElementChild
    return action instanceof HTMLElement && action.matches('a, button') && !isUnavailable(action, actions) ? action : null
  }
  const fullSlide = withFullSlide ? watchFullSlide(row, availableAction) : null

  /** `data-slid` takes the content's fill away (`SlidingRow.css`). It is written on the element,
   * not through React, which owns `className` and would re-render during a scroll. */
  function markSlid() {
    const marked = row.hasAttribute('data-slid')
    const slid = row.scrollLeft !== 0 || (marked && fingerOnRow)
    if (slid !== marked) row.toggleAttribute('data-slid', slid)
  }

  function noteFingerOnRow(event: TouchEvent) {
    fingerOnRow = [...event.touches].some((touch) => isOnRow(row, touch))
  }

  function onTouchStart(event: TouchEvent) {
    noteFingerOnRow(event)
    fullSlide?.start(event)
  }

  /** The click has a `detail` of 0, which `onClick` leaves alone, so the row is closed here. */
  function run(action: HTMLElement) {
    row.setAttribute(CLOSING_ATTRIBUTE, '')
    action.click()
    close()
  }

  function onTouchOver(event: TouchEvent) {
    noteFingerOnRow(event)
    markSlid()
  }

  function onTouchEnd(event: TouchEvent) {
    onTouchOver(event)
    const action = fullSlide?.end(fingerOnRow)
    if (action) run(action)
  }

  function onTouchCancel(event: TouchEvent) {
    onTouchOver(event)
    fullSlide?.cancel()
  }

  /** The row is the person's again: touched, or one of its actions focused. */
  function stopClosing() {
    closing = false
    row.removeAttribute(CLOSING_ATTRIBUTE)
  }

  function onPointerDown(event: PointerEvent) {
    stopClosing()
    if (event.isPrimary && inActions(own, event.target)) {
      pressedActions = own
      syncDocumentListeners()
    }
  }

  function onScroll() {
    markSlid()
    fullSlide?.scroll()
    if (row.scrollLeft <= 0) {
      closing = false
      if (!isHeldByFocus(own)) release(row)
    } else if (!closing && held !== own) {
      held?.close()
      held = own
      syncDocumentListeners()
    }
  }

  function onFocusIn(event: FocusEvent) {
    if (returnsWithWindow(event) || pressedActions === own) return
    stopClosing()
    if (held !== own) held?.close()
    held = own
    heldByFocus = true
    syncDocumentListeners()
    // With the option the group is as wide as the row: the open row rests at the action's width.
    row.scrollLeft = fullSlide
      ? (actions.lastElementChild?.getBoundingClientRect().width ?? 0)
      : row.scrollWidth - row.clientWidth
  }

  function onFocusOut(event: FocusEvent) {
    rememberWindowBlur(event)
    if (pressedActions === own) return
    const { relatedTarget } = event
    if (inActions(own, relatedTarget)) return
    if (relatedTarget) return close()
    const left = event.target as Element
    // A removed or disabled action may send this too, and that alone closes nothing. They are told
    // apart once React has committed: a microtask, which has no delay, is not a timer.
    queueMicrotask(() => {
      if (left.isConnected && !left.matches(':disabled') && !actions.contains(document.activeElement)) close()
    })
  }

  actions.addEventListener('focusin', onFocusIn, true)
  actions.addEventListener('focusout', onFocusOut, true)
  row.addEventListener('pointerdown', onPointerDown, true)
  row.addEventListener('scroll', onScroll)
  row.addEventListener('touchstart', onTouchStart, { passive: true })
  row.addEventListener('touchend', onTouchEnd, { passive: true })
  row.addEventListener('touchcancel', onTouchCancel, { passive: true })
  return () => {
    actions.removeEventListener('focusin', onFocusIn, true)
    actions.removeEventListener('focusout', onFocusOut, true)
    row.removeEventListener('pointerdown', onPointerDown, true)
    row.removeEventListener('scroll', onScroll)
    row.removeEventListener('touchstart', onTouchStart)
    row.removeEventListener('touchend', onTouchEnd)
    row.removeEventListener('touchcancel', onTouchCancel)
    row.removeAttribute(FULL_SLIDE_ATTRIBUTE)
    row.removeAttribute(CLOSING_ATTRIBUTE)
    forget(own)
  }
}

export default function SlidingRow({ children, actions, fullSlide = false }: SlidingRowProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!rowRef.current || !actionsRef.current) return
    return watchRow(rowRef.current, actionsRef.current, fullSlide)
  }, [fullSlide])

  return (
    <div ref={rowRef} className="sliding-row" {...{ [LIST_ROW_ATTRIBUTE]: '' }}>
      <div className="sliding-row__strip" />
      <div className="sliding-row__content">{children}</div>
      <div ref={actionsRef} className="sliding-row__actions">
        {fullSlide && <span className="sliding-row__marker" aria-hidden="true" />}
        {actions}
      </div>
    </div>
  )
}
