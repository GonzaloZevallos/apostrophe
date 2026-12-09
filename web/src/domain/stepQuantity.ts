/**
 * The one-unit step of the stock quantity field. Pure: it takes the origin and what the field
 * parsed to, and says what up and down would give and whether each is allowed. A step is one
 * whole unit (`ONE_UNIT`); the result is never zero and always a safe integer.
 */

import { ONE_UNIT, quantityFromHundredths, type Hundredths, type QuantityParse } from './stockUnit'

/** The origins of a stock entry. Kept equal to the API's `Origin` (the test checks it) without
 * importing from `api/`. */
export type StockOrigin = 'purchase' | 'harvest' | 'opening_stock' | 'adjustment'

/** `up` and `down` are the value a step would give; a disabled step gives the value unchanged, or
 * `null` when there is no value (an invalid text, or the disabled down step of an empty field). */
export type QuantityStep = {
  up: Hundredths | null
  down: Hundredths | null
  canStepUp: boolean
  canStepDown: boolean
}

const NO_STEP: QuantityStep = { up: null, down: null, canStepUp: false, canStepDown: false }

/** `value` moved by `delta`; landing exactly on zero skips over it to the one unit on the far side. */
function moved(value: Hundredths, delta: number): Hundredths | null {
  const next = value + delta
  return quantityFromHundredths(next === 0 ? Math.sign(delta) * ONE_UNIT : next)
}

export function stepQuantity(origin: StockOrigin, parsed: QuantityParse): QuantityStep {
  const isAdjustment = origin === 'adjustment'
  if (parsed.kind === 'invalid') return NO_STEP
  if (parsed.kind === 'empty') {
    return {
      up: ONE_UNIT,
      down: isAdjustment ? quantityFromHundredths(-ONE_UNIT) : null,
      canStepUp: true,
      canStepDown: isAdjustment,
    }
  }
  const { value } = parsed
  if (!isAdjustment && value <= 0) return NO_STEP
  const up = moved(value, ONE_UNIT)
  const downStep = moved(value, -ONE_UNIT)
  const down = downStep !== null && (isAdjustment || downStep > 0) ? downStep : null
  return { up: up ?? value, down: down ?? value, canStepUp: up !== null, canStepDown: down !== null }
}
