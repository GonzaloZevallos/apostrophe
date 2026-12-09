/**
 * The name, plural and abbreviation of each Unit, a getter per key backed by the i18next
 * instance (`i18n/instanceText.ts`): a caller reads it in render, never at load. Like
 * `readers/paymentMethodIcons.ts` it holds no words of its own: they are the `products:unit.*`
 * keys. The decimals of a unit are not copy and live in `domain/units.ts`.
 */

import { instanceText } from '../i18n/instanceText.ts'
import type { KeyedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'

/** Both exports are keys and getters over keys, never texts of this file: the baseline walk leaves them out. */
export const MOVED_TO_KEYS = ['UNIT_KEYS', 'UNIT_TEXT'] as const

/** The closed set of unit keys, the same as the backend's `Unit`; the `UNITS` Fixed set and the `Unit` type derive from it. */
export const UNIT_KEYS = ['unit', 'gram', 'kilogram', 'liter', 'milliliter', 'meter', 'centimeter'] as const

export type UnitKey = (typeof UNIT_KEYS)[number]

export interface UnitText {
  readonly name: () => string
  readonly plural: () => string
  readonly abbr: () => string
}

export const UNIT_TEXT: Readonly<Record<UnitKey, UnitText>> = {
  unit: {
    name: () => instanceText('products:unit.unit.name'),
    plural: () => instanceText('products:unit.unit.plural'),
    abbr: () => instanceText('products:unit.unit.abbr'),
  },
  gram: {
    name: () => instanceText('products:unit.gram.name'),
    plural: () => instanceText('products:unit.gram.plural'),
    abbr: () => instanceText('products:unit.gram.abbr'),
  },
  kilogram: {
    name: () => instanceText('products:unit.kilogram.name'),
    plural: () => instanceText('products:unit.kilogram.plural'),
    abbr: () => instanceText('products:unit.kilogram.abbr'),
  },
  liter: {
    name: () => instanceText('products:unit.liter.name'),
    plural: () => instanceText('products:unit.liter.plural'),
    abbr: () => instanceText('products:unit.liter.abbr'),
  },
  milliliter: {
    name: () => instanceText('products:unit.milliliter.name'),
    plural: () => instanceText('products:unit.milliliter.plural'),
    abbr: () => instanceText('products:unit.milliliter.abbr'),
  },
  meter: {
    name: () => instanceText('products:unit.meter.name'),
    plural: () => instanceText('products:unit.meter.plural'),
    abbr: () => instanceText('products:unit.meter.abbr'),
  },
  centimeter: {
    name: () => instanceText('products:unit.centimeter.name'),
    plural: () => instanceText('products:unit.centimeter.plural'),
    abbr: () => instanceText('products:unit.centimeter.abbr'),
  },
}

/** The unit words are names and abbreviations, not help lines or refusals: nothing to limit. */
export const LIMITED_COPY: readonly KeyedCopy[] = []
export const LONG_REFUSALS: readonly string[] = []
