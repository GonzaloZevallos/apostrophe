/**
 * The pure core of the Stock entry's quantity (GH-1647 part A): every function takes the Unit (or
 * null) and the floor, and derives neither.
 */

import { describe, expect, test } from 'vitest'
import { GENERIC_REFUSAL_MESSAGE } from '../copy/settings'
import type { QuantityFloor } from '../domain/stepQuantity'
import {
  costHundredths,
  isQuantityDirty,
  quantityServerRefusal,
  refusalBeforeSave,
  seedText,
  wireQuantity,
} from './stockEntryQuantity'

const FLOORS: QuantityFloor[] = ['none', 'zero', 'positive']
const ABOVE_ZERO = 'Enter a quantity above 0.'
const OTHER_THAN_ZERO = 'Enter a quantity other than 0.'

describe('seedText', () => {
  test('a 1,25 kg entry seeds "1,25", whose wire value is "1.25"', () => {
    const seed = seedText(1.25)
    expect(seed).toBe('1,25')
    expect(wireQuantity(seed, 'kilogram', 'positive')).toBe('1.25')
  })

  test('an absent or unreadable quantity seeds an empty text', () => {
    expect(seedText(undefined)).toBe('')
    expect(seedText(1e21)).toBe('')
    expect(seedText(1.234)).toBe('')
  })
})

describe('refusalBeforeSave and wireQuantity', () => {
  test('2,5 is refused for unit, in the Unit’s own words; 1,25 is accepted for kilogram', () => {
    expect(refusalBeforeSave('2,5', 'unit', 'positive')).toBe('Units take whole numbers only.')
    expect(wireQuantity('2,5', 'unit', 'positive')).toBeNull()
    expect(refusalBeforeSave('1,25', 'kilogram', 'positive')).toBeNull()
    expect(wireQuantity('1,25', 'kilogram', 'positive')).toBe('1.25')
  })

  test('gram is no special case: 12,5 is accepted and sent as "12.5"; 12,505 is refused in gram’s own words', () => {
    expect(refusalBeforeSave('12,5', 'gram', 'positive')).toBeNull()
    expect(wireQuantity('12,5', 'gram', 'positive')).toBe('12.5')
    expect(refusalBeforeSave('12,505', 'gram', 'positive')).toBe('Grams allow up to 2 decimals.')
    expect(wireQuantity('12,505', 'gram', 'positive')).toBeNull()
  })

  test.each(FLOORS)('zero is refused under floor %s', (floor) => {
    expect(refusalBeforeSave('0', 'kilogram', floor)).not.toBeNull()
    expect(wireQuantity('0', 'kilogram', floor)).toBeNull()
  })

  test('a negative is accepted only under floor none', () => {
    expect(refusalBeforeSave('-2', 'kilogram', 'none')).toBeNull()
    expect(wireQuantity('-2', 'kilogram', 'none')).toBe('-2')
    expect(refusalBeforeSave('-2', 'kilogram', 'zero')).toBe(ABOVE_ZERO)
    expect(refusalBeforeSave('-2', 'kilogram', 'positive')).toBe(ABOVE_ZERO)
    expect(wireQuantity('-2', 'kilogram', 'zero')).toBeNull()
    expect(wireQuantity('-2', 'kilogram', 'positive')).toBeNull()
    expect(refusalBeforeSave('0', 'kilogram', 'none')).toBe(OTHER_THAN_ZERO)
  })

  test('with no Unit the refusal is the generic one and there is no wire value', () => {
    for (const floor of FLOORS) {
      expect(refusalBeforeSave('1,25', null, floor)).toBe(GENERIC_REFUSAL_MESSAGE)
      expect(wireQuantity('1,25', null, floor)).toBeNull()
    }
  })

  test('an empty text is refused and has no wire value', () => {
    expect(refusalBeforeSave('', 'kilogram', 'positive')).toBe(ABOVE_ZERO)
    expect(wireQuantity('', 'kilogram', 'positive')).toBeNull()
  })
})

describe('costHundredths', () => {
  test('the parsed hundredths when above 0, else null', () => {
    expect(costHundredths('1,25', 'kilogram')).toBe(125)
    expect(costHundredths('0', 'kilogram')).toBeNull()
    expect(costHundredths('-2', 'kilogram')).toBeNull()
    expect(costHundredths('', 'kilogram')).toBeNull()
    expect(costHundredths('2,5', 'unit')).toBeNull()
    expect(costHundredths('1,25', null)).toBeNull()
  })
})

describe('isQuantityDirty', () => {
  test('the same text is clean and a different one is dirty', () => {
    expect(isQuantityDirty('1,25', '1,25')).toBe(false)
    expect(isQuantityDirty('1,3', '1,25')).toBe(true)
    expect(isQuantityDirty('', '')).toBe(false)
  })
})

describe('quantityServerRefusal', () => {
  const CODES = ['quantity.too_many_decimals', 'stock.grams_invalid']

  test.each(CODES)('%s gives the field’s own words for the Unit and floor', (code) => {
    expect(quantityServerRefusal(code, 'unit', 'positive')).toBe('Units take whole numbers only.')
    expect(quantityServerRefusal(code, 'gram', 'positive')).toBe('Grams allow up to 2 decimals.')
  })

  test.each(CODES)('%s with no Unit gives the generic refusal', (code) => {
    expect(quantityServerRefusal(code, null, 'positive')).toBe(GENERIC_REFUSAL_MESSAGE)
  })

  test('any other code gives null, and no API detail ever travels', () => {
    expect(quantityServerRefusal('stock.other', 'kilogram', 'positive')).toBeNull()
    expect(quantityServerRefusal('', null, 'none')).toBeNull()
    const detail = 'Quantity must have at most 3 decimals (api detail)'
    for (const code of [...CODES, `${CODES[0]} ${detail}`, detail]) {
      for (const unit of ['unit', 'gram', null] as const) {
        const text = quantityServerRefusal(code, unit, 'positive')
        expect(text === null || !text.includes('api detail')).toBe(true)
      }
    }
  })
})
