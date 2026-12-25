/**
 * `accountEntry` reads history state, which is untrusted: it answers the Customer card a Sale was
 * opened from, or `null`, and never throws.
 */

import { expect, test } from 'vitest'
import { CUSTOMER, CUSTOMERS, CUSTOMER_NEW, CUSTOMER_PAYMENT, SALES, pathTo } from '../routes'
import { FROM_ACCOUNT, accountEntry } from './accountEntry'

const card = pathTo(CUSTOMER, { id: 7 })

test('the marker with the path of a Customer card answers that path', () => {
  expect(FROM_ACCOUNT).toEqual({ enteredFrom: 'customer' })
  expect(accountEntry({ ...FROM_ACCOUNT, from: card })).toBe(card)
})

test('another marker answers null', () => {
  expect(accountEntry({ enteredFrom: 'settings', from: card })).toBeNull()
  expect(accountEntry({ from: card })).toBeNull()
})

test.each([CUSTOMERS, CUSTOMER_NEW, SALES, pathTo(CUSTOMER_PAYMENT, { id: 7 }), '', 'nowhere'])(
  'a path that is not a Customer card (%s) answers null',
  (from) => {
    expect(accountEntry({ ...FROM_ACCOUNT, from })).toBeNull()
  },
)

test.each([null, undefined, 'customer', 7, {}, FROM_ACCOUNT, { ...FROM_ACCOUNT, from: 7 }, { ...FROM_ACCOUNT, from: null }])(
  'malformed state (%j) answers null',
  (state) => {
    expect(accountEntry(state)).toBeNull()
  },
)
