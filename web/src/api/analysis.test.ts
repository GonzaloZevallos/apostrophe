/** The by-Unit pending views of `GET /analysis`: the mappers, the gate on every pending quantity,
 * against the frozen `fixtures/analysis.json` (cloned, never edited). */

import { describe, expect, test } from 'vitest'
import analysisFixture from './fixtures/analysis.json'
import { ApiError, NetworkError } from './client'
import {
  analysisEmptyNoUnits,
  analysisEmptyOneUnit,
  analysisEmptySeveralUnits,
  analysisGramWithEmptyWeek,
  analysisMixed,
  analysisMixedWithEmptyPeriods,
} from './fixtures/unitVariants'
import { toAnalysisView, toReasonCostView, type Analysis } from './analysis'
import { readSold } from './soldReaders'

const fresh = (): Analysis => structuredClone(analysisFixture)
const grams = (quantity: number) => [{ unit: 'gram', quantity }]
const UNREADABLE = 'pending quantity is not a readable quantity'

/** Finds a period by its date, so no test depends on the list order: a week by its first day, a month row by its month. */
function weekOf<Week extends { first_day: string }>(weeks: readonly Week[], firstDay: string): Week {
  const week = weeks.find((one) => one.first_day === firstDay)
  if (week === undefined) throw new Error(`no week starts on ${firstDay}`)
  return week
}

function monthOf<Row extends { month: string }>(rows: readonly Row[], month: string): Row {
  const row = rows.find((one) => one.month === month)
  if (row === undefined) throw new Error(`no month row ${month}`)
  return row
}

describe('the order of the periods', () => {
  test('lists weeks and months from the current one back, and leaves the wire as it was', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)

    expect(view.weeks.map((week) => week.first_day)).toEqual([
      '2026-09-28',
      '2026-09-21',
      '2026-09-14',
      '2026-09-07',
      '2026-08-31',
      '2026-08-24',
      '2026-08-17',
      '2026-08-10',
    ])
    expect(view.months.map((row) => row.month)).toEqual([
      '2026-10',
      '2026-09',
      '2026-08',
      '2026-07',
      '2026-06',
      '2026-05',
    ])
    expect(wire).toEqual(analysisFixture)
  })
})

