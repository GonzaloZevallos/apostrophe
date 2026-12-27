/**
 * The texts that name the Unit an amount is for: a price ("$ 1.000 x u"), the List price label
 * ("Price per unit"), the price that applies again after a delete ("Back to $ 1.000 x u from
 * 12/09") and a Stock entry's saved cost ("$ 5.000 per unit"). The one writer of those texts, so
 * an unknown Unit reads the same everywhere. It lives under `copy/readers/` like
 * `unitCostPreview.ts`, because it indexes `UNIT_TEXT`. A caller reads them in render.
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

/** The price that applies again once a later one is deleted. `amount` and `date` arrive already formatted. */
export function returnNotice(amount: string, date: string, unit: unknown, t: TFunction): string {
  const text = unitText(unit)
  return text === null
    ? t('products:returnsToNoUnit', { amount, date })
    : t('products:returnsTo', { amount, unitAbbr: text.abbr(), date })
}

/** A Stock entry's cost of one, in its Unit's word. `amount` arrives already formatted. */
export function savedCost(amount: string, unit: unknown, t: TFunction): string {
  const text = unitText(unit)
  return text === null ? amount : t('products:costPerUnit', { amount, name: text.nameLower() })
}
