/**
 * The two texts that name the Unit a price is for: the price itself ("$ 1.000 x u") and the List
 * price label ("Price per unit"). This file is the one writer of both. It lives under
 * `copy/readers/` like `unitCostPreview.ts`, because it indexes `UNIT_TEXT`. A caller reads them
 * in render.
 */

import type { TFunction } from 'i18next'
import { isUnit } from '../../domain/units.ts'
import { UNIT_TEXT, type UnitText } from '../units.ts'

/** The Unit's words, or null for anything that is not a Unit: no Unit is ever assumed. */
function unitText(unit: unknown): UnitText | null {
  return isUnit(unit) ? UNIT_TEXT[unit] : null
}

/** `amount` arrives already formatted (`money.money`). With no known Unit it is the whole text. */
export function priceWithUnit(amount: string, unit: unknown, t: TFunction): string {
  const text = unitText(unit)
  return text === null ? amount : t('products:priceWithUnit', { amount, unitAbbr: text.abbr() })
}

export function listPriceLabel(unit: unknown, t: TFunction): string {
  const text = unitText(unit)
  return text === null
    ? t('products:todayPrices.listLabelNoUnit')
    : t('products:todayPrices.listLabel', { name: text.nameLower() })
}
