/**
 * A price written with the Unit it is for ("$ 1.000 x u"): the one writer of that text. It lives
 * under `copy/readers/` like `unitCostPreview.ts`, because it indexes `UNIT_TEXT`. A caller reads
 * it in render.
 */

import type { TFunction } from 'i18next'
import { isUnit } from '../../domain/units.ts'
import { UNIT_TEXT } from '../units.ts'

/** The Unit's abbreviation, or null for anything that is not a Unit: no Unit is ever assumed. */
function unitAbbr(unit: unknown): string | null {
  return isUnit(unit) ? UNIT_TEXT[unit].abbr() : null
}

/** `amount` arrives already formatted (`money.money`). With no known Unit it is the whole text. */
export function priceWithUnit(amount: string, unit: unknown, t: TFunction): string {
  const abbr = unitAbbr(unit)
  return abbr === null ? amount : t('products:priceWithUnit', { amount, unitAbbr: abbr })
}
