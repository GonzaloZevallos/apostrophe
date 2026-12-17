/**
 * The one-unit step of a quantity field. Pure: it takes what the field parsed to (`format/quantity`'s
 * `parseQuantityInput`) and the floor the form allows, and says what up and down would give and whether
 * each is allowed. A step is exactly one whole unit (`ONE_UNIT`, 100 hundredths) for every Unit, keeps
 * the typed decimals, never rounds and never clamps: a step that would pass the floor is disabled, and so is a step up that
 * would reach the quantity ceiling (14 whole digits), which the parser refuses as `too_large`.
 * Under floor `positive` a step is allowed only when its result is above 0.
 */

import type { QuantityParse } from '../format/quantity'
import { ONE_UNIT, QUANTITY_CEILING_HUNDREDTHS, safeHundredths, type Hundredths } from './stockUnit'

/** `zero`: the form takes nothing below 0; `none`: it takes a negative (a stock Adjustment);
 * `positive`: the form takes only a value above 0 (a sale line, a stock entry that is not an Adjustment). */
export type QuantityFloor = 'zero' | 'none' | 'positive'

/** `up` and `down` are the value a step would give, or `null` when that step is not allowed (and when
 * there is nothing to step from: invalid text, too many decimals, too large, a negative under floor `zero` or
 * `positive`). */
export type QuantityStep = {
  up: Hundredths | null
  down: Hundredths | null
  canStepUp: boolean
  canStepDown: boolean
}

const NO_STEP: QuantityStep = { up: null, down: null, canStepUp: false, canStepDown: false }

/** Whether a step down to `next` is allowed under `floor`. */
function allowsDown(next: number, floor: QuantityFloor): boolean {
  switch (floor) {
    case 'zero':
      return next >= 0
    case 'none':
      return true
    case 'positive':
      return next > 0
  }
}

function stepFrom(value: number, floor: QuantityFloor): QuantityStep {
  const up = value + ONE_UNIT >= QUANTITY_CEILING_HUNDREDTHS ? null : safeHundredths(value + ONE_UNIT)
  const next = value - ONE_UNIT
  const down = allowsDown(next, floor) ? safeHundredths(next) : null
  return { up, down, canStepUp: up !== null, canStepDown: down !== null }
}

/** Whether a typed value below the floor leaves nothing to step from. */
function hasNoStepFrom(value: number, floor: QuantityFloor): boolean {
  switch (floor) {
    case 'zero':
      return value < 0
    case 'none':
      return false
    case 'positive':
      return value <= 0
  }
}

export function stepQuantity(parsed: QuantityParse, floor: QuantityFloor): QuantityStep {
  switch (parsed.kind) {
    case 'empty':
    case 'zero':
      return stepFrom(0, floor)
    case 'value':
      return hasNoStepFrom(parsed.value, floor) ? NO_STEP : stepFrom(parsed.value, floor)
    case 'invalid':
    case 'too_many_decimals':
    case 'too_large':
      return NO_STEP
  }
}
