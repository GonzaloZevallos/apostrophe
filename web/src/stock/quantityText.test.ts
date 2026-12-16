/** `quantityText`: a quantity from the API in its Product's Unit, or null when it cannot be read. */

import { expect, test } from 'vitest'
import { quantityText, totalText } from './quantityText'

const NBSP = ' '

test.each([
  [1.25, 'kilogram', `1,25${NBSP}kg`],
  [3, 'unit', `3${NBSP}u`],
  [50, 'gram', `50${NBSP}g`],
  [-0.5, 'kilogram', `-0,5${NBSP}kg`],
  [0, 'gram', `0${NBSP}g`],
  [-0, 'gram', `0${NBSP}g`],
  [0.01, 'gram', `0,01${NBSP}g`],
])('quantityText(%j, %j) is %j', (value, unit, expected) => {
  expect(quantityText(value, unit)).toBe(expected)
})

test.each([
  ['a bad unit', 1, 'stone'],
  ['a unit that is an Object.prototype key', 1, 'constructor'],
  ['a missing unit', 1, undefined],
  ['a string value', '1', 'gram'],
  ['a missing value', null, 'gram'],
  ['NaN', Number.NaN, 'gram'],
  ['Infinity', Number.POSITIVE_INFINITY, 'gram'],
  ['a third decimal', 1.234, 'gram'],
  ['a half hundredth', 0.005, 'gram'],
  ['exponent form', 1e21, 'gram'],
])('quantityText is null for %s', (_name, value, unit) => {
  expect(quantityText(value, unit)).toBeNull()
})

test.each([
  ['undefined', undefined],
  ['an empty list', []],
  ['a null entry', [null]],
  ['a number entry', [5]],
  ['an entry without fields', [{}]],
  ['a bad unit', [{ unit: 'stone', quantity: 1 }]],
  ['a unit that is an Object.prototype key', [{ unit: 'constructor', quantity: 1 }]],
  ['a string quantity', [{ unit: 'gram', quantity: '5' }]],
  ['a missing quantity', [{ unit: 'gram' }]],
  ['NaN', [{ unit: 'gram', quantity: Number.NaN }]],
  ['Infinity', [{ unit: 'gram', quantity: Number.POSITIVE_INFINITY }]],
  ['an off-grid figure', [{ unit: 'gram', quantity: 1.005 }]],
  ['an all-zero list', [{ unit: 'gram', quantity: 0 }]],
  ['a readable entry next to an unreadable one', [{ unit: 'gram', quantity: 5 }, { unit: 'stone', quantity: 1 }]],
])('totalText is null for %s', (_name, list) => {
  expect(totalText(list)).toBeNull()
})

test('totalText skips a zero next to a readable entry', () => {
  expect(totalText([{ unit: 'gram', quantity: 0 }, { unit: 'unit', quantity: 3 }])).toBe(`3${NBSP}u`)
})

test('totalText reads one Unit', () => {
  expect(totalText([{ unit: 'kilogram', quantity: 1.25 }])).toBe(`1,25${NBSP}kg`)
})

test('totalText keeps the order it was given', () => {
  const unit = { unit: 'unit', quantity: 3 }
  const kilogram = { unit: 'kilogram', quantity: 2 }
  expect(totalText([unit, kilogram])).toBe(`3${NBSP}u · 2${NBSP}kg`)
  expect(totalText([kilogram, unit])).toBe(`2${NBSP}kg · 3${NBSP}u`)
})
