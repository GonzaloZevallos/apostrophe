/** `rowCostParts` / `reasonCostParts` / `amountParts` (plain unit test): the one place an Análisis cost line becomes text. */

import { expect, test } from 'vitest'
import { moneyFormatter } from '../format/money'
import { amountParts, productAmountParts, reasonCostParts, rowCostParts } from './analisisCost'

const money = moneyFormatter({ symbol: '$', decimals: 0 })

test('a fully pending figure has no amount, only its grams as the marker', () => {
  expect(rowCostParts({ amount: 0, pending_by_unit: [{ unit: 'gram', quantity: 4 }], all_pending: true }, money)).toEqual({
    amount: null,
    marker: '4 g without cost',
    none: null,
  })
  expect(rowCostParts({ amount: 0, pending_by_unit: [{ unit: 'gram', quantity: 2.5 }], all_pending: true }, money)).toEqual({
    amount: null,
    marker: '2,5 g without cost',
    none: null,
  })
})

test('a partly pending figure has its amount and a marker with its own grams', () => {
  expect(rowCostParts({ amount: 9000, pending_by_unit: [{ unit: 'gram', quantity: 2.5 }], all_pending: false }, money)).toEqual({
    amount: '$ 9.000',
    marker: ' and 2,5 g without cost',
    none: null,
  })
})

test('a fully costed figure has its amount and no marker, and a real $0 keeps its $ 0', () => {
  expect(rowCostParts({ amount: 1500, pending_by_unit: [], all_pending: false }, money)).toEqual({
    amount: '$ 1.500',
    marker: '',
    none: null,
  })
  expect(rowCostParts({ amount: 0, pending_by_unit: [], all_pending: false }, money)).toEqual({
    amount: '$ 0',
    marker: '',
    none: null,
  })
})

test('it follows all_pending, not the amount: a costed $0 with pending grams keeps its $ 0', () => {
  expect(rowCostParts({ amount: 0, pending_by_unit: [{ unit: 'gram', quantity: 1 }], all_pending: false }, money)).toEqual({
    amount: '$ 0',
    marker: ' and 1 g without cost',
    none: null,
  })
})

test('amountParts marks a plain amount only when grams are pending', () => {
  expect(amountParts(236500, [], money)).toEqual({ amount: '$ 236.500', marker: '', none: null })
  expect(amountParts(236500, [{ unit: 'gram', quantity: 1 }], money)).toEqual({ amount: '$ 236.500', marker: ' and 1 g without cost', none: null })
})

const kgAndUnit = [
  { unit: 'kilogram', quantity: 1.5 },
  { unit: 'unit', quantity: 3 },
] as const

test('a non-gram list shows each Unit with its own abbreviation, apart by the middle dot', () => {
  expect(amountParts(9000, kgAndUnit, money)).toEqual({
    amount: '$ 9.000',
    marker: ' and 1,5\u00a0kg · 3\u00a0u without cost',
    none: null,
  })
})

test('a fully pending non-gram figure has the no-cost form, without the leading "and"', () => {
  expect(rowCostParts({ amount: 0, pending_by_unit: kgAndUnit, all_pending: true }, money)).toEqual({
    amount: null,
    marker: '1,5\u00a0kg · 3\u00a0u without cost',
    none: null,
  })
})

test('a list whose every entry is 0 has no marker', () => {
  expect(amountParts(100, [{ unit: 'kilogram', quantity: 0 }], money).marker).toBe('')
})

test('a withdrawal reason with a null amount has only its quantities, never "$ 0"', () => {
  const line = { reason_id: 1, name: 'Gifts', amount: null, pending: true, pending_by_unit: kgAndUnit }
  expect(reasonCostParts(line, money)).toEqual({
    amount: null,
    marker: '1,5\u00a0kg · 3\u00a0u without cost',
    none: null,
  })
  expect(reasonCostParts({ ...line, amount: 500, pending_by_unit: [] }, money)).toEqual({
    amount: '$ 500',
    marker: '',
    none: null,
  })
})

test('a figure the backend calls all-pending with nothing to list refuses to draw a bare mark', () => {
  expect(() => rowCostParts({ amount: 0, pending_by_unit: [], all_pending: true }, money)).toThrow(
    'no pending quantity to show',
  )
  expect(() =>
    reasonCostParts({ reason_id: 1, name: 'Gifts', amount: null, pending: true, pending_by_unit: [] }, money),
  ).toThrow('no pending quantity to show')
})

test('a Product cost carries one quantity in its own Unit, and nothing for 0', () => {
  expect(productAmountParts(500, { quantity: 1.25, unit: 'kilogram' }, money)).toEqual({
    amount: '$ 500',
    marker: ' and 1,25\u00a0kg without cost',
    none: null,
  })
  expect(productAmountParts(500, { quantity: 0, unit: 'kilogram' }, money).marker).toBe('')
})
