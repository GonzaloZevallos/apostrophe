/** The by-Unit pending views of `GET /analysis`: the mappers, the gate on every pending quantity and
 * the legacy lift, against the frozen `fixtures/analysis.json` (cloned, never edited). */

import { describe, expect, test } from 'vitest'
import analysisFixture from './fixtures/analysis.json'
import {
  assertPendingReadable,
  legacyPendingByUnit,
  toAnalysisView,
  toReasonCostView,
  type Analysis,
} from './analysis'

const fresh = (): Analysis => structuredClone(analysisFixture)
const grams = (quantity: number) => [{ unit: 'gram', quantity }]
const UNREADABLE = 'pending quantity is not a readable quantity'

describe('toAnalysisView', () => {
  test('maps every pending figure of the fixture to gram lists and figures', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)

    expect(view.month.average_margin.pending).toEqual({ quantity: 2.5, unit: 'gram' })
    expect(view.month.shortfall?.pending_by_unit).toEqual(grams(1))
    expect(view.month.withdrawals.map((w) => w.pending_by_unit)).toEqual([grams(0.5), grams(0)])
    expect(view.month.products.map((p) => p.cost.pending)).toEqual([
      { quantity: 0, unit: 'gram' },
      { quantity: 2.5, unit: 'gram' },
      { quantity: 0, unit: 'gram' },
    ])
    expect(view.month.products.map((p) => p.margin.pending.quantity)).toEqual([0, 2.5, 0])
    expect(view.weeks.map((w) => w.profit.pending_by_unit)).toEqual(
      wire.weeks.map((w) => grams(w.profit.pending_quantity)),
    )
    expect(view.weeks.map((w) => w.cost_of_goods.pending_by_unit)).toEqual(
      wire.weeks.map((w) => grams(w.cost_of_goods.pending_quantity)),
    )
    expect(view.months.map((m) => m.profit.pending_by_unit)).toEqual(
      wire.months.map((m) => grams(m.profit.pending_quantity)),
    )
    expect(view.since_first_record?.profit.pending_by_unit).toEqual(grams(9.5))
    expect(view.since_first_record?.shortfall?.pending_by_unit).toEqual(grams(3))
  })

  test('copies amount, all_pending and pending as they came', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)
    expect(view.month.shortfall?.amount).toBe(wire.month.shortfall?.amount)
    expect(view.month.shortfall?.all_pending).toBe(false)
    expect(view.month.withdrawals[0]).toMatchObject({ amount: null, pending: true })
    expect(view.weeks[5]?.profit.amount).toBe(wire.weeks[5]?.profit.amount)
    expect(view.today).toBe(wire.today)
  })

  test('a pending row with a zero quantity passes through unrepaired', () => {
    const wire = fresh()
    const reason = wire.month.withdrawals[1]
    if (reason === undefined) throw new Error('fixture has no second reason')
    Reflect.set(reason, 'pending', true)
    const view = toAnalysisView(wire)
    expect(view.month.withdrawals[1]).toMatchObject({ pending: true, pending_by_unit: grams(0) })
  })

  const BAD: readonly (readonly [string, unknown])[] = [
    ['NaN', Number.NaN],
    ['-1', -1],
    ['0.001', 0.001],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['undefined', undefined],
    ["'3.5'", '3.5'],
  ]

  /** Each path names the object that holds a `pending_quantity` in a fresh clone. */
  const PATHS: readonly (readonly [string, (wire: Analysis) => object | null | undefined])[] = [
    ['profit of a week', (w) => w.weeks[0]?.profit],
    ['profit of a month row', (w) => w.months[0]?.profit],
    ['profit since the first record', (w) => w.since_first_record?.profit],
    ['cost of goods', (w) => w.weeks[0]?.cost_of_goods],
    ['shortfall', (w) => w.month.shortfall],
    ['a withdrawal reason', (w) => w.month.withdrawals[0]],
    ['average margin', (w) => w.month.average_margin],
    ["a Product's cost", (w) => w.month.products[0]?.cost],
    ["a Product's margin", (w) => w.month.products[0]?.margin],
  ]

  describe.each(PATHS)('%s', (_path, holder) => {
    test.each(BAD)('%s is refused with the plain error', (_label, value) => {
      const wire = fresh()
      const target = holder(wire)
      if (target === null || target === undefined) throw new Error('fixture lacks the path')
      Reflect.set(target, 'pending_quantity', value)
      expect(() => toAnalysisView(wire)).toThrow(
        expect.objectContaining({ constructor: Error, message: UNREADABLE }),
      )
    })
  })
})

describe('toReasonCostView', () => {
  const reason = { reason_id: 1, name: 'Marketing', amount: null, pending: true, pending_quantity: 0.5 }

  test('lifts the quantity to a gram list', () => {
    expect(toReasonCostView(reason)).toEqual({
      reason_id: 1,
      name: 'Marketing',
      amount: null,
      pending: true,
      pending_by_unit: grams(0.5),
    })
  })

  test('throws on -1', () => {
    expect(() => toReasonCostView({ ...reason, pending_quantity: -1 })).toThrow(UNREADABLE)
  })
})

describe('legacyPendingByUnit', () => {
  test('lifts a scalar to grams, as a list or as a Product figure', () => {
    expect(legacyPendingByUnit(2.5)).toEqual(grams(2.5))
    expect(legacyPendingByUnit(2.5, 'product')).toEqual({ quantity: 2.5, unit: 'gram' })
  })

  test('never throws, not even on NaN', () => {
    expect(() => legacyPendingByUnit(Number.NaN)).not.toThrow()
    expect(() => legacyPendingByUnit(Number.NaN, 'product')).not.toThrow()
  })
})

describe('assertPendingReadable', () => {
  test.each([0, 0.01, 2.5, 1234567.89])('accepts %s', (n) => {
    expect(() => assertPendingReadable(n)).not.toThrow()
  })

  test('refuses with a plain Error that carries no data', () => {
    let caught: unknown
    try {
      assertPendingReadable(-1)
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(Error)
    expect(Object.getPrototypeOf(caught)).toBe(Error.prototype)
    expect(caught).toHaveProperty('message', UNREADABLE)
    expect(caught).not.toHaveProperty('cause')
  })
})
