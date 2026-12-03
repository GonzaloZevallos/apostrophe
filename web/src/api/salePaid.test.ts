/**
 * The hand-written `paid` of every sale the front fakes: a number only on a part-paid sale,
 * where it and `still_owed` add up to the total, and `null` in every other state. The sum is
 * only checked here, never made.
 */

import { expect, test } from 'vitest'
import { UNKNOWN_PAYMENT_SALES } from '../mobile-standard/statesSales.ts'
import { saleWith } from '../screens/ventas/saleWith.ts'
import saleFixture from './fixtures/sale.json'
import saleDetailFixture from './fixtures/sale-detail.json'
import saleDetailGiftFixture from './fixtures/sale-detail-gift.json'
import type { Sale } from './sales.ts'

interface Figures {
  payment_state: string | null
  still_owed: number | null
  paid: number | null
  total: number
}

const STATES: readonly Sale['payment_state'][] = ['paid', 'unpaid', 'part_paid', null]

const SOURCES: readonly (readonly [string, Figures])[] = [
  ['sale.json', saleFixture],
  ['sale-detail.json', saleDetailFixture],
  ['sale-detail-gift.json', saleDetailGiftFixture],
  ...UNKNOWN_PAYMENT_SALES.map((sale, index) => [`UNKNOWN_PAYMENT_SALES[${index}]`, sale] as const),
  ...STATES.map((state) => [`saleWith(${String(state)})`, saleWith(state)] as const),
]

test.each(SOURCES)('%s: paid is set only when part-paid, and then adds up to the total', (_name, sale) => {
  if (sale.payment_state === 'part_paid') {
    expect(sale.paid).not.toBeNull()
    expect((sale.paid ?? 0) + (sale.still_owed ?? 0)).toBe(sale.total)
  } else {
    expect(sale.paid).toBeNull()
  }
})

test('the shared fakes include a part-paid sale, so the sum above is exercised', () => {
  expect(SOURCES.some(([, sale]) => sale.payment_state === 'part_paid')).toBe(true)
})
