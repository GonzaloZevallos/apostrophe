import { expect, test } from 'vitest'
import { CREATE_CUSTOMER_FLOOR, createEntryOf, type Over } from './createEntry'

const PREFILL = { name: 'Ma', phone: '' }

test('a level-1 create is floor 1 and closes one step, carrying its token and saved', () => {
  const over: Over = { kind: 'create', prefill: PREFILL, token: 4, saved: true }
  expect(createEntryOf(over)).toEqual({ floor: 1, token: 4, saved: true, close: 'one' })
})

test('the phone customer entry is floor 2 only while creating, and closes both Sheets', () => {
  expect(createEntryOf({ kind: 'customer', creating: true, saved: false, token: 3 })).toEqual({
    floor: CREATE_CUSTOMER_FLOOR,
    token: 3,
    saved: false,
    close: 'all',
  })
  expect(CREATE_CUSTOMER_FLOOR).toBe(2)
})

test('every other over has no create entry', () => {
  expect(createEntryOf({ kind: 'none' })).toBeNull()
  expect(createEntryOf({ kind: 'customer', creating: false, saved: false, token: 1 })).toBeNull()
  expect(createEntryOf({ kind: 'collect', opened: { date: '2026-10-02', total: 1 } })).toBeNull()
  expect(createEntryOf({ kind: 'line', productId: 1 })).toBeNull()
})
