/** The unit copy keys, resolved through the i18n instance in `en`. */

import { expect, test } from 'vitest'
import { UNITS } from '../components/fixedSets'
import { unitRefusal, unitRefusalFor } from './readers/unitRefusal'
import { UNIT_TEXT } from './units'

test('name, plural and abbreviation of all seven units in English', () => {
  const words = {
    unit: ['Unit', 'units', 'Units', 'u'],
    gram: ['Gram', 'grams', 'Grams', 'g'],
    kilogram: ['Kilogram', 'kilos', 'Kilos', 'kg'],
    liter: ['Liter', 'liters', 'Liters', 'l'],
    milliliter: ['Milliliter', 'milliliters', 'Milliliters', 'ml'],
    meter: ['Meter', 'meters', 'Meters', 'm'],
    centimeter: ['Centimeter', 'centimeters', 'Centimeters', 'cm'],
  } as const
  for (const [unit, [name, plural, pluralCapitalized, abbr]] of Object.entries(words)) {
    const text = UNIT_TEXT[unit as keyof typeof words]
    expect([unit, text.name(), text.plural(), text.pluralCapitalized(), text.abbr()]).toEqual([
      unit,
      name,
      plural,
      pluralCapitalized,
      abbr,
    ])
  }
})

test('the lowercase word of all seven units in English', () => {
  expect(Object.fromEntries(Object.entries(UNIT_TEXT).map(([unit, text]) => [unit, text.nameLower()]))).toEqual({
    unit: 'unit',
    gram: 'gram',
    kilogram: 'kilo',
    liter: 'liter',
    milliliter: 'milliliter',
    meter: 'meter',
    centimeter: 'centimeter',
  })
})

test('the Fixed set labels each option with its unit name', () => {
  expect(UNITS.map((option) => option.label())).toEqual([
    'Unit',
    'Gram',
    'Kilogram',
    'Liter',
    'Milliliter',
    'Meter',
    'Centimeter',
  ])
})

test('a Unit with no decimals is refused with whole numbers only', () => {
  expect(unitRefusal('unit')).toBe('Units take whole numbers only.')
})

test('a Unit with two decimals is refused with the two it allows', () => {
  expect(unitRefusal('gram')).toBe('Grams allow up to 2 decimals.')
})

// The only test that reaches the `_one` form: no real Unit has 1 decimal (ADR-0056 admits it).
test('the template says "1 decimal" for one decimal', () => {
  expect(unitRefusalFor('Grams', 1)).toBe('Grams allow up to 1 decimal.')
})
