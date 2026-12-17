/** `soldText`: the one builder of a Sold text, in the English copy of the unit abbreviations. */

import { describe, expect, test } from 'vitest'
import type { Sold } from '../domain/sold'
import { gramsToHundredths, type Hundredths } from '../domain/stockUnit'
import { formatGrams } from '../format/money'
import { SOLD_SEPARATOR, soldText } from './soldQuantity'

const NBSP = '\u00a0'
const at = (text: string): Hundredths => gramsToHundredths(text)
const soldOf = (byUnit: Sold['byUnit'], productUnits: Sold['productUnits']): Sold => ({ byUnit, productUnits })

describe('soldText', () => {
  test('mixed Units keep the list order and join into "1,5 kg · 3 u"', () => {
    const list = [
      { unit: 'kilogram', quantity: at('1,5') },
      { unit: 'unit', quantity: at('3') },
    ] as const
    expect(soldText(soldOf(list, ['kilogram', 'unit']))).toEqual(['1,5 kg', '3 u'])
    expect(soldText(soldOf(list, ['kilogram', 'unit'])).join(SOLD_SEPARATOR)).toBe('1,5 kg · 3 u')
  })

  test('the order received is the order written, never sorted', () => {
    const list = [
      { unit: 'unit', quantity: at('3') },
      { unit: 'kilogram', quantity: at('1,5') },
    ] as const
    expect(soldText(soldOf(list, ['unit', 'kilogram']))).toEqual(['3 u', '1,5 kg'])
  })

  test('a single gram gives "12 g"', () => {
    expect(soldText(soldOf([{ unit: 'gram', quantity: 1200 as Hundredths }], ['gram']))).toEqual(['12 g'])
  })

  test('a zero entry in a non-empty list is kept', () => {
    const list = [
      { unit: 'gram', quantity: at('0') },
      { unit: 'unit', quantity: at('3') },
    ] as const
    expect(soldText(soldOf(list, ['gram', 'unit']))).toEqual(['0 g', '3 u'])
  })

  test('an empty period with one Unit is its zero in that Unit', () => {
    expect(soldText(soldOf([], ['gram']))).toEqual(['0 g'])
  })

  test('an empty period with several Units is one zero per Unit, in the order received', () => {
    expect(soldText(soldOf([], ['kilogram', 'unit']))).toEqual(['0 kg', '0 u'])
  })

  test('an empty period with no Unit has no amount at all', () => {
    expect(soldText(soldOf([], []))).toEqual([])
  })

  test.each(['0', '0,01', '12', '3,5', '1250', '1250,5'])('an all-gram figure %s is byte-identical to formatGrams', (typed) => {
    const grams = Number(typed.replace(',', '.'))
    expect(soldText(soldOf([{ unit: 'gram', quantity: at(typed) }], ['gram']))).toEqual([formatGrams(grams)])
  })

  test.each(['gram', 'kilogram', 'unit'] as const)('no non-breaking space in %s', (unit) => {
    const [text = ''] = soldText(soldOf([{ unit, quantity: at('1234,5') }], [unit]))
    expect(text).not.toContain(NBSP)
    expect(soldText(soldOf([], [unit])).join('')).not.toContain(NBSP)
  })
})
