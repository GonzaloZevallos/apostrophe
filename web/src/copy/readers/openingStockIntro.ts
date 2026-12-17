/**
 * The intro of the opening-stock step: it asks for the quantity in the Product's own Unit, in its
 * lowercase plural. Backed by the i18next instance (`i18n/instanceText.ts`); it lives under
 * `copy/readers/` like `unitRefusal.ts` and holds no words of its own (`products:openingStockIntro`).
 * A caller reads it in render.
 */

import type { Unit } from '../../domain/units.ts'
import { instanceText } from '../../i18n/instanceText.ts'
import { UNIT_TEXT } from '../units.ts'

export function openingStockIntro(unit: Unit): string {
  return instanceText('products:openingStockIntro', { unitPluralLower: UNIT_TEXT[unit].plural() })
}
