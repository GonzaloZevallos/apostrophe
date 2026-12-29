/**
 * Today's catalog message, shown as a preview button or edited as a text field in the same place.
 * Controlled: the parent owns the draft and the editing state, and no copy of the text is kept here.
 * Every child shares one grid cell with invisible sizers, so the field grows with its text without
 * being measured (`.catalog-message` in `app.css`).
 */

import { useId, useRef, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { telegramPreview } from '../screens/telegramPreview'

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
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const messageId = useId()
  const text = draft ?? plain ?? ''
  const bold = (marked === null ? [] : telegramPreview(marked)).map((segment, index) =>
    segment.bold ? <strong key={index}>{segment.text}</strong> : segment.text,
  )

  // iOS opens the keyboard only for a focus made during the tap, so the field is mounted at once.
  function openField() {
    flushSync(() => onEditingChange(true))
    fieldRef.current?.focus()
    fieldRef.current?.setSelectionRange(0, 0)
  }

  return (
    <div className="catalog-message" data-text={text}>
      {editing || draft !== null ? (
        <>
          <textarea
            ref={fieldRef}
            className="catalog-message__field"
            rows={1}
            autoComplete="off"
            aria-labelledby={labelId}
            value={text}
            onChange={(event) => onChange(event.target.value)}
            onFocus={() => onEditingChange(true)}
            onBlur={() => onEditingChange(false)}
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
    </div>
  )
}
