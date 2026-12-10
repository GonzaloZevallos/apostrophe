/**
 * The refusal of a quantity a Unit does not admit, backed by the i18next instance
 * (`i18n/instanceText.ts`): it lives under `copy/readers/` like `productsSegments.ts`, holds no
 * words of its own (they are the `products:unitRefusal.*` keys) and a caller reads it in render.
 * The Unit's plural comes capitalised from its own key (`pluralCapitalized`), never by changing
 * letter case here.
 */

import { UNIT_DECIMALS, type Unit } from '../../domain/units.ts'
import { instanceText } from '../../i18n/instanceText.ts'
import { UNIT_TEXT } from '../units.ts'

/**
 * With 0 decimals the refusal says whole numbers only; with 1 or 2 it says how many it allows,
 * in the singular for 1. The template function: a Unit's own decimals come through `unitRefusal`.
 */
export function unitRefusalFor(pluralCapitalized: string, decimals: 0 | 1 | 2): string {
  if (decimals === 0) return instanceText('products:unitRefusal.wholeNumbers', { name: pluralCapitalized })
  return instanceText('products:unitRefusal.decimals', { name: pluralCapitalized, count: decimals })
}

/** The refusal for `unit`, with the decimals the Unit itself carries (`UNIT_DECIMALS`). */
export function unitRefusal(unit: Unit): string {
  return unitRefusalFor(UNIT_TEXT[unit].pluralCapitalized(), UNIT_DECIMALS[unit])
}