describe('toAnalysisView', () => {
  test('maps every pending figure of the fixture to gram lists and figures', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)

    expect(view.month.average_margin.pending_by_unit).toEqual(grams(2.5))
    expect(view.month.shortfall?.pending_by_unit).toEqual(grams(1))
    expect(view.month.withdrawals.map((w) => w.pending_by_unit)).toEqual([grams(0.5), []])
    expect(view.month.products.map((p) => p.cost.pending)).toEqual([
      { quantity: 0, unit: 'gram' },
      { quantity: 2.5, unit: 'gram' },
      { quantity: 0, unit: 'gram' },
    ])
    expect(view.month.products.map((p) => p.margin.pending.quantity)).toEqual([0, 2.5, 0])
    expect(view.weeks).toHaveLength(wire.weeks.length)
    for (const week of view.weeks) {
      const sent = weekOf(wire.weeks, week.first_day)
      expect(week.profit.pending_by_unit).toEqual(sent.profit.pending_quantity_by_unit)
      expect(week.cost_of_goods.pending_by_unit).toEqual(sent.cost_of_goods.pending_quantity_by_unit)
    }
    expect(view.months).toHaveLength(wire.months.length)
    for (const row of view.months) {
      expect(row.profit.pending_by_unit).toEqual(monthOf(wire.months, row.month).profit.pending_quantity_by_unit)
    }
    expect(view.since_first_record?.profit.pending_by_unit).toEqual(grams(9.5))
    expect(view.since_first_record?.shortfall?.pending_by_unit).toEqual(grams(3))
  })

  test('copies amount, all_pending and pending as they came', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)
    expect(view.month.shortfall?.amount).toBe(wire.month.shortfall?.amount)
    expect(view.month.shortfall?.all_pending).toBe(false)
    expect(view.month.withdrawals[0]).toMatchObject({ amount: null, pending: true })
    expect(weekOf(view.weeks, '2026-09-14').profit.amount).toBe(weekOf(wire.weeks, '2026-09-14').profit.amount)
    expect(view.today).toBe(wire.today)
  })

  test('a pending row with an empty list passes through unrepaired', () => {
    const wire = fresh()
    const reason = wire.month.withdrawals[1]
    if (reason === undefined) throw new Error('fixture has no second reason')
    Reflect.set(reason, 'pending', true)
    const view = toAnalysisView(wire)
    expect(view.month.withdrawals[1]).toMatchObject({ pending: true, pending_by_unit: [] })
  })

  const BAD: readonly (readonly [string, unknown])[] = [
    ['NaN', Number.NaN],
    ['-1', -1],
    ['0.001', 0.001],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['undefined', undefined],
    ["'3.5'", '3.5'],
  ]

  /** Each path names the object that holds a `pending_quantity` (a Product's own figure) in a fresh clone. */
  const PATHS: readonly (readonly [string, (wire: Analysis) => object | null | undefined])[] = [
    ["a Product's cost", (w) => w.month.products[0]?.cost],
    ["a Product's margin", (w) => w.month.products[0]?.margin],
  ]

  /** Each path names the object that holds a `pending_quantity_by_unit` list in a fresh clone. */
  const LIST_PATHS: readonly (readonly [string, (wire: Analysis) => object | null | undefined])[] = [
    ['cost of goods', (w) => w.weeks[0]?.cost_of_goods],
    ['shortfall', (w) => w.month.shortfall],
    ['average margin', (w) => w.month.average_margin],
  ]

  describe.each(LIST_PATHS)('%s', (_path, holder) => {
    test.each([
      ['a negative quantity', [{ unit: 'gram', quantity: -1 }]],
      ['a non-numeric quantity', [{ unit: 'gram', quantity: '3.5' }]],
      ['an unknown Unit', [{ unit: 'furlong', quantity: 1 }]],
    ])('%s fails the whole read', (_label, bad) => {
      const wire = fresh()
      const target = holder(wire)
      if (target === null || target === undefined) throw new Error('fixture lacks the path')
      Reflect.set(target, 'pending_quantity_by_unit', bad)
      expectPlainReadError(() => toAnalysisView(wire))
    })
  })

  describe.each(PATHS)('%s', (_path, holder) => {
    test('an unknown unit beside the figure fails the whole read', () => {
      const wire = fresh()
      const target = holder(wire)
      if (target === null || target === undefined) throw new Error('fixture lacks the path')
      Reflect.set(target, 'unit', 'furlong')
      expectPlainReadError(() => toAnalysisView(wire))
    })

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

describe('the Profit figure', () => {
  const PROFITS: readonly (readonly [string, (wire: Analysis) => object | null | undefined])[] = [
    ['profit of a week', (w) => w.weeks[5]?.profit],
    ['profit of a month row', (w) => w.months[0]?.profit],
    ['profit since the first record', (w) => w.since_first_record?.profit],
  ]

  test('a week with pending reads its list as it came, and one without reads []', () => {
    const view = toAnalysisView(fresh())
    expect(weekOf(view.weeks, '2026-09-14').profit.pending_by_unit).toEqual(grams(6))
    expect(weekOf(view.weeks, '2026-08-10').profit.pending_by_unit).toEqual([])
  })

  test('keeps the order it receives, never sorting by Unit or by size', () => {
    const wire = fresh()
    const entries = [
      { unit: 'gram', quantity: 5 },
      { unit: 'unit', quantity: 1 },
    ]
    Reflect.set(weekOf(wire.weeks, '2026-08-10').profit, 'pending_quantity_by_unit', entries)
    expect(weekOf(toAnalysisView(wire).weeks, '2026-08-10').profit.pending_by_unit).toEqual(entries)
  })

  describe.each(PROFITS)('%s', (_path, holder) => {
    test.each([
      ['a negative quantity', [{ unit: 'gram', quantity: -1 }]],
      ['a non-numeric quantity', [{ unit: 'gram', quantity: '3.5' }]],
      ['an unknown Unit', [{ unit: 'furlong', quantity: 1 }]],
    ])('%s fails the whole read', (_label, bad) => {
      const wire = fresh()
      const target = holder(wire)
      if (target === null || target === undefined) throw new Error('fixture lacks the path')
      Reflect.set(target, 'pending_quantity_by_unit', bad)
      expectPlainReadError(() => toAnalysisView(wire))
    })
  })
})

const PENDING_LISTS = ['pending_quantity_by_unit', 'pending_by_unit']

/** Every path (as keys and indexes) to a pending quantity anywhere in a value: a `pending_quantity`
 * scalar, or the `quantity` of an entry of a pending list. */
function pendingQuantityPaths(node: unknown, path: readonly (string | number)[] = []): (string | number)[][] {
  if (Array.isArray(node)) return node.flatMap((item, i) => pendingQuantityPaths(item, [...path, i]))
  if (typeof node !== 'object' || node === null) return []
  return Object.entries(node).flatMap(([key, value]) => {
    if (key === 'pending_quantity') return [[...path, key]]
    if (PENDING_LISTS.includes(key) && Array.isArray(value)) return value.map((_, i) => [...path, key, i, 'quantity'])
    return pendingQuantityPaths(value, [...path, key])
  })
}

function setAt(root: unknown, path: readonly (string | number)[], value: unknown): void {
  let node: unknown = root
  for (const key of path.slice(0, -1)) node = Reflect.get(Object(node), key)
  const last = path[path.length - 1]
  if (last === undefined) throw new Error('empty path')
  Reflect.set(Object(node), last, value)
}

function expectPlainReadError(read: () => unknown): void {
  let caught: unknown
  try {
    read()
  } catch (error) {
    caught = error
  }
  expect(caught).toBeInstanceOf(Error)
  expect(caught).not.toBeInstanceOf(NetworkError)
  expect(caught).not.toBeInstanceOf(ApiError)
  expect(Object.getPrototypeOf(caught)).toBe(Error.prototype)
  expect(caught).toHaveProperty('message', expect.not.stringMatching(/\d/))
}

describe('every pending quantity of the fixture', () => {
  const paths = pendingQuantityPaths(analysisFixture)

  test('there are some to walk', () => {
    expect(paths.length).toBeGreaterThan(0)
  })

  test.each(paths.map((path) => [path.join('.'), path] as const))('%s at -1 fails the whole read', (_name, path) => {
    const wire = fresh()
    setAt(wire, path, -1)
    expectPlainReadError(() => toAnalysisView(wire))
  })
})

describe('the average margin figure', () => {
  test('carries the gram list of the wire quantity, with amount and percent as they came', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)
    expect(view.month.average_margin).toEqual({
      amount: wire.month.average_margin.amount,
      percent: wire.month.average_margin.percent,
      pending_by_unit: wire.month.average_margin.pending_quantity_by_unit,
    })
  })
})

