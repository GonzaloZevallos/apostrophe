/**
 * Today's catalog message, shown as a preview button or edited as a text field in the same place.
 * The field opens with the caret where the preview was tapped, and that line is brought above the
 * keyboard once, if the visible area shrinks before anything is typed.
 * Controlled: the parent owns the draft and the editing state, and no copy of the text is kept here.
 * Every child shares one grid cell with invisible sizers, so the field grows with its text without
 * being measured (`.catalog-message` in `app.css`).
 */

import { useEffect, useId, useRef, type MouseEvent, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { telegramPreview } from '../screens/telegramPreview'
import { caretOffset } from './caretOffset'

/** The browser's caret position under a point, through whichever of the two calls it has. */
function spotAt(x: number, y: number): [Node, number] | null {
  if (typeof document.caretPositionFromPoint === 'function') {
    const position = document.caretPositionFromPoint(x, y)
    return position === null ? null : [position.offsetNode, position.offset]
  }
  if (typeof document.caretRangeFromPoint === 'function') {
    const range = document.caretRangeFromPoint(x, y)
    return range === null ? null : [range.startContainer, range.startOffset]
  }
  return null
}

/** The offset in the text under a point of the preview, or 0 when the browser reports none. */
function tappedOffset(preview: HTMLElement, x: number, y: number): number {
  // The preview's `user-select: none` can hide the spot from the browser.
  preview.style.setProperty('user-select', 'text')
  preview.style.setProperty('-webkit-user-select', 'text')
  try {
    const spot = spotAt(x, y)
    return spot === null ? 0 : caretOffset(preview, ...spot)
  } finally {
    preview.style.removeProperty('user-select')
    preview.style.removeProperty('-webkit-user-select')
  }
}

export interface CatalogMessageProps {
  /** The server's text with its bold markers: what the preview draws. */
  marked: string | null
  /** The same text without markers: what the field opens with. */
  plain: string | null
  /** The edit, or `null` when there is none. An empty string is an edit. */
  draft: string | null
  editing: boolean
  onEditingChange: (editing: boolean) => void
  onChange: (draft: string) => void
  /** Reaches the preview button only: disabling an open field would drop focus and close the keyboard. */
  disabled: boolean
  /** The id of the element that names both the preview and the field. */
  labelId: string
  previewRef?: Ref<HTMLButtonElement>
}

/**
 * Brings `marker`, which sits at the tapped point, to the middle of the screen the first time the
 * visible area is smaller than now, as when the keyboard opens. The returned function stops watching.
 */
function scrollOnFirstShrink(marker: HTMLElement, viewport: VisualViewport): () => void {
  const openedAt = viewport.height
  const stop = () => viewport.removeEventListener('resize', onResize)
  function onResize() {
    if (viewport.height >= openedAt) return
    stop()
    // `center`, not `nearest`: iOS shrinks only the visual viewport, so a covered line passes for visible.
    marker.scrollIntoView({ block: 'center' })
  }
  viewport.addEventListener('resize', onResize)
  return stop
}

export default function CatalogMessage({
  marked,
  plain,
  draft,
  editing,
  onEditingChange,
  onChange,
  disabled,
  labelId,
  previewRef,
}: CatalogMessageProps) {
  const messageRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  // A textarea gives no rectangle for its caret, so this keeps the height of the tap.
  const markerRef = useRef<HTMLSpanElement>(null)
  // Stops watching for the keyboard; does nothing when nothing is watched.
  const stopRef = useRef<() => void>(() => undefined)
  const messageId = useId()
  const open = editing || draft !== null

  // Nothing watches past the open field, however it goes: closed by the screen, or unmounted.
  useEffect(() => {
    if (!open) return
    return () => stopRef.current()
  }, [open])

  const text = draft ?? plain ?? ''
  const bold = (marked === null ? [] : telegramPreview(marked)).map((segment, index) =>
    segment.bold ? <strong key={index}>{segment.text}</strong> : segment.text,
  )

  // iOS opens the keyboard only for a focus made during the tap, so the field is mounted at once.
  function openField(event: MouseEvent<HTMLButtonElement>) {
    // A click made from a keyboard has no `detail`, and no spot on the screen.
    const pointer = event.detail !== 0
    const offset = pointer ? tappedOffset(event.currentTarget, event.clientX, event.clientY) : 0
    const message = messageRef.current
    const marker = markerRef.current
    stopRef.current()
    if (pointer && message && marker && window.visualViewport) {
      marker.style.top = `${event.clientY - message.getBoundingClientRect().top}px`
      stopRef.current = scrollOnFirstShrink(marker, window.visualViewport)
    }
    flushSync(() => onEditingChange(true))
    fieldRef.current?.focus({ preventScroll: true })
    fieldRef.current?.setSelectionRange(offset, offset)
  }

  return (
    <div ref={messageRef} className="catalog-message" data-text={text} style={{ position: 'relative' }}>
      {open ? (
        <>
          <textarea
            ref={fieldRef}
            className="catalog-message__field"
            rows={1}
            autoComplete="off"
            aria-labelledby={labelId}
            value={text}
            onChange={(event) => {
              stopRef.current()
              onChange(event.target.value)
            }}
            onFocus={() => onEditingChange(true)}
            onBlur={() => {
              stopRef.current()
              onEditingChange(false)
            }}
          />
          {draft === null && (
            <div className="catalog-message__sizer" aria-hidden="true">
              {bold}
            </div>
          )}
        </>
      ) : (
        <button
          ref={previewRef}
          type="button"
          className="catalog-message__preview"
          aria-labelledby={labelId}
          aria-describedby={messageId}
          disabled={disabled}
          onClick={openField}
        >
          <span id={messageId}>{bold}</span>
        </button>
      )}
      <span ref={markerRef} aria-hidden="true" style={{ position: 'absolute' }} />
    </div>
  )
}
