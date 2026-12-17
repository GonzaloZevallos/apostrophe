/**
 * `entryVarietyChoice` (pure): what the Stock entry's Variety Selector is given, from the two
 * queries that feed it. `selected` is never a value present in `options`, and an unlisted
 * Variety is never offered.
 */

import { expect, test } from 'vitest'
import { entryVarietyChoice, quantityUnitOf, type UnitRows, type VarietyList } from './stockEntryChoice'

const LISTED = [
  { id: 2, name: 'Zeta' },
  { id: 1, name: 'Alfa' },
]
const ARCHIVED = [{ id: 9, name: 'Vieja' }]

const done = (data: VarietyList['data']): VarietyList => ({ status: 'success', data })
const pending: VarietyList = { status: 'pending', data: undefined }
const failed: VarietyList = { status: 'error', data: undefined }

test('listed Varieties are the options, in name order, with no selected', () => {
  const choice = entryVarietyChoice(undefined, done(LISTED), pending)
  expect(choice).toEqual({
    kind: 'ready',
    options: [
      { value: '1', label: 'Alfa' },
      { value: '2', label: 'Zeta' },
    ],
  })
})

test('a pending list, or a failed first load, is loading', () => {
  expect(entryVarietyChoice(undefined, pending, pending).kind).toBe('loading')
  expect(entryVarietyChoice(undefined, failed, pending).kind).toBe('loading')
  expect(entryVarietyChoice(1, failed, done(ARCHIVED)).kind).toBe('loading')
})

test('a failed refresh that still has data keeps the list ready', () => {
  expect(entryVarietyChoice(undefined, { status: 'error', data: LISTED }, pending).kind).toBe('ready')
})

test('an entry whose Variety is listed has no selected', () => {
  const choice = entryVarietyChoice(1, done(LISTED), pending)
  expect(choice.kind).toBe('ready')
  expect(choice.selected).toBeUndefined()
})

test('an entry whose Variety is archived gets selected from the archived list, and it is never offered', () => {
  const choice = entryVarietyChoice(9, done(LISTED), done(ARCHIVED))
  expect(choice.kind).toBe('ready')
  expect(choice.selected).toEqual({ value: '9', label: 'Vieja' })
  expect(choice.options.map((option) => option.value)).not.toContain('9')
})

test('an unlisted entry Variety with the archived list pending is loading; failed is failed', () => {
  expect(entryVarietyChoice(9, done(LISTED), pending).kind).toBe('loading')
  const choice = entryVarietyChoice(9, done(LISTED), failed)
  expect(choice.kind).toBe('failed')
  expect(choice.options.map((option) => option.value)).toEqual(['1', '2'])
})

test('an empty successful list is ready with no options', () => {
  expect(entryVarietyChoice(undefined, done([]), pending)).toEqual({ kind: 'ready', options: [] })
})

const rows = (data: UnitRows['data']): UnitRows => ({ status: 'success', data })
const unitFailed: UnitRows = { status: 'error', data: undefined }
const unitPending: UnitRows = { status: 'pending', data: undefined }

test('quantityUnitOf: no Product chosen yet is none', () => {
  expect(quantityUnitOf(undefined, rows([{ id: 1, unit: 'kilogram' }]), unitPending)).toEqual({ kind: 'none' })
})

test('quantityUnitOf: a listed Product with a valid unit is ready with that unit', () => {
  expect(quantityUnitOf(1, rows([{ id: 1, unit: 'kilogram' }]), unitPending)).toEqual({
    kind: 'ready',
    unit: 'kilogram',
  })
})

test('quantityUnitOf: a listed query in error is failed even when stale data holds the row', () => {
  const stale: UnitRows = { status: 'error', data: [{ id: 1, unit: 'kilogram' }] }
  expect(quantityUnitOf(1, stale, unitPending)).toEqual({ kind: 'failed' })
  expect(quantityUnitOf(1, unitFailed, unitPending)).toEqual({ kind: 'failed' })
})

test('quantityUnitOf: a listed query with no data yet is loading', () => {
  expect(quantityUnitOf(1, unitPending, unitPending)).toEqual({ kind: 'loading' })
})

test('quantityUnitOf: a listed row with an unknown or missing unit is notFound, never gram', () => {
  expect(quantityUnitOf(1, rows([{ id: 1, unit: 'yard' }]), unitPending)).toEqual({ kind: 'notFound' })
  expect(quantityUnitOf(1, rows([{ id: 1, unit: undefined }]), unitPending)).toEqual({ kind: 'notFound' })
  expect(quantityUnitOf(1, rows([{ id: 1, unit: 'constructor' }]), unitPending)).toEqual({ kind: 'notFound' })
})

test('quantityUnitOf: an archived-only Product is read from the archived rows', () => {
  expect(quantityUnitOf(9, rows([{ id: 1, unit: 'gram' }]), rows([{ id: 9, unit: 'liter' }]))).toEqual({
    kind: 'ready',
    unit: 'liter',
  })
  expect(quantityUnitOf(9, rows([]), rows([{ id: 9, unit: 'yard' }]))).toEqual({ kind: 'notFound' })
})

test('quantityUnitOf: an unlisted Product waits for the archived query, fails with it, or is notFound', () => {
  expect(quantityUnitOf(9, rows([]), unitPending)).toEqual({ kind: 'loading' })
  expect(quantityUnitOf(9, rows([]), unitFailed)).toEqual({ kind: 'failed' })
  expect(quantityUnitOf(9, rows([]), rows([{ id: 3, unit: 'gram' }]))).toEqual({ kind: 'notFound' })
})