describe('an all-pending figure without a pending quantity', () => {
  test('a row cost with all_pending and nothing pending fails the read', () => {
    const wire = fresh()
    const shortfall = wire.month.shortfall
    if (shortfall === null) throw new Error('fixture has no shortfall')
    shortfall.all_pending = true
    shortfall.pending_quantity_by_unit = []
    expectPlainReadError(() => toAnalysisView(wire))
  })

  test('a reason cost with a null amount and nothing pending fails the read', () => {
    const wire = fresh()
    const reason = wire.month.withdrawals[1]
    if (reason === undefined) throw new Error('fixture has no second reason')
    reason.amount = null
    reason.pending_quantity_by_unit = []
    expectPlainReadError(() => toAnalysisView(wire))
  })

  test('toReasonCostView alone refuses a null amount with nothing pending', () => {
    expect(() =>
      toReasonCostView({ reason_id: 1, name: 'Marketing', amount: null, pending: true, pending_quantity_by_unit: [] }),
    ).toThrow('all-pending figure has no pending quantity')
  })

  test('an all-pending row cost with a pending quantity is accepted', () => {
    const wire = fresh()
    const shortfall = wire.month.shortfall
    if (shortfall === null) throw new Error('fixture has no shortfall')
    shortfall.all_pending = true
    expect(() => toAnalysisView(wire)).not.toThrow()
  })
})

