/** `soldText`: the one builder of a Sold text, in the English copy of the unit abbreviations. */

import { describe, expect, test } from 'vitest'
import { gramsToHundredths, type Hundredths } from '../domain/stockUnit'
import type { Unit } from '../domain/units'
import { formatGrams } from '../format/money'
import { SOLD_SEPARATOR, soldText } from './soldQuantity'

const NBSP = '\u00a0'
const at = (text: string): Hundredths => gramsToHundredths(text)

describe('soldText', () => {
  test('mixed Units keep the list order and join into "1,5 kg · 3 u"', () => {
    const list = [
      { unit: 'kilogram', quantity: at('1,5') },
      { unit: 'unit', quantity: at('3') },
    ] as const
    expect(soldText(list, ['kilogram', 'unit'])).toEqual(['1,5 kg', '3 u'])
    expect(soldText(list, ['kilogram', 'unit']).join(SOLD_SEPARATOR)).toBe('1,5 kg · 3 u')
  })

  test('the order received is the order written, never sorted', () => {
    const list = [
      { unit: 'unit', quantity: at('3') },
      { unit: 'kilogram', quantity: at('1,5') },
    ] as const
    expect(soldText(list, ['unit', 'kilogram'])).toEqual(['3 u', '1,5 kg'])
  })

  test('a single gram gives "12 g"', () => {
    expect(soldText([{ unit: 'gram', quantity: 1200 as Hundredths }], ['gram'])).toEqual(['12 g'])
  })

  test('a zero entry in a non-empty list is kept', () => {
    const list = [
      { unit: 'gram', quantity: at('0') },
      { unit: 'unit', quantity: at('3') },
    ] as const
    expect(soldText(list, ['gram', 'unit'])).toEqual(['0 g', '3 u'])
  })

  test.each([
    ['gram', '0 g'],
    ['kilogram', '0 kg'],
  ] as const)('an empty period with only %s is "%s"', (unit, expected) => {
    expect(soldText([], [unit])).toEqual([expected])
  })

  test.each([
    ['no Product Unit', []],
    ['several Product Units', ['gram', 'unit']],
  ] as const)('an empty period with %s is a bare "0"', (_label, units) => {
    expect(soldText([], units as readonly Unit[])).toEqual(['0'])
  })

  test.each(['0', '12', '3,5', '1250,5'])('an all-gram figure %s is byte-identical to formatGrams', (typed) => {
    const grams = Number(typed.replace(',', '.'))
    expect(soldText([{ unit: 'gram', quantity: at(typed) }], ['gram'])).toEqual([formatGrams(grams)])
  })

  test.each(['gram', 'kilogram', 'unit'] as const)('no non-breaking space in %s', (unit) => {
    const [text = ''] = soldText([{ unit, quantity: at('1234,5') }], [unit])
    expect(text).not.toContain(NBSP)
    expect(soldText([], [unit]).join('')).not.toContain(NBSP)
  })
})
