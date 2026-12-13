/** `quantityText`: a quantity from the API in its Product's Unit, or null when it cannot be read. */

import { expect, test } from 'vitest'
import { quantityText } from './quantityText'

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