describe('toReasonCostView', () => {
  const reason = {
    reason_id: 1,
    name: 'Marketing',
    amount: null,
    pending: true,
    pending_quantity_by_unit: grams(0.5),
  }

  test('reads the list as it came', () => {
    expect(toReasonCostView(reason)).toEqual({
      reason_id: 1,
      name: 'Marketing',
      amount: null,
      pending: true,
      pending_by_unit: grams(0.5),
    })
  })

  test('keeps the order it receives, never sorting by Unit or by size', () => {
    const entries = [
      { unit: 'gram', quantity: 5 },
      { unit: 'unit', quantity: 1 },
    ]
    expect(toReasonCostView({ ...reason, pending_quantity_by_unit: entries }).pending_by_unit).toEqual(entries)
  })

  test.each([
    ['a negative quantity', [{ unit: 'gram', quantity: -1 }], UNREADABLE],
    ['a non-numeric quantity', [{ unit: 'gram', quantity: '3.5' }], UNREADABLE],
    ['an unknown Unit', [{ unit: 'furlong', quantity: 1 }], 'pending entry has an unknown Unit'],
    ['a list that is not a list', 3, 'pending list is not a list'],
  ])('refuses %s', (_label, bad, message) => {
    expect(() => toReasonCostView({ ...reason, pending_quantity_by_unit: bad as never })).toThrow(message)
  })

  test('throws a plain error that is no network or API failure and holds no digit', () => {
    expectPlainReadError(() =>
      toReasonCostView({ ...reason, pending_quantity_by_unit: [{ unit: 'gram', quantity: -1 }] }),
    )
  })

  test('a bad reason line fails the whole Analysis read', () => {
    for (const bad of [
      [{ unit: 'gram', quantity: -1 }],
      [{ unit: 'gram', quantity: '3.5' }],
      [{ unit: 'furlong', quantity: 1 }],
    ]) {
      const wire = fresh()
      const line = wire.month.withdrawals[0]
      if (line === undefined) throw new Error('fixture has no reason line')
      Reflect.set(line, 'pending_quantity_by_unit', bad)
      expectPlainReadError(() => toAnalysisView(wire))
    }
  })
})

/** A wire Sold list the way the reader brands it: each entry's quantity on the hundredths grid, same order. */
const inHundredths = (list: { unit: string; quantity: number }[]) =>
  list.map((entry) => ({ unit: entry.unit, quantity: Math.round(entry.quantity * 100) }))

