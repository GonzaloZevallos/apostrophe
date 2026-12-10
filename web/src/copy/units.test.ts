/** The unit copy keys, resolved through the i18n instance in `en`. */

import { expect, test } from 'vitest'
import { UNITS } from '../components/fixedSets'
import { UNIT_TEXT } from './units'

test('name, plural and abbreviation of all seven units in English', () => {
  const words = {
    unit: ['Unit', 'units', 'u'],
    gram: ['Gram', 'grams', 'g'],
    kilogram: ['Kilo', 'kilos', 'kg'],
    liter: ['Liter', 'liters', 'l'],
    milliliter: ['Milliliter', 'milliliters', 'ml'],
    meter: ['Meter', 'meters', 'm'],
    centimeter: ['Centimeter', 'centimeters', 'cm'],
  } as const
  for (const [unit, [name, plural, abbr]] of Object.entries(words)) {
    const text = UNIT_TEXT[unit as keyof typeof words]
    expect([unit, text.name(), text.plural(), text.abbr()]).toEqual([unit, name, plural, abbr])
  }
})

test('the Fixed set labels each option with its unit name', () => {
  expect(UNITS.map((option) => option.label())).toEqual([
    'Unit',
    'Gram',
    'Kilo',
    'Liter',
    'Milliliter',
    'Meter',
    'Centimeter',
  ])
})
