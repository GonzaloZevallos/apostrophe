/**
 * `QuantityInput`: a quantity field with no steps, for a form that only types a quantity (a label, the
 * input, the Unit's abbreviation beside it and the refusal under it). It is controlled like
 * `QuantityField`: the screen holds `text` and `checked` and takes every change through `onTextChange`,
 * and `useQuantityText` reads the text, names the keyboard, builds the aria attributes and owns the blur
 * that reformats an accepted figure and checks the field. Typing never shows a refusal; the next blur does.
 *
 * The label holds only its text, so the input's accessible name is exactly the label: the abbreviation is
 * `aria-hidden` and the refusal is reached through `aria-describedby`. A null `unit` never assumes a Unit:
 * the input is read-only with no suffix, no input mode and no refusal.
 */

import { useId } from 'react'
import { UNIT_TEXT } from '../copy/units'
import type { QuantityFloor } from '../domain/stepQuantity'
import type { Unit } from '../domain/units'
import FieldRefusal from './FieldRefusal'
import { useQuantityText } from './useQuantityText'

export interface QuantityInputProps {
  label: string
  unit: Unit | null
  text: string
  /** Whether the text has been left once (blurred): only then is a refusal shown. */
  checked: boolean
  floor: QuantityFloor
  onTextChange: (text: string, checked: boolean) => void
}

export function QuantityInput({ label, unit, text, checked, floor, onTextChange }: QuantityInputProps) {
  const inputId = useId()
  const quantity = useQuantityText({ unit, text, checked, floor, fixed: false, onTextChange })

  return (
    <div className="campo">
      <label className="campo__rotulo" htmlFor={inputId}>
        {label}
      </label>
      <div className="quantity-input__row">
        <input
          type="text"
          id={inputId}
          className="campo__input"
          autoComplete="off"
          inputMode={quantity.inputMode}
          readOnly={unit === null}
          value={text}
          aria-invalid={quantity.ariaInvalid}
          aria-describedby={quantity.ariaDescribedBy}
          onChange={(event) => {
            onTextChange(event.target.value, false)
          }}
          onBlur={quantity.onBlur}
        />
        {unit !== null && (
          <span className="quantity-field__suffix" aria-hidden="true">
            {UNIT_TEXT[unit].abbr()}
          </span>
        )}
      </div>
      {quantity.refusal !== null && <FieldRefusal id={quantity.refusalId}>{quantity.refusal}</FieldRefusal>}
    </div>
  )
}
