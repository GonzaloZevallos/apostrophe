/**
 * The fixture's period shapes (`web/src/api/fixtures/panel.json`): Hoy keeps the gifted
 * quantity and has no gift cost; Semana and Mes have the gift cost and no gifted quantity,
 * and every `gift_cost` is a valid flag combination.
 */

import { expect, test } from 'vitest'
import panelFixture from './fixtures/panel.json'
import { toPanelView, type PanelAnswer, type PanelGiftCost } from './panel'
import { GIFT_COSTS } from '../test-panelBuilders'

function isValidGiftCost(gift: PanelGiftCost): boolean {
  if (gift.all_pending && !gift.any_pending) return false
  if (gift.amount === null) return gift.all_pending
  return !gift.all_pending && gift.amount >= 0
}

test('Hoy has the gifted quantity and no gift cost; Semana and Mes the opposite', () => {
  expect(Object.keys(panelFixture.periods.today)).toContain('quantity_gifted')
  expect(Object.keys(panelFixture.periods.today)).not.toContain('gift_cost')
  for (const period of [panelFixture.periods.week, panelFixture.periods.month]) {
    expect(Object.keys(period)).toContain('gift_cost')
    expect(Object.keys(period)).not.toContain('quantity_gifted')
    expect(Object.keys(period.gift_cost).sort()).toEqual(['all_pending', 'amount', 'any_pending'])
  }
})

test("the fixture's gift costs are valid flag combinations", () => {
  expect(isValidGiftCost(panelFixture.periods.week.gift_cost)).toBe(true)
  expect(isValidGiftCost(panelFixture.periods.month.gift_cost)).toBe(true)
})

test("every variant the builder offers is a valid flag combination", () => {
  for (const gift of Object.values(GIFT_COSTS)) expect(isValidGiftCost(gift)).toBe(true)
})

test('the check refuses a null amount without all_pending, and all_pending without any_pending', () => {
  expect(isValidGiftCost({ amount: null, any_pending: true, all_pending: false })).toBe(false)
  expect(isValidGiftCost({ amount: 0, any_pending: true, all_pending: true })).toBe(false)
  expect(isValidGiftCost({ amount: null, any_pending: false, all_pending: true })).toBe(false)
  expect(isValidGiftCost({ amount: -1, any_pending: false, all_pending: false })).toBe(false)
})

const freshPanel = (): PanelAnswer => structuredClone(panelFixture) as PanelAnswer

test('toPanelView keeps a two-entry reason list in the order it came, never sorted', () => {
  const wire = freshPanel()
  const entries = [
    { unit: 'gram', quantity: 5 },
    { unit: 'unit', quantity: 1 },
  ]
  const line = wire.periods.week.withdrawals[0]
  if (line === undefined) throw new Error('fixture has no reason line')
  line.pending_quantity_by_unit = entries
  expect(toPanelView(wire).periods.week.withdrawals[0]?.pending_by_unit).toEqual(entries)
})

test.each([
  ['a negative quantity', [{ unit: 'gram', quantity: -1 }]],
  ['a non-numeric quantity', [{ unit: 'gram', quantity: '3' }]],
  ['an unknown Unit', [{ unit: 'furlong', quantity: 1 }]],
])('toPanelView refuses the whole read on %s in a reason line', (_label, bad) => {
  for (const period of ['today', 'week', 'month'] as const) {
    const wire = freshPanel()
    const line = wire.periods[period].withdrawals[0]
    if (line === undefined) throw new Error('fixture has no reason line')
    Reflect.set(line, 'pending_quantity_by_unit', bad)
    expect(() => toPanelView(wire)).toThrow(Error)
  }
})

test('toPanelView reads month_profit as a by-Unit list, [] for nothing pending', () => {
  const wire = freshPanel()
  expect(toPanelView(wire).today.month_profit.pending_by_unit).toEqual([])
  const entries = [
    { unit: 'gram', quantity: 5 },
    { unit: 'unit', quantity: 1 },
  ]
  wire.today.month_profit.pending_quantity_by_unit = entries
  expect(toPanelView(wire).today.month_profit.pending_by_unit).toEqual(entries)
})

test.each([
  ['a negative quantity', [{ unit: 'gram', quantity: -1 }]],
  ['a non-numeric quantity', [{ unit: 'gram', quantity: '3' }]],
  ['an unknown Unit', [{ unit: 'furlong', quantity: 1 }]],
])('toPanelView refuses the whole read on %s in month_profit', (_label, bad) => {
  const wire = freshPanel()
  Reflect.set(wire.today.month_profit, 'pending_quantity_by_unit', bad)
  expect(() => toPanelView(wire)).toThrow(Error)
})
