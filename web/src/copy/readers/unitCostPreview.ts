/**
 * The cost of one Unit of a Product previewed while typing, backed by the i18next instance
 * through `UNIT_TEXT` (`copy/units.ts`): it lives under `copy/readers/` like `unitRefusal.ts`,
 * because a reader that indexes `UNIT_TEXT` cannot be probed with a bare string by the copy walk
 * of `copy/*.ts`. A caller reads it in render.
 */

import type { Unit } from '../../domain/units.ts'
import { UNIT_TEXT } from '../units.ts'

/**
 * `amount` is the front's preview, already formatted (`money.money`). The Unit's lowercase word
 * comes only from `UNIT_TEXT[unit].nameLower()`: the reader takes a Unit, never a bare word.
 */
export function unitCostPreview(amount: string, unit: Unit): string {
  return `It comes to ${amount} per ${UNIT_TEXT[unit].nameLower()}`
}
