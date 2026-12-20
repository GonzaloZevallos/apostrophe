/**
 * `readFeedback` at the module seam: a closed union of `common:` toast keys and the
 * fixed gone notice, never an arbitrary value trusted off `location.state`
 * (open review finding: a `Notice` that renders any string it is handed).
 */

import { expect, test } from 'vitest'
import { GONE_NOTICE } from '../api/refusals'
import {
  clearSaleJustSaved,
  gone,
  newSaleFor,
  openingCustomerIdOf,
  readFeedback,
  readNewSaleState,
  SALE_SAVED,
  saleJustSaved,
  TOAST_MESSAGES,
  toast,
} from './feedback'
import { SALES } from '../routes'
import { inAppState } from './inAppState'

const TOAST_KEYS = [
  'common:customerSaved',
  'common:saleDeleted',
  'common:saleDeletedStockBack',
  'common:entrySaved',
  'common:entryDeleted',
] as const

test.each(TOAST_KEYS)('round-trips the toast key %s through toast() and readFeedback', (key) => {
  expect(readFeedback(toast(key))).toEqual({ kind: 'toast', message: key })
})

test('the closed set is exactly the five success keys', () => {
  expect([...TOAST_MESSAGES]).toEqual([...TOAST_KEYS])
})

test.each([
  ['an English toast word', { toast: 'Customer saved' }],
  ['an unknown key', { toast: 'common:notAKey' }],
  ['a key from another namespace', { toast: 'refusals:goneNotice' }],
  ['a number', { toast: 7 }],
  ['null', { toast: null }],
  ['a malformed object', { toast: { key: 'common:customerSaved' } }],
  ['the saved key as a toast', { toast: SALE_SAVED }],
  ['a notice that is not the gone text', { notice: 'cualquier cosa' }],
  ['a notice that is a key', { notice: 'common:customerSaved' }],
])('readFeedback yields null for %s, without throwing', (_name, state) => {
  expect(() => readFeedback(state)).not.toThrow()
  expect(readFeedback(state)).toBeNull()
})

// A stale English toast renders nothing (intended); the gone notice is accepted only as its key.
test('accepts the fixed gone notice, carried as its key string', () => {
  expect(gone()).toEqual({ notice: 'refusals:goneNotice' })
  expect(readFeedback(gone())).toEqual({ kind: 'notice', refusal: GONE_NOTICE })
})

test('reads the gone notice back after a structured clone of history state', () => {
  expect(readFeedback(structuredClone(gone()))).toEqual({ kind: 'notice', refusal: GONE_NOTICE })
})

test('rejects a state with neither key, and a non-object state', () => {
  expect(readFeedback({})).toBeNull()
  expect(readFeedback(null)).toBeNull()
  expect(readFeedback(7)).toBeNull()
  expect(readFeedback('common:customerSaved')).toBeNull()
})

test('saleJustSaved writes a marker readFeedback turns into the "saved" kind', () => {
  expect(readFeedback(saleJustSaved())).toEqual({ kind: 'saved', message: SALE_SAVED })
})

test('rejects a falsy or wrongly-typed "just saved" marker — never shows Deshacer from a guess', () => {
  expect(readFeedback({ saleJustSaved: false })).toBeNull()
  expect(readFeedback({ saleJustSaved: 'true' })).toBeNull()
})

test('clearSaleJustSaved is state readFeedback no longer recognises', () => {
  expect(readFeedback(clearSaleJustSaved())).toBeNull()
})

test('newSaleFor carries only the customer id, which readNewSaleState reads back', () => {
  const state = newSaleFor('cust-1')
  expect(state).toEqual({ customerId: 'cust-1' })
  expect(readNewSaleState(state)).toBe('cust-1')
})

test('readNewSaleState rejects a missing, empty, non-string or absent-object id', () => {
  expect(readNewSaleState({})).toBeNull()
  expect(readNewSaleState({ customerId: '' })).toBeNull()
  expect(readNewSaleState({ customerId: 42 })).toBeNull()
  expect(readNewSaleState(null)).toBeNull()
  expect(readNewSaleState('cust-1')).toBeNull()
})

test('openingCustomerIdOf reads a plain positive integer id from the entry state', () => {
  expect(openingCustomerIdOf(newSaleFor('7'))).toBe(7)
  expect(openingCustomerIdOf({ ...inAppState({ pathname: SALES }), ...newSaleFor('120') })).toBe(120)
})

test.each([
  ['zero', '0'],
  ['negative', '-3'],
  ['trailing letters', '7x'],
  ['letters', 'abc'],
  ['exponent', '1e1'],
  ['leading space', ' 7'],
  ['decimal', '7.0'],
  ['hex', '0x7'],
  ['leading zero', '07'],
  ['above the safe integers', String(Number.MAX_SAFE_INTEGER) + '0'],
  ['empty', ''],
])('openingCustomerIdOf opens with no Customer for %s', (_name, id) => {
  expect(openingCustomerIdOf(newSaleFor(id))).toBeNull()
})

test.each([
  ['no state', undefined],
  ['null', null],
  ['a number id', { customerId: 7 }],
  ['no id', inAppState({ pathname: SALES })],
])('openingCustomerIdOf opens with no Customer for %s', (_name, state) => {
  expect(openingCustomerIdOf(state)).toBeNull()
})