describe('the Sold of every period', () => {
  test('the real fixture builds a gram entry in hundredths for the month, each week and each month row', () => {
    const wire = fresh()
    const view = toAnalysisView(wire)
    expect(view.month.sold).toEqual({ byUnit: [{ unit: 'gram', quantity: 2800 }], productUnits: ['gram'] })
    expect(view.weeks).toHaveLength(wire.weeks.length)
    expect(view.months).toHaveLength(wire.months.length)
    for (const week of view.weeks) {
      expect(week.sold.byUnit).toEqual(inHundredths(weekOf(wire.weeks, week.first_day).quantity_sold_by_unit))
      expect(week.sold.productUnits).toEqual(['gram'])
    }
    for (const row of view.months) {
      expect(row.sold.byUnit).toEqual(inHundredths(monthOf(wire.months, row.month).quantity_sold_by_unit))
    }
  })

  test('analysisMixed keeps the mixed list in order where it overlaps the month, gram elsewhere', () => {
    const view = toAnalysisView(structuredClone(analysisMixed))
    const mixed = {
      byUnit: [
        { unit: 'unit', quantity: 300 },
        { unit: 'kilogram', quantity: 150 },
      ],
      productUnits: ['unit', 'gram', 'kilogram'],
    }
    expect(view.month.sold).toEqual(mixed)
    expect(weekOf(view.weeks, '2026-09-28').sold).toEqual(mixed)
    const allGramWeek = weekOf(view.weeks, '2026-08-10').sold
    expect(allGramWeek.byUnit).toEqual(inHundredths(weekOf(analysisFixture.weeks, '2026-08-10').quantity_sold_by_unit))
    expect(allGramWeek.productUnits).toEqual(mixed.productUnits)
    expect(monthOf(view.months, '2026-10').sold).toEqual(mixed)
    expect(monthOf(view.months, '2026-05').sold.byUnit).toEqual(
      inHundredths(monthOf(analysisFixture.months, '2026-05').quantity_sold_by_unit),
    )
  })

  test('the Product rows keep their own Unit and carry no period Sold', () => {
    const view = toAnalysisView(structuredClone(analysisMixed))
    expect(view.month.products).toHaveLength(1)
    expect(view.month.products[0]).not.toHaveProperty('sold')
    expect(view.month.products[0]).toMatchObject({ quantity_sold: 125, unit: 'kilogram' })
  })

  test.each([
    ['analysisEmptyOneUnit', analysisEmptyOneUnit, ['gram']],
    ['analysisEmptySeveralUnits', analysisEmptySeveralUnits, ['gram', 'kilogram']],
  ])('%s gives an empty list and productUnits exactly as sent in every period', (_name, variant, units) => {
    const view = toAnalysisView(structuredClone(variant))
    const sold = [view.month, ...view.weeks, ...view.months].map((period) => period.sold)
    expect(sold.length).toBeGreaterThan(1)
    for (const one of sold) expect(one).toEqual({ byUnit: [], productUnits: units })
  })
})

describe('a Sold that cannot be read fails the whole Analysis read with a plain Error', () => {
  const freshMixed = (): Analysis => structuredClone(analysisMixed)

  test.each([
    ['month', (wire: Analysis) => wire.month],
    ['a week', (wire: Analysis) => wire.weeks[3]],
    ['a month row', (wire: Analysis) => wire.months[2]],
  ])('an unreadable Sold quantity in %s', (_label, pick) => {
    const wire = freshMixed()
    const period = pick(wire)
    if (period === undefined) throw new Error('variant has no such period')
    period.quantity_sold_by_unit = [{ unit: 'unit', quantity: -7.77 }]
    expectPlainReadError(() => toAnalysisView(wire))
    expect(() => toAnalysisView(wire)).toThrow('sold quantity is not a readable quantity')
  })

  test('an unknown Unit in a Sold list', () => {
    const wire = freshMixed()
    wire.month.quantity_sold_by_unit = [{ unit: 'furlong', quantity: 1 }]
    expectPlainReadError(() => toAnalysisView(wire))
    expect(() => toAnalysisView(wire)).toThrow('sold entry has an unknown Unit')
  })

  test('an unknown Unit in product_units', () => {
    const wire = freshMixed()
    wire.product_units = ['unit', 'furlong']
    expectPlainReadError(() => toAnalysisView(wire))
    expect(() => toAnalysisView(wire)).toThrow('product units have an unknown Unit')
  })

  test('a repeated Unit in product_units', () => {
    const wire = freshMixed()
    wire.product_units = ['unit', 'unit']
    expectPlainReadError(() => toAnalysisView(wire))
    expect(() => toAnalysisView(wire)).toThrow('product units repeat a Unit')
  })

  test('a missing product_units', () => {
    const wire = freshMixed()
    Reflect.deleteProperty(wire, 'product_units')
    expectPlainReadError(() => toAnalysisView(wire))
    expect(() => toAnalysisView(wire)).toThrow('product units are not a list')
  })

  test('a repeated product_units Unit with a bad Sold quantity refuses on product_units first', () => {
    const wire = freshMixed()
    wire.product_units = ['unit', 'unit']
    wire.month.quantity_sold_by_unit = [{ unit: 'unit', quantity: -1 }]
    expect(() => toAnalysisView(wire)).toThrow('product units repeat a Unit')
  })
})

