/**
 * An amount written with the Unit it is for: a price ("$ 1.000 x u"), the price that applies again
 * after a delete ("Back to $ 1.000 x u from 12/09") and a Stock entry's saved cost ("$ 5.000 per
 * unit"). The one writer of those texts, so an unknown Unit reads the same everywhere. It lives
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

/** The price that applies again once a later one is deleted. `amount` and `date` arrive already formatted. */
export function returnNotice(amount: string, date: string, unit: unknown, t: TFunction): string {
  const abbr = unitAbbr(unit)
  return abbr === null
    ? t('products:returnsToNoUnit', { amount, date })
    : t('products:returnsTo', { amount, unitAbbr: abbr, date })
}

/** A Stock entry's cost of one, in its Unit's word. `amount` arrives already formatted. */
export function savedCost(amount: string, unit: unknown, t: TFunction): string {
  return isUnit(unit) ? t('products:costPerUnit', { amount, name: UNIT_TEXT[unit].nameLower() }) : amount
}
