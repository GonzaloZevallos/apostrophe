/**
 * The shared date field: a row with the label and the day ("Today dd/mm", dd/mm or dd/mm/aaaa) and, below
 * it, the field's error. A transparent native date input covers the whole row, so a tap anywhere opens the
 * device's own picker; the label stays its accessible name. `onChange` is called only with a day the field
 * accepts: a real one inside `min` and `max`, or `''` with `allowEmpty`.
 *
 * A computer reports unfinished values while a date is typed (`0002-…`, `0020-…`, then `2026-…`), so
 * anything not accepted is held as a draft in the native input, which would otherwise be wiped, and is
 * settled when the field is left. The text is always the caller's `value`.
 */

import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { chipDate, isIsoDate } from '../format/dates'
import FieldRefusal from './FieldRefusal'

interface Props {
  /** The day shown, as an ISO date, or `''` for none. */
  value: string
  /** The business's today, as an ISO date: it only decides the text, never a limit. */
  today: string
  label: string
  onChange: (iso: string) => void
  min?: string
  max?: string
  required?: boolean
  allowEmpty?: boolean
  disabled?: boolean
  /** The id of a text that describes the field. */
  describedBy?: string
  error?: string
  /** Called, instead of `onChange`, with the side of the limits a real day falls on. */
  onRefused?: (reason: 'past' | 'future') => void
}

/** Why `iso`, a real day, is outside the limits, or `null` when it is inside them. */
function outside(iso: string, min: string | undefined, max: string | undefined): 'past' | 'future' | null {
  if (min !== undefined && iso < min) return 'past'
  if (max !== undefined && iso > max) return 'future'
  return null
}

/** What the field holds apart from `value`: the unaccepted text of the input, and the day it reported as
 * refused while the caller may still be showing why. A new `value` drops both. */
interface Held {
  value: string
  draft: string | null
  refused: string | null
}

export default function DateRow(props: Props) {
  const { value, today, label, onChange, min, max, required, allowEmpty, disabled, describedBy, error, onRefused } =
    props
  const { t } = useTranslation()
  const id = useId()
  const valueId = useId()
  const errorId = useId()
  const [held, setHeld] = useState<Held>({ value, draft: null, refused: null })
  if (held.value !== value) setHeld({ value, draft: null, refused: null })
  const { draft, refused } = held

  const reasonFor = (iso: string) => (isIsoDate(iso) ? outside(iso, min, max) : null)
  const accepts = (iso: string) => (iso === '' ? allowEmpty === true : isIsoDate(iso) && reasonFor(iso) === null)

  function change(input: HTMLInputElement) {
    const next = input.value
    // `''` with `badInput` is a date still being typed, never an emptied field.
    if (accepts(next) && !input.validity.badInput) {
      setHeld({ value, draft: null, refused: null })
      onChange(next)
      return
    }
    const reason = reasonFor(next)
    // A year under 1000 is one still being typed: it is judged when the field is left.
    const report = onRefused !== undefined && reason !== null && Number(next.slice(0, 4)) >= 1000
    setHeld({ value, draft: next, refused: report ? next : refused })
    if (report) onRefused(reason)
  }

  function leave(input: HTMLInputElement) {
    const reason = draft === null ? null : reasonFor(draft)
    // The refused day stays, so the browser's own `min`/`max` check blocks Save and Enter.
    if (draft !== null && reason !== null && onRefused !== undefined) {
      if (draft !== refused) {
        setHeld({ value, draft, refused: draft })
        onRefused(reason)
      }
      return
    }
    // Written here, not left to React: with `value` `''` it sees no difference from a half-typed date.
    input.value = value
    if (draft === null) return
    setHeld({ value, draft: null, refused: null })
    if (refused !== null && accepts(value)) onChange(value)
  }

  const description = [value !== '' && valueId, describedBy, error !== undefined && errorId].filter(Boolean).join(' ')
  return (
    <div className="campo">
      <div className="date-row">
        <label className="date-row__label" htmlFor={id}>
          {label}
        </label>
        {value !== '' && (
          <span id={valueId} className="date-row__value">
            {chipDate(value, today, t)}
          </span>
        )}
        <input
          id={id}
          className="date-row__input"
          type="date"
          min={min}
          max={max}
          required={required}
          disabled={disabled}
          autoComplete="off"
          aria-describedby={description || undefined}
          aria-invalid={error !== undefined || undefined}
          value={draft ?? value}
          onChange={(event) => change(event.target)}
          onBlur={(event) => leave(event.target)}
        />
      </div>
      {error !== undefined && <FieldRefusal id={errorId}>{error}</FieldRefusal>}
    </div>
  )
}
