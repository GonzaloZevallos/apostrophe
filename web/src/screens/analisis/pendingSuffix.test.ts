import { describe, expect, test } from 'vitest'
import { ANALYSIS_TEXT } from '../../copy/analysis'
import type { Unit } from '../../domain/units'
import { formatGrams } from '../../format/money'
import { noCostMark, pendingMark, pendingSuffix, productPendingMark } from './pendingSuffix'

const NBSP = '\u00a0'
const grams = (quantity: number) => [{ unit: 'gram' as const, quantity }]

describe('gram lists keep today\'s text', () => {
  test('the exact strings', () => {
    expect(pendingMark(grams(3.5))).toBe(' and 3,5 g without cost')
    expect(noCostMark(grams(3.5))).toBe('3,5 g without cost')
    expect(productPendingMark({ quantity: 3.5, unit: 'gram' })).toBe(' and 3,5 g without cost')
  })

  test('the space before g is a plain space', () => {
    const text = noCostMark(grams(3.5))
    expect(text.charCodeAt(text.indexOf('g') - 1)).toBe(0x20)
  })

  test.each([0.01, 0.5, 3.5, 10, 1200, 12000, 1234567.89, 0.29, 1.15])(
    '%s reads as pendingSuffix and formatGrams do',
    (n) => {
      expect(pendingMark(grams(n))).toBe(pendingSuffix(n))
      expect(noCostMark(grams(n))).toBe(ANALYSIS_TEXT.noCostAlone(formatGrams(n)))
      expect(productPendingMark({ quantity: n, unit: 'gram' })).toBe(pendingSuffix(n))
    },
  )

  test('2.675 has three decimals, so it is refused rather than rounded to 2,68', () => {
    expect(() => pendingMark(grams(2.675))).toThrow('pending quantity is not a readable quantity')
  })

  test('a quantity formatGrams would round is refused', () => {
    expect(() => pendingMark(grams(0.005))).toThrow('pending quantity is not a readable quantity')
    expect(() => noCostMark(grams(0.005))).toThrow('pending quantity is not a readable quantity')
    expect(() => productPendingMark({ quantity: 0.005, unit: 'gram' })).toThrow(
      'pending quantity is not a readable quantity',
    )
  })
})

describe('a mixed list', () => {
  const mixed: { unit: Unit; quantity: number }[] = [
    { unit: 'kilogram', quantity: 1.5 },
    { unit: 'unit', quantity: 3 },
  ]

  test('shows each Unit with its abbreviation, in the caller\'s order', () => {
    expect(pendingMark(mixed)).toBe(` and 1,5${NBSP}kg · 3${NBSP}u without cost`)
    expect(noCostMark(mixed)).toBe(`1,5${NBSP}kg · 3${NBSP}u without cost`)
    expect(noCostMark([...mixed].reverse())).toBe(`3${NBSP}u · 1,5${NBSP}kg without cost`)
  })

  test('uses a non-breaking space before the abbreviation', () => {
    const text = noCostMark(mixed)
    expect(text.charCodeAt(text.indexOf('kg') - 1)).toBe(0xa0)
  })

  test('never sums two entries of the same Unit', () => {
    const twice = [
      { unit: 'kilogram' as const, quantity: 1 },
      { unit: 'kilogram' as const, quantity: 2 },
    ]
    expect(noCostMark(twice)).toBe(`1${NBSP}kg · 2${NBSP}kg without cost`)
  })

  test('a zero entry is left out', () => {
    expect(noCostMark([{ unit: 'unit', quantity: 0 }, ...mixed])).toBe(noCostMark(mixed))
  })

  test('a Product in another Unit', () => {
    expect(productPendingMark({ quantity: 2.5, unit: 'kilogram' })).toBe(` and 2,5${NBSP}kg without cost`)
  })

  test('an unreadable entry throws', () => {
    expect(() => pendingMark([...mixed, { unit: 'meter', quantity: 0.001 }])).toThrow(
      'pending quantity is not a readable quantity',
    )
    expect(() => noCostMark([{ unit: 'meter', quantity: Number.NaN }, ...mixed])).toThrow(
      'pending quantity is not a readable quantity',
    )
    expect(() => productPendingMark({ quantity: 0.001, unit: 'meter' })).toThrow(
      'pending quantity is not a readable quantity',
    )
  })
})

describe('nothing pending', () => {
  test.each([[[]], [grams(0)], [[{ unit: 'kilogram' as const, quantity: 0 }, ...grams(0)]]])(
    'pendingMark gives an empty text and noCostMark throws',
    (list) => {
      expect(pendingMark(list)).toBe('')
      expect(() => noCostMark(list)).toThrow('no pending quantity to show')
    },
  )

  test('a Product with 0 has no mark', () => {
    expect(productPendingMark({ quantity: 0, unit: 'gram' })).toBe('')
  })

  test('an unreadable gram entry throws', () => {
    expect(() => pendingMark(grams(Number.NaN))).toThrow('pending quantity is not a readable quantity')
    expect(() => pendingMark(grams(Number.POSITIVE_INFINITY))).toThrow('pending quantity is not a readable quantity')
  })
})
