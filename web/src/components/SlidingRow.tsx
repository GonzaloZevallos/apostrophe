/**
 * The shared phone list row that slides left to reveal its actions (`docs/product/sliding-row.md`),
 * holding a strip for the phone's Back gesture, the content and the actions group, in that order.
 * The movement is still the browser's own scroll, laid out by `SlidingRow.css`: native listeners
 * only decide which row is open, one in the whole page. It is neutral about what it holds and has no text of its own. It never asks for the
 * viewport: a caller that mounts it does so in its phone branch.
 */

import { type ReactElement, type ReactNode, useEffect, useRef } from 'react'
import './SlidingRow.css'

/** The class every action wears. */
export const SLIDING_ROW_ACTION_CLASS = 'sliding-row__action'

/** The marker of a list row: this row always carries it, and a row that does not slide may too. */
export const LIST_ROW_ATTRIBUTE = 'data-list-row'

interface SlidingRowProps {
  /** The row's content, which holds its own link. */
  children: ReactNode
  /** In order, the last at the right end. The caller gives each one a stable `key` and the class
   * `SLIDING_ROW_ACTION_CLASS`: the row draws them as they are. */
  actions: readonly [ReactElement, ...ReactElement[]]
}

/** The one open row of the page. */
interface HeldRow {
  row: HTMLElement
  close: () => void
}

/** A finger that went down while a row was held, until it lifts or the browser takes it over. */
interface Press {
  held: HeldRow
  /** The marked row it landed on, if any. */
  row: Element | null
}

let held: HeldRow | null = null
let press: Press | null = null
/** The marked row whose next click is consumed. */
let swallow: Element | null = null
let listening = false

const markedRow = (target: EventTarget | null) =>
  target instanceof Element ? target.closest(`[${LIST_ROW_ATTRIBUTE}]`) : null

/** Keeps the one set of `document` listeners while there is a held row, a press or a swallow. */
function syncDocumentListeners() {
  const needed = held !== null || press !== null || swallow !== null
  if (needed === listening) return
  listening = needed
  const change = needed ? 'addEventListener' : 'removeEventListener'
  document[change]('pointerdown', onPressStart, true)
  document[change]('pointerup', onPressEnd, true)
  document[change]('pointercancel', onPressCancel, true)
  document[change]('click', onClick, true)
  document[change]('keydown', onKeyDown, true)
}

function onPressStart(event: PointerEvent) {
  if (!event.isPrimary) return
  swallow = null
  press = null
  if (held && held.row.scrollLeft <= 0) held = null
  if (held) press = { held, row: markedRow(event.target) }
  syncDocumentListeners()
}

/** A lift is the tap: iOS Safari sends no click for plain areas. */
function onPressEnd(event: PointerEvent) {
  if (!event.isPrimary) return
  const taken = press
  press = null
  if (taken) {
    swallow = taken.row
    if (taken.held === held) held.close()
  }
  syncDocumentListeners()
}

function onPressCancel(event: PointerEvent) {
  if (!event.isPrimary) return
  press = null
  syncDocumentListeners()
}

/** A `detail` of 0 is a click from the keyboard or a screen reader: it is left alone. */
function onClick(event: MouseEvent) {
  const armed = swallow
  swallow = null
  if (event.detail !== 0 && armed && markedRow(event.target) === armed) {
    event.preventDefault()
    event.stopPropagation()
  }
  syncDocumentListeners()
}

function onKeyDown() {
  swallow = null
  syncDocumentListeners()
}

function release(row: Element) {
  if (held?.row === row) held = null
  syncDocumentListeners()
}

/** The row's own listeners, and what undoes them. */
function watchRow(row: HTMLElement): () => void {
  /** Set while this row is on its way back to 0, so its own scroll does not mark it open again. */
  let closing = false

  function close() {
    release(row)
    if (row.scrollLeft > 0) closing = true
    row.scrollLeft = 0
  }
  const own: HeldRow = { row, close }

  function onPointerDown() {
    closing = false
  }

  function onScroll() {
    if (row.scrollLeft <= 0) {
      closing = false
      release(row)
    } else if (!closing && held !== own) {
      held?.close()
      held = own
      syncDocumentListeners()
    }
  }

  row.addEventListener('pointerdown', onPointerDown, true)
  row.addEventListener('scroll', onScroll)
  return () => {
    row.removeEventListener('pointerdown', onPointerDown, true)
    row.removeEventListener('scroll', onScroll)
    release(row)
  }
}

export default function SlidingRow({ children, actions }: SlidingRowProps) {
  const rowRef = useRef<HTMLDivElement>(null)

  useEffect(() => (rowRef.current ? watchRow(rowRef.current) : undefined), [])

  return (
    <div ref={rowRef} className="sliding-row" {...{ [LIST_ROW_ATTRIBUTE]: '' }}>
      <div className="sliding-row__strip" />
      <div className="sliding-row__content">{children}</div>
      <div className="sliding-row__actions">{actions}</div>
    </div>
  )
}
