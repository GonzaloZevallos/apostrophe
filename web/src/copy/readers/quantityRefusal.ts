/**
 * The one message a quantity field shows for what was typed, from the parse, the Unit and the form's
 * floor (`domain/stepQuantity.ts`), backed by the i18next instance like `unitRefusal.ts`: it holds no
 * words of its own, they are the `products:unitRefusal.*` keys (decimals, the Unit's own text) and
 * the `products:quantityRefusal.*` keys (anything else the form cannot use, with no Unit word).
 * A number with too many decimals gets the Unit's text and only that one: one message per field. A
 * number too large gets the same text under every floor, after the decimals.
 */

import type { QuantityFloor } from '../../domain/stepQuantity.ts'
import type { Unit } from '../../domain/units.ts'
import type { QuantityParse } from '../../format/quantity.ts'
import { instanceText } from '../../i18n/instanceText.ts'
import { unitRefusal } from './unitRefusal.ts'

/** `null` when the parse is a quantity the form accepts: a `value` (a negative one too under floor
 * `none`; under `zero` and `positive` only one above 0). The empty field is refused here: whether an
 * empty quantity is allowed stays with each form, which only asks on save. `positive` is refused like
 * `zero`: 0, a negative, an empty field and unreadable text all get the above-zero text. */
export function quantityRefusal(parse: QuantityParse, unit: Unit, floor: QuantityFloor): string | null {
  if (parse.kind === 'too_many_decimals') return unitRefusal(unit)
  if (parse.kind === 'too_large') return instanceText('products:quantityRefusal.tooLarge')
  switch (floor) {
    case 'none':
      if (parse.kind === 'value') return null
      return instanceText('products:quantityRefusal.otherThanZero')
    case 'zero':
    case 'positive':
      if (parse.kind === 'value' && parse.value > 0) return null
      return instanceText('products:quantityRefusal.aboveZero')
  }
}
