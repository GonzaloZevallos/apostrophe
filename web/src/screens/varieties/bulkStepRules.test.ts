import { describe, expect, test } from 'vitest'
import type { Unit } from '../../domain/units'
import { addBulkStep, bulkStepsChanged, readBulkSteps, removeBulkStep, type BulkStepRow } from './bulkStepRules'

const row = (minimum: string, price: string): BulkStepRow => ({ minimum, price })
const BLANK = row('', '')
const five = [row('1', '9'), row('2', '8'), row('3', '7'), row('4', '6'), row('5', '5')]

const CENTS = { symbol: '$', decimals: 2 }
const PESOS = { symbol: '$', decimals: 0 }

type Against = { listPrice?: number | null; unit?: Unit; money?: typeof CENTS }

const read = (rows: readonly BulkStepRow[], { listPrice = 1000, unit = 'gram', money = CENTS }: Against = {}) =>
  readBulkSteps(rows, { listPrice, unit, money })

/** The refusals of a list as `[row, message]` pairs; none when it was read. */
function refusalsOf(rows: readonly BulkStepRow[], against: Against = {}): [number, string][] {
  const result = read(rows, against)
  return result.ok ? [] : result.refusals.map(({ row: at, message }) => [at, message])
}

const INCOMPLETE = 'Step 1: enter a minimum and a price'
const MINIMUM = 'Step 1: check the minimum'
const PRICE = 'Step 1: check the price'
const MINIMUM_DECIMALS = 'Step 1: the minimum has too many decimals'
const PRICE_DECIMALS = 'Step 1: the price has too many decimals'

describe('reading a valid list', () => {
  test('sends the filled rows in screen order, as the shared readers return them', () => {
    const result = read([row(' 10 ', '1.500'), BLANK, row('20,5', '900,50')], { listPrice: 2000 })

    expect(result).toEqual({
      ok: true,
      steps: [
        { price: 1500, minimum: '10' },
        { price: 900.5, minimum: '20.5' },
      ],
    })
  })

  test.each([
    ['one blank row', [BLANK]],
    ['blank rows and rows of spaces', [BLANK, row(' ', '  ')]],
  ])('%s gives no steps and no refusal', (_name, rows) => {
    expect(read(rows)).toEqual({ ok: true, steps: [] })
  })

  test.each(['gram', 'kilogram'] as const)('accepts hundredths in %s', (unit) => {
    expect(read([row('1,25', '900')], { unit })).toEqual({ ok: true, steps: [{ price: 900, minimum: '1.25' }] })
  })
})

