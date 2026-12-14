/**
 * The one message a quantity field shows for what was typed, from the parse, the Unit and the form's
 * floor (`domain/stepQuantity.ts`), backed by the i18next instance like `unitRefusal.ts`: it holds no
 * words of its own, they are the `products:unitRefusal.*` keys (decimals, the Unit's own text) and
 * the `products:quantityRefusal.*` keys (anything else the form cannot use, with no Unit word).
 * A number with too many decimals gets the Unit's text and only that one: one message per field.
 */

import type { QuantityFloor } from '../../domain/stepQuantity.ts'
import type { Unit } from '../../domain/units.ts'
import type { QuantityParse } from '../../format/quantity.ts'
import { instanceText } from '../../i18n/instanceText.ts'
import { unitRefusal } from './unitRefusal.ts'

/** `null` when the parse is a quantity the form accepts: a `value` (a negative one too under floor
 * `none`, a negative under `zero` is refused). The empty field is refused here: whether an empty
 * quantity is allowed stays with each form, which only asks on save. */
export function quantityRefusal(parse: QuantityParse, unit: Unit, floor: QuantityFloor): string | null {
  if (parse.kind === 'too_many_decimals') return unitRefusal(unit)
  if (parse.kind === 'value' && (floor === 'none' || parse.value > 0)) return null
  return instanceText(floor === 'zero' ? 'products:quantityRefusal.aboveZero' : 'products:quantityRefusal.otherThanZero')
}
