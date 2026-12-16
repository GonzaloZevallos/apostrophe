/** The wire readers of a Sold list, a Business's Product Units and a row's Unit: each refuses the whole reading. */

import { describe, expect, test } from 'vitest'
import { readProductUnits, readRowUnit, readSoldByUnit } from './soldReaders'

describe('readSoldByUnit', () => {
  test('keeps the order received', () => {
    const wire = [
      { unit: 'unit', quantity: 3 },
      { unit: 'kilogram', quantity: 1.5 },
    ]
    expect(readSoldByUnit(wire)).toEqual(wire)
  })

  test('an empty list is a valid empty period', () => {
    expect(readSoldByUnit([])).toEqual([])
  })

  test.each([
    ['a non-number quantity', [{ unit: 'gram', quantity: '12' }], 'pending quantity is not a readable quantity'],
    ['a quantity not in hundredths', [{ unit: 'gram', quantity: 1.005 }], 'pending quantity is not a readable quantity'],
    ['a negative quantity', [{ unit: 'gram', quantity: -1 }], 'pending quantity is not a readable quantity'],
    ['an unknown Unit', [{ unit: 'pound', quantity: 1 }], 'pending entry has an unknown Unit'],
    ['a non-list', { unit: 'gram', quantity: 1 }, 'pending list is not a list'],
    ['one bad entry among good ones', [{ unit: 'gram', quantity: 1 }, { unit: 'gram', quantity: -1 }], 'pending quantity is not a readable quantity'],
  ])('refuses %s', (_label, wire, message) => {
    expect(() => readSoldByUnit(wire)).toThrow(new Error(message))
  })
})

describe('readProductUnits', () => {
  test('keeps the order received', () => {
    expect(readProductUnits(['kilogram', 'gram'])).toEqual(['kilogram', 'gram'])
  })

  test('an empty list is a Business with no Products', () => {
    expect(readProductUnits([])).toEqual([])
  })

  test.each([
    ['a non-list', 'gram', 'product units are not a list'],
    ['an unknown Unit', ['gram', 'pound'], 'product units have an unknown Unit'],
    ['a non-string entry', [1], 'product units have an unknown Unit'],
    ['a duplicate Unit', ['gram', 'gram'], 'product units repeat a Unit'],
  ])('refuses %s', (_label, wire, message) => {
    expect(() => readProductUnits(wire)).toThrow(new Error(message))
  })
})

describe('readRowUnit', () => {
  test.each(['unit', 'gram', 'kilogram', 'liter', 'milliliter', 'meter', 'centimeter'])('reads %s', (unit) => {
    expect(readRowUnit(unit)).toBe(unit)
  })

  test.each([
    ['an unknown Unit', 'pound'],
    ['a missing Unit', undefined],
    ['a null Unit', null],
    ['a number', 1],
  ])('refuses %s', (_label, wire) => {
    expect(() => readRowUnit(wire)).toThrow(new Error('row has an unknown Unit'))
  })
})
