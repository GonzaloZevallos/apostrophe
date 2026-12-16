/**
 * `useQuantityText`: what every quantity field shares, the reading of its typed text. It parses the
 * text in the Unit (`parseQuantityInput`), says what is refused (`quantityRefusal`, only for a
 * checked text), names the soft keyboard (`inputModeFor`), builds the `aria-invalid` and
 * `aria-describedby` of the input, and owns the blur that reformats an accepted figure
 * (`formatQuantityFigure`) and checks the field. The component keeps its markup and its steps.
 *
 * Two notions of "not editable by blur" exist, as `QuantityField` has had them:
 * - `fixed`: the field is fully fixed (read-only). The blur writes nothing and no refusal shows.
 * - `keepText`: the text is kept as it is (a `decreaseOnly` line). The blur writes nothing, but a
 *   checked text that is refused still shows its refusal.
 * A null `unit` counts as fixed for both: it never assumes a Unit, so there is no input mode, no
 * refusal and nothing to write.
 *
 * The blur goes through `useDeferredBlur`, and it and the steps read the latest values from one ref,
 * refreshed after every render (a `useLayoutEffect` declared before the `useDeferredBlur` call, so
 * the callback `useDeferredBlur` stores is never behind), never from the render they were made in.
 * `read()` is that ref's current snapshot, for the component's steps.
 */

import { useId, useLayoutEffect, useRef } from 'react'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import type { QuantityFloor } from '../domain/stepQuantity'
import type { Unit } from '../domain/units'
import {
  formatQuantityFigure,
  inputModeFor,
  parseQuantityInput,
  type QuantityParse,
} from '../format/quantity'
import { useDeferredBlur } from './useDeferredBlur'

export interface QuantityTextInput {
  unit: Unit | null
  text: string
  /** Whether the text has been left once (blurred): only then is a refusal shown. */
  checked: boolean
  floor: QuantityFloor
  fixed: boolean
  keepText?: boolean
  onTextChange: (text: string, checked: boolean) => void
}

export interface QuantityTextSnapshot {
  text: string
  checked: boolean
  unit: Unit | null
  floor: QuantityFloor
  fixed: boolean
  keepText: boolean
  onTextChange: (text: string, checked: boolean) => void
}

export interface QuantityText {
  onBlur: () => void
  read: () => QuantityTextSnapshot
  parse: QuantityParse | null
  refusal: string | null
  inputMode: 'numeric' | 'decimal' | undefined
  ariaInvalid: true | undefined
  ariaDescribedBy: string | undefined
  refusalId: string
}

export function useQuantityText({
  unit,
  text,
  checked,
  floor,
  fixed,
  keepText = false,
  onTextChange,
}: QuantityTextInput): QuantityText {
  const refusalId = useId()
  const latest = useRef<QuantityTextSnapshot>({ text, checked, unit, floor, fixed, keepText, onTextChange })
  useLayoutEffect(() => {
    latest.current = { text, checked, unit, floor, fixed, keepText, onTextChange }
  })

  const onBlur = useDeferredBlur(() => {
    const current = latest.current
    if (current.fixed || current.keepText || current.unit === null) return
    const parsed = parseQuantityInput(current.text, current.unit)
    const accepted = quantityRefusal(parsed, current.unit, current.floor) === null
    const result = accepted && parsed.kind === 'value' ? formatQuantityFigure(parsed.value) : current.text
    if (result === current.text && current.checked) return
    current.onTextChange(result, true)
  })

  const parse = unit === null ? null : parseQuantityInput(text, unit)
  const refusal =
    checked && !fixed && unit !== null && parse !== null ? quantityRefusal(parse, unit, floor) : null

  return {
    onBlur,
    read: () => latest.current,
    parse,
    refusal,
    inputMode: unit === null ? undefined : inputModeFor(unit),
    ariaInvalid: refusal === null ? undefined : true,
    ariaDescribedBy: refusal === null ? undefined : refusalId,
    refusalId,
  }
}
