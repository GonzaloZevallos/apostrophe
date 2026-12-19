/** The wire readers of a Sold list, a Business's Product Units and a row's Unit: each refuses the whole reading. */

import { describe, expect, test } from 'vitest'
import analysis from './fixtures/analysis.json'
import analysisEmpty from './fixtures/analysis-empty.json'
import { readProductUnits, readRowQuantity, readRowUnit, readSold, readSoldByUnit } from './soldReaders'

const analysisList = analysis.month.quantity_sold_by_unit
const weekList = analysis.weeks.find(
  (week) => week.quantity_sold_by_unit.length === 1 && week.quantity_sold_by_unit[0]?.unit === 'gram' && week.quantity_sold_by_unit[0].quantity === 12.5,
)?.quantity_sold_by_unit
const [entry = { unit: 'gram', quantity: 0 }] = analysisList

/** The fixture entry with one named field replaced: the only way a test here builds a refusal. */
const withField = (field: 'unit' | 'quantity', value: unknown) => [{ ...entry, [field]: value }]

describe('readSoldByUnit', () => {
  test('brands the quantity of a fixture list as hundredths, keeping the order received', () => {
    expect(readSoldByUnit(analysisList)).toEqual([{ unit: 'gram', quantity: 2800 }])
    expect(readSoldByUnit(weekList)).toEqual([{ unit: 'gram', quantity: 1250 }])
  })

  test('an empty list is a valid empty period', () => {
    expect(readSoldByUnit(analysisEmpty.month.quantity_sold_by_unit)).toEqual([])
  })

  test('a zero quantity is kept: it is not refused by being falsy', () => {
    expect(readSoldByUnit(withField('quantity', 0))).toEqual([{ unit: 'gram', quantity: 0 }])
  })

  test.each([
    ['a non-number quantity', withField('quantity', '12'), 'sold quantity is not a readable quantity'],
    ['a null quantity', withField('quantity', null), 'sold quantity is not a readable quantity'],
    ['a quantity not in hundredths', withField('quantity', 1.005), 'sold quantity is not a readable quantity'],
    ['a negative quantity', withField('quantity', -0.01), 'sold quantity is not a readable quantity'],
    ['an unknown Unit', withField('unit', 'pound'), 'sold entry has an unknown Unit'],
    ['a non-list', entry, 'sold list is not a list'],
    ['null', null, 'sold list is not a list'],
    ['one bad entry among good ones', [entry, ...withField('quantity', -1)], 'sold quantity is not a readable quantity'],
  ])('refuses %s', (_label, wire, message) => {
    expect(() => readSoldByUnit(wire)).toThrow(new Error(message))
  })

  test('a refusal carries no value', () => {
    expect(() => readSoldByUnit(withField('quantity', 1.005))).not.toThrow(/1\.005/)
  })
})

describe('readSold', () => {
  test('composes the branded list with the Product Units of the same fixture', () => {
    expect(readSold(analysis.month.quantity_sold_by_unit, analysis.product_units)).toEqual({
      byUnit: [{ unit: 'gram', quantity: 2800 }],
      productUnits: ['gram'],
    })
  })

  test('an empty period of a Business with no Products is empty on both sides', () => {
    expect(readSold(analysisEmpty.month.quantity_sold_by_unit, analysisEmpty.product_units)).toEqual({ byUnit: [], productUnits: [] })
  })

  test('refuses an unreadable list, and unreadable Product Units', () => {
    expect(() => readSold(withField('quantity', -0.01), analysis.product_units)).toThrow(new Error('sold quantity is not a readable quantity'))
    expect(() => readSold(analysisList, ['gram', 'pound'])).toThrow(new Error('product units have an unknown Unit'))
    expect(() => readSold(analysisList, null)).toThrow(new Error('product units are not a list'))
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

describe('readRowQuantity', () => {
  test.each([
    [0, 0],
    [-0, 0],
    [1.25, 125],
    [1250, 125000],
  ])('reads %s as %s hundredths', (wire, hundredths) => {
    expect(readRowQuantity(wire)).toBe(hundredths)
    expect(Object.is(readRowQuantity(wire), -0)).toBe(false)
  })

  test.each([
    ['a negative', -0.01],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a string', '1'],
    ['a figure off the hundredths grid', 1.255],
    ['undefined', undefined],
    ['null', null],
  ])('refuses %s with a fixed message that carries no value', (_label, wire) => {
    expect(() => readRowQuantity(wire)).toThrow(new Error('row quantity is not a readable quantity'))
  })
})