describe('the productUnits of every period', () => {
  test.each([
    ['analysisMixed', analysisMixed],
    ['analysisMixedWithEmptyPeriods', analysisMixedWithEmptyPeriods],
    ['analysisGramWithEmptyWeek', analysisGramWithEmptyWeek],
    ['analysisEmptyOneUnit', analysisEmptyOneUnit],
    ['analysisEmptySeveralUnits', analysisEmptySeveralUnits],
    ['analysisEmptyNoUnits', analysisEmptyNoUnits],
  ])('%s: the month, every week and every month row carry the reading\'s product_units', (_name, variant) => {
    const view = toAnalysisView(structuredClone(variant))
    const periods = [view.month, ...view.weeks, ...view.months]
    expect(periods).toHaveLength(1 + variant.weeks.length + variant.months.length)
    for (const period of periods) expect(period.sold.productUnits).toEqual(variant.product_units)
  })

  test('an empty week of a mixed Business keeps the Business\'s Units and an empty list', () => {
    const view = toAnalysisView(structuredClone(analysisMixedWithEmptyPeriods))
    expect(weekOf(view.weeks, '2026-09-28').sold).toEqual({ byUnit: [], productUnits: ['unit', 'gram', 'kilogram'] })
    expect(monthOf(view.months, '2026-10').sold).toEqual({ byUnit: [], productUnits: ['unit', 'gram', 'kilogram'] })
    expect(view.month.sold.byUnit).toHaveLength(2)
  })
})