describe('the refusals of one field', () => {
  test.each([
    ['a minimum alone', row('10', ''), INCOMPLETE],
    ['a price alone', row(' ', '900'), INCOMPLETE],
    ['a wrong minimum alone', row('abc', ''), INCOMPLETE],
    ['a minimum that is no number', row('abc', '900'), MINIMUM],
    ['a zero minimum', row('0', '900'), MINIMUM],
    ['a zero minimum with decimals', row('0,000', '900'), MINIMUM],
    ['a negative minimum', row('-5', '900'), MINIMUM],
    ['a negative minimum with decimals', row('-1,555', '900'), MINIMUM],
    ['a price that is no number', row('10', 'abc'), PRICE],
    ['a zero price', row('10', '0'), PRICE],
    ['a zero price with decimals', row('10', '0,000'), PRICE],
    ['a negative price', row('10', '-1,555'), PRICE],
    ['a minimum with three decimals', row('1,555', '900'), MINIMUM_DECIMALS],
    ['a dot read as a decimal mark', row('1.000', '900'), MINIMUM_DECIMALS],
    ['a price with three decimals', row('10', '9,555'), PRICE_DECIMALS],
  ])('refuses %s', (_name, typed, message) => {
    expect(read([typed])).toEqual({ ok: false, refusals: [{ row: 1, message }] })
  })

  test.each([
    ['a wrong minimum beats a wrong price', row('abc', 'abc'), MINIMUM],
    ['a wrong price beats a minimum with decimals', row('1,555', 'abc'), PRICE],
    ['minimum decimals beat price decimals', row('1,555', '9,555'), MINIMUM_DECIMALS],
  ])('first match wins: %s', (_name, typed, message) => {
    expect(refusalsOf([typed])).toEqual([[1, message]])
  })

  test.each(['1,5', '1,0', '1.00'])('refuses %s as a minimum in unit', (minimum) => {
    expect(refusalsOf([row(minimum, '900')], { unit: 'unit' })).toEqual([[1, MINIMUM_DECIMALS]])
  })

  test.each([
    ['13 whole digits', '1000000000000', []],
    ['13 whole digits after zeros', '0009999999999999', []],
    ['14 whole digits', '10000000000000', [[1, MINIMUM]]],
    ['14 whole digits and extra decimals', '10000000000000,555', [[1, MINIMUM_DECIMALS]]],
  ])('a minimum of %s', (_name, minimum, refusals) => {
    expect(refusalsOf([row(minimum, '900')])).toEqual(refusals)
  })

  test.each([
    ['2 decimals', CENTS, '9,555'],
    ['0 decimals', PESOS, '9,5'],
    ['0 decimals and a dot', PESOS, '9.5'],
  ])('refuses too many decimals in a price with a Money format of %s', (_name, money, price) => {
    expect(refusalsOf([row('10', price)], { money })).toEqual([[1, PRICE_DECIMALS]])
  })

  test.each([CENTS, PESOS])('reads 1.500 as one thousand five hundred, $decimals decimals', (money) => {
    expect(read([row('10', '1.500')], { money, listPrice: 2000 })).toEqual({
      ok: true,
      steps: [{ price: 1500, minimum: '10' }],
    })
  })

  test('refuses a badly grouped dot with 0 decimals as a wrong price', () => {
    expect(refusalsOf([row('10', '1500.500')], { money: PESOS })).toEqual([[1, PRICE]])
  })

  test.each([
    ['2 decimals, too large and too precise', CENTS, '99999999999999999,555', PRICE_DECIMALS],
    ['0 decimals, too large and too precise', PESOS, '99999999999999999,5', PRICE_DECIMALS],
    ['2 decimals, only too large', CENTS, '99999999999999999', PRICE],
    ['0 decimals, only too large', PESOS, '99999999999999999', PRICE],
  ])('a price with %s', (_name, money, price, message) => {
    expect(refusalsOf([row('10', price)], { money })).toEqual([[1, message]])
  })
})

describe('the row operations', () => {
  test('adds a blank row at the end', () => {
    expect(addBulkStep([row('10', '900')])).toEqual([row('10', '900'), BLANK])
  })

  test('adds up to 5 rows and none past it', () => {
    expect(addBulkStep(five.slice(0, 4))).toHaveLength(5)
    expect(addBulkStep(five)).toEqual(five)
  })

  test('removes a row and moves the next ones up', () => {
    expect(removeBulkStep(five, 1)).toEqual([five[0], five[2], five[3], five[4]])
  })

  test('removing the only row leaves one blank row', () => {
    expect(removeBulkStep([row('10', '900')], 0)).toEqual([BLANK])
  })

  test('removing outside the list changes nothing', () => {
    expect(removeBulkStep(five, 5)).toEqual(five)
    expect(removeBulkStep(five, -1)).toEqual(five)
  })

  test('mutates no input', () => {
    const rows = [row('10', '900')]
    addBulkStep(rows)
    removeBulkStep(rows, 0)

    expect(rows).toEqual([row('10', '900')])
  })

  test.each([
    ['one blank row', [BLANK]],
    ['one row of only spaces', [row('  ', ' ')]],
  ])('%s is unchanged', (_name, rows) => {
    expect(bulkStepsChanged(rows)).toBe(false)
  })

  test.each([
    ['a typed minimum', [row('1', '')]],
    ['a typed price', [row('', '1')]],
    ['two blank rows', [BLANK, BLANK]],
  ])('%s is a change', (_name, rows) => {
    expect(bulkStepsChanged(rows)).toBe(true)
  })
})
