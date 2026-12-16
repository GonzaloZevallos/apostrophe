/**
 * `QuantityField` (glossary **Quantity field**): a typed quantity in a Product's Unit with a − and a +
 * beside it, Design 1:A: the typed number and the Unit's abbreviation (a muted suffix, `aria-hidden`)
 * sit between the two 44 px steps, inside one pill. It is controlled: the screen that mounts it holds
 * `text` and `checked` and takes every change through `onTextChange`. It decides nothing about a
 * quantity itself: `parseQuantityInput` reads the text, `stepQuantity` says what the steps do and
 * `quantityRefusal` says what is refused. Typing never shows a refusal; the next blur does.
 *
 * Tapping a step blurs the input first, and a blur that reformats there could undo the tap, so the
 * blur goes through `useDeferredBlur`, and both the step and the released blur read the latest
 * values from one ref, refreshed after every render, never from the render they were made in.
 * A null `unit` (no Unit to read the text in) and `readOnly` make the field fully fixed: read-only,
 * both steps off. `decreaseOnly` is the half-fixed field (a line that may only go down): the input is
 * read-only, its blur writes nothing, − steps and keeps the current `checked`, and the + is an empty
 * slot of the same size, so the row keeps its width.
 */

import { useId, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { UNIT_TEXT } from '../copy/units'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import { stepQuantity, type QuantityFloor } from '../domain/stepQuantity'
import type { Unit } from '../domain/units'
import { formatQuantityFigure, inputModeFor, parseQuantityInput } from '../format/quantity'
import FieldRefusal from './FieldRefusal'
import { useDeferredBlur } from './useDeferredBlur'

/**
 * The block class of the field's CSS (`styles/app.css`) and its tests: every class the component
 * renders is this one or an element of it (`__pill`, `__step`, `__step-empty`, `__input`, `__suffix`, `__refusal`).
 * It is one string, not an object of classes: `react/only-export-components` accepts only a constant
 * beside a component.
 */
export const QUANTITY_FIELD_CLASS = 'quantity-field'

const CLASS = {
  root: 'quantity-field',
  pill: 'quantity-field__pill',
  step: 'quantity-field__step',
  input: 'quantity-field__input',
  suffix: 'quantity-field__suffix',
  refusal: 'quantity-field__refusal',
  stepEmpty: 'quantity-field__step-empty',
} as const

/** The least width, in `ch`, the number's box takes: "0,00" fits and an empty field keeps a place to type. */
export const QUANTITY_FIELD_MIN_CH = 4

const MINUS = '−'
const PLUS = '+'

export interface QuantityFieldProps {
  unit: Unit | null
  productName: string
  text: string
  /** Whether the text has been left once (blurred): only then is a refusal shown. */
  checked: boolean
  floor: QuantityFloor
  readOnly: boolean
  /** Only − works: the input is read-only and + is an empty slot. `readOnly` and a null `unit` still fix both steps. */
  decreaseOnly?: boolean
  onTextChange: (text: string, checked: boolean) => void
  decreaseName: string
  increaseName: string
  enterKeyHint?: 'enter' | 'done' | 'next' | 'go' | 'send'
}

interface Latest {
  text: string
  checked: boolean
  unit: Unit | null
  floor: QuantityFloor
  readOnly: boolean
  decreaseOnly: boolean
  onTextChange: (text: string, checked: boolean) => void
}

export function QuantityField({
  unit,
  productName,
  text,
  checked,
  floor,
  readOnly,
  decreaseOnly = false,
  onTextChange,
  decreaseName,
  increaseName,
  enterKeyHint,
}: QuantityFieldProps) {
  const { t } = useTranslation()
  const refusalId = useId()
  const latest = useRef<Latest>({ text, checked, unit, floor, readOnly, decreaseOnly, onTextChange })
  useLayoutEffect(() => {
    latest.current = { text, checked, unit, floor, readOnly, decreaseOnly, onTextChange }
  })

  const onBlur = useDeferredBlur(() => {
    const current = latest.current
    if (current.decreaseOnly || current.readOnly || current.unit === null) return
    const parse = parseQuantityInput(current.text, current.unit)
    const accepted = quantityRefusal(parse, current.unit, current.floor) === null
    const result = accepted && parse.kind === 'value' ? formatQuantityFigure(parse.value) : current.text
    if (result === current.text && current.checked) return
    current.onTextChange(result, true)
  })

  function step(direction: 'up' | 'down') {
    const current = latest.current
    if (current.readOnly || current.unit === null || (current.decreaseOnly && direction === 'up')) return
    const stepped = stepQuantity(parseQuantityInput(current.text, current.unit), current.floor)
    const next = direction === 'up' ? stepped.up : stepped.down
    if (next !== null) current.onTextChange(formatQuantityFigure(next), current.checked)
  }

  const fixed = readOnly || unit === null
  const parse = unit === null ? null : parseQuantityInput(text, unit)
  // The buttons follow `stepQuantity` and the refusal follows `quantityRefusal`: two functions on
  // purpose. Empty and 0 are not refused for a step (+ gives 1) yet `quantityRefusal` refuses them
  // after a blur, and a step down to "0" under floor `zero` is allowed and then shows the refusal.
  const stepped = parse === null || fixed ? null : stepQuantity(parse, floor)
  const refusal = checked && !fixed && unit !== null && parse !== null ? quantityRefusal(parse, unit, floor) : null
  const name =
    unit === null
      ? t('products:quantityField.nameWithoutUnit', { product: productName })
      : t('products:quantityField.name', { product: productName, unitPluralLower: UNIT_TEXT[unit].plural() })

  return (
    <div className={CLASS.root}>
      <div className={CLASS.pill}>
        <button
          type="button"
          className={CLASS.step}
          aria-label={decreaseName}
          disabled={stepped === null || !stepped.canStepDown}
          onClick={() => {
            step('down')
          }}
        >
          <span aria-hidden="true">{MINUS}</span>
        </button>
        <input
          type="text"
          className={CLASS.input}
          style={{ width: `${Math.max(text.length, QUANTITY_FIELD_MIN_CH)}ch` }}
          aria-label={name}
          autoComplete="off"
          inputMode={unit === null ? undefined : inputModeFor(unit)}
          enterKeyHint={enterKeyHint}
          readOnly={fixed || decreaseOnly}
          value={text}
          aria-invalid={refusal === null ? undefined : true}
          aria-describedby={refusal === null ? undefined : refusalId}
          onChange={(event) => {
            onTextChange(event.target.value, false)
          }}
          onBlur={onBlur}
        />
        {unit !== null && (
          <span className={CLASS.suffix} aria-hidden="true">
            {UNIT_TEXT[unit].abbr()}
          </span>
        )}
        {decreaseOnly ? (
          <span className={CLASS.stepEmpty} aria-hidden="true" />
        ) : (
          <button
            type="button"
            className={CLASS.step}
            aria-label={increaseName}
            disabled={stepped === null || !stepped.canStepUp}
            onClick={() => {
              step('up')
            }}
          >
            <span aria-hidden="true">{PLUS}</span>
          </button>
        )}
      </div>
      {refusal !== null && (
        <div className={CLASS.refusal}>
          <FieldRefusal id={refusalId}>{refusal}</FieldRefusal>
        </div>
      )}
    </div>
  )
}