describe('the Sold of every period is refused as a whole', () => {
  type Period = { quantity_sold_by_unit: unknown }
  const overlaps = (firstDay: string, lastDay: string, month: string) => firstDay.slice(0, 7) <= month && month <= lastDay.slice(0, 7)

  /** The month, the first week and the first month row that overlap it, each as the holder of a Sold list. */
  const PERIODS: readonly (readonly [string, (wire: Analysis) => Period | undefined])[] = [
    ['the month', (wire) => wire.month],
    ['the first overlapping week', (wire) => wire.weeks.find((week) => overlaps(week.first_day, week.last_day, wire.month.month))],
    ['the first overlapping month row', (wire) => wire.months.find((row) => overlaps(row.first_day, row.last_day, wire.month.month))],
  ]

  /** One named mutation of the first entry of a checked variant's list: the field it changes and the value. */
  const FIELDS: readonly (readonly [string, (period: Period) => void, string])[] = [
    ['the Sold list is not a list', (period) => Reflect.set(period, 'quantity_sold_by_unit', { unit: 'gram', quantity: 1 }), 'sold list is not a list'],
    ['the Sold list is null', (period) => Reflect.set(period, 'quantity_sold_by_unit', null), 'sold list is not a list'],
    ['an entry quantity is a string', (period) => setEntry(period, 'quantity', '3'), 'sold quantity is not a readable quantity'],
    ['an entry quantity is negative', (period) => setEntry(period, 'quantity', -1), 'sold quantity is not a readable quantity'],
    ['an entry quantity is finer than hundredths', (period) => setEntry(period, 'quantity', 1.234), 'sold quantity is not a readable quantity'],
    ['an entry Unit is not one of the seven', (period) => setEntry(period, 'unit', 'furlong'), 'sold entry has an unknown Unit'],
    ['an entry Unit is valid but not in product_units', (period) => setEntry(period, 'unit', 'liter'), 'sold entry Unit is not in product units'],
  ]

  function setEntry(period: Period, field: 'unit' | 'quantity', value: unknown): void {
    const [entry] = period.quantity_sold_by_unit as object[]
    if (entry === undefined) throw new Error('variant period has no entry')
    Reflect.set(entry, field, value)
  }

  test.each(PERIODS.flatMap(([where, pick]) => FIELDS.map(([name, mutate, message]) => [where, name, pick, mutate, message] as const)))(
    'in %s, %s',
    (_where, _name, pick, mutate, message) => {
      const wire = structuredClone(analysisMixed)
      const period = pick(wire)
      if (period === undefined) throw new Error('variant has no such period')
      mutate(period)
      expectPlainReadError(() => toAnalysisView(wire))
      expect(() => toAnalysisView(wire)).toThrow(new Error(message))
    },
  )

  test('every period of the matrix is a different one', () => {
    const wire = structuredClone(analysisMixed)
    const picked = PERIODS.map(([, pick]) => pick(wire))
    expect(new Set(picked).size).toBe(3)
    expect(picked.map((period) => period?.quantity_sold_by_unit)).toEqual([expect.any(Array), expect.any(Array), expect.any(Array)])
  })

  test.each([
    ['not a list', 'unit'],
    ['an unknown Unit', ['gram', 'furlong']],
    ['a repeated Unit', ['gram', 'gram']],
  ] as const)('a product_units that is %s throws with every Sold list all-gram', (_name, units) => {
    const wire = fresh()
    Reflect.set(wire, 'product_units', units)
    expectPlainReadError(() => toAnalysisView(wire))
  })

  test('a valid Unit missing from product_units: readSold (Home) accepts it and the Analysis reading throws', () => {
    const wire = structuredClone(analysisMixed)
    wire.product_units = ['unit', 'gram']
    const list = wire.month.quantity_sold_by_unit
    expect(list.map((entry) => entry.unit)).toEqual(['unit', 'kilogram'])
    expect(readSold(list, wire.product_units)).toEqual({
      byUnit: [
        { unit: 'unit', quantity: 300 },
        { unit: 'kilogram', quantity: 150 },
      ],
      productUnits: ['unit', 'gram'],
    })
    expect(() => toAnalysisView(wire)).toThrow(new Error('sold entry Unit is not in product units'))
  })
})

describe('the Product rows', () => {
  const firstRow = (wire: Analysis) => {
    const row = wire.month.products[0]
    if (row === undefined) throw new Error('fixture has no Product row')
    return row
  }

  test('a gram row reads its quantities as hundredths and keeps its Unit', () => {
    const wire = fresh()
    const row = toAnalysisView(wire).month.products[0]
    expect(row).toMatchObject({ quantity_sold: 2000, quantity_gifted: 0, unit: 'gram' })
  })

  test('the kilogram row of analysisMixed reads 1,25 kilograms in hundredths', () => {
    expect(toAnalysisView(structuredClone(analysisMixed)).month.products[0]).toMatchObject({
      quantity_sold: 125,
      unit: 'kilogram',
    })
  })

  test.each([
    ['an unknown Unit', 'unit', 'furlong'],
    ['a missing Unit', 'unit', undefined],
    ['a negative quantity_sold', 'quantity_sold', -1],
    ['an unreadable quantity_gifted', 'quantity_gifted', '3'],
    ['a quantity_sold off the hundredths grid', 'quantity_sold', 1.005],
    ['a null quantity_gifted', 'quantity_gifted', null],
  ] as const)('%s fails the whole read with the plain error', (_label, field, value) => {
    const wire = fresh()
    Reflect.set(firstRow(wire), field, value)
    expectPlainReadError(() => toAnalysisView(wire))
  })
})
