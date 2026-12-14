/**
 * The one-unit step of a quantity field. Pure: it takes what the field parsed to (`format/quantity`'s
 * `parseQuantityInput`) and the floor the form allows, and says what up and down would give and whether
 * each is allowed. A step is exactly one whole unit (`ONE_UNIT`, 100 hundredths) for every Unit, keeps
 * the typed decimals, never rounds and never clamps: a step that would pass the floor is disabled.
 */

import type { QuantityParse } from '../format/quantity'
import { ONE_UNIT, safeHundredths, type Hundredths } from './stockUnit'

/** `zero`: the form takes nothing below 0; `none`: it takes a negative (a stock Adjustment). */
export type QuantityFloor = 'zero' | 'none'

/** `up` and `down` are the value a step would give, or `null` when that step is not allowed (and when
 * there is nothing to step from: invalid text, too many decimals, a negative under floor `zero`). */
export type QuantityStep = {
  up: Hundredths | null
  down: Hundredths | null
  canStepUp: boolean
  canStepDown: boolean
}

const NO_STEP: QuantityStep = { up: null, down: null, canStepUp: false, canStepDown: false }

function stepFrom(value: number, floor: QuantityFloor): QuantityStep {
  const up = safeHundredths(value + ONE_UNIT)
  const next = value - ONE_UNIT
  const down = floor === 'zero' && next < 0 ? null : safeHundredths(next)
  return { up, down, canStepUp: up !== null, canStepDown: down !== null }
}

export function stepQuantity(parsed: QuantityParse, floor: QuantityFloor): QuantityStep {
  switch (parsed.kind) {
    case 'empty':
    case 'zero':
      return stepFrom(0, floor)
    case 'value':
      return floor === 'zero' && parsed.value < 0 ? NO_STEP : stepFrom(parsed.value, floor)
    case 'invalid':
    case 'too_many_decimals':
      return NO_STEP
  }
}
