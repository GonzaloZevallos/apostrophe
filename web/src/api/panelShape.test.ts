/**
 * The fixture's period shapes (`web/src/api/fixtures/panel.json`): Hoy has no gift cost
 * and Semana and Mes have it, none carries a summed quantity, and every `gift_cost` is a
 * valid flag combination.
 */

import { describe, expect, test } from 'vitest'
import panelFixture from './fixtures/panel.json'
import { NetworkError } from './client'
import { panelMixed } from './fixtures/unitVariants'
import { toPanelView, type PanelAnswer, type PanelGiftCost } from './panel'
import { GIFT_COSTS } from '../test-panelBuilders'

function isValidGiftCost(gift: PanelGiftCost): boolean {
  if (gift.all_pending && !gift.any_pending) return false
  if (gift.amount === null) return gift.all_pending
  return !gift.all_pending && gift.amount >= 0
}

test('Hoy has no gift cost and Semana and Mes have it; no period carries a summed quantity', () => {
  expect(Object.keys(panelFixture.periods.today)).not.toContain('gift_cost')
  expect(Object.keys(panelFixture.periods.today)).not.toContain('quantity_gifted')
  expect(Object.keys(panelFixture.periods.today)).not.toContain('quantity_sold')
  for (const period of [panelFixture.periods.week, panelFixture.periods.month]) {
    expect(Object.keys(period)).toContain('gift_cost')
    expect(Object.keys(period)).not.toContain('quantity_gifted')
    expect(Object.keys(period)).not.toContain('quantity_sold')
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

describe('the Sold of every period', () => {
  test('the real fixture builds one gram entry in hundredths per period, productUnits as sent', () => {
    const view = toPanelView(freshPanel())
    expect(view.periods.today.sold).toEqual({ byUnit: [{ unit: 'gram', quantity: 1000 }], productUnits: ['gram'] })
    expect(view.periods.week.sold).toEqual({ byUnit: [{ unit: 'gram', quantity: 2800 }], productUnits: ['gram'] })
    expect(view.periods.month.sold).toEqual({ byUnit: [{ unit: 'gram', quantity: 1400 }], productUnits: ['gram'] })
  })

  test('panelMixed keeps the mixed list in the order it came, in Today, Week and Month', () => {
    const view = toPanelView(structuredClone(panelMixed))
    for (const period of [view.periods.today, view.periods.week, view.periods.month]) {
      expect(period.sold).toEqual({
        byUnit: [
          { unit: 'unit', quantity: 300 },
          { unit: 'kilogram', quantity: 150 },
        ],
        productUnits: ['unit', 'gram', 'kilogram'],
      })
    }
  })

  test('a stale server that still sends the summed quantities reaches no view period', () => {
    const wire = freshPanel()
    const stale: Record<string, unknown> = { quantity_sold: 1, quantity_gifted: 1 }
    wire.periods = {
      today: { ...wire.periods.today, ...stale },
      week: { ...wire.periods.week, ...stale },
      month: { ...wire.periods.month, ...stale },
    }
    const baseKeys = [
      'average_sale',
      'cash',
      'cost_of_goods',
      'end',
      'expenses',
      'pending_cost',
      'profit',
      'profit_pending',
      'purchases',
      'sales',
      'sales_count',
      'shortfall',
      'sold',
      'start',
      'withdrawals',
    ]
    const view = toPanelView(wire)
    expect(Object.keys(view.periods.today).sort()).toEqual(baseKeys)
    expect(Object.keys(view.periods.week).sort()).toEqual([...baseKeys, 'gift_cost'].sort())
    expect(Object.keys(view.periods.month).sort()).toEqual([...baseKeys, 'gift_cost'].sort())
  })

  test('the scalar sold, the list it came from and the gifted quantity are absent from every view period', () => {
    const view = toPanelView(structuredClone(panelMixed))
    for (const period of [view.periods.today, view.periods.week, view.periods.month]) {
      const keys = Object.keys(period)
      expect(keys).not.toContain('quantity_sold')
      expect(keys).not.toContain('quantity_sold_by_unit')
      expect(keys).not.toContain('quantity_gifted')
    }
  })
})

describe('a Sold that cannot be read refuses the whole read with a plain Error', () => {
  const fresh = (): PanelAnswer => structuredClone(panelMixed)

  function refusal(wire: PanelAnswer): Error {
    try {
      toPanelView(wire)
    } catch (error) {
      if (error instanceof Error) return error
    }
    throw new Error('toPanelView did not refuse')
  }

  test.each(['today', 'week', 'month'] as const)('an unreadable Sold quantity in %s', (period) => {
    const wire = fresh()
    wire.periods[period].quantity_sold_by_unit = [{ unit: 'unit', quantity: -7.77 }]
    const error = refusal(wire)
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error.message).toBe('sold quantity is not a readable quantity')
    expect(error.message).not.toContain('7.77')
  })

  test('an unknown Unit in a Sold list', () => {
    const wire = fresh()
    wire.periods.month.quantity_sold_by_unit = [{ unit: 'furlong', quantity: 1 }]
    const error = refusal(wire)
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error.message).toBe('sold entry has an unknown Unit')
    expect(error.message).not.toContain('furlong')
  })

  test('an unknown Unit in product_units', () => {
    const wire = fresh()
    wire.product_units = ['unit', 'furlong']
    const error = refusal(wire)
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error.message).toBe('product units have an unknown Unit')
    expect(error.message).not.toContain('furlong')
  })

  test('a repeated Unit in product_units', () => {
    const wire = fresh()
    wire.product_units = ['unit', 'unit']
    const error = refusal(wire)
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error.message).toBe('product units repeat a Unit')
  })

  test('a missing product_units', () => {
    const wire = fresh()
    Reflect.deleteProperty(wire, 'product_units')
    const error = refusal(wire)
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error.message).toBe('product units are not a list')
  })

  test('a repeated product_units Unit with a bad Sold quantity refuses on product_units first', () => {
    const wire = fresh()
    wire.product_units = ['unit', 'unit']
    wire.periods.today.quantity_sold_by_unit = [{ unit: 'unit', quantity: -1 }]
    expect(refusal(wire).message).toBe('product units repeat a Unit')
  })
})
