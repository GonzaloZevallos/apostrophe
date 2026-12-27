import { describe, expect, test } from 'vitest'
import type { Unit } from '../../domain/units'
import {
  addBulkStep,
  bulkStepServerRefusal,
  bulkStepsChanged,
  readBulkSteps,
  removeBulkStep,
  type BulkStepRow,
} from './bulkStepRules'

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

const NOT_HIGHER = 'Step 2: the minimum must be higher than in step 1'
const NOT_LOWER = 'Step 2: the price must be lower than in step 1'
const NOT_BELOW_LIST = 'Step 2: the price must be below the list price'

describe('the comparisons between rows and with the List price', () => {
  const first = row('10', '900')

  test.each([
    ['an equal minimum', row('10', '800'), NOT_HIGHER],
    ['a lower minimum', row('9,5', '800'), NOT_HIGHER],
    ['a price equal to the list price', row('20', '1000'), NOT_BELOW_LIST],
    ['an equal price', row('20', '900'), NOT_LOWER],
    ['a higher price', row('20', '950'), NOT_LOWER],
  ])('refuses %s', (_name, second, message) => {
    expect(refusalsOf([first, second])).toEqual([[2, message]])
  })

  test('compares minimums as quantities, not as text', () => {
    expect(refusalsOf([row('9,5', '900'), row('10', '800')])).toEqual([])
  })

  test('refuses a single price above the list price', () => {
    expect(refusalsOf([row('10', '1001')])).toEqual([[1, 'Step 1: the price must be below the list price']])
  })

  test.each([
    ['the minimum beats both prices', row('5', '1000'), NOT_HIGHER],
    ['the list price beats the previous price', row('20', '1000'), NOT_BELOW_LIST],
  ])('first match wins: %s', (_name, second, message) => {
    expect(refusalsOf([first, second])).toEqual([[2, message]])
  })

  test('names the screen row and the previous filled row across a blank one', () => {
    expect(refusalsOf([first, BLANK, row('5', '800')])).toEqual([[3, 'Step 3: the minimum must be higher than in step 1']])
    expect(refusalsOf([first, BLANK, row('20', '900')])).toEqual([[3, 'Step 3: the price must be lower than in step 1']])
  })

  test('gives no steps when one row is refused', () => {
    expect(read([first, row('20', 'abc')])).toEqual({ ok: false, refusals: [{ row: 2, message: 'Step 2: check the price' }] })
  })

  test('skips only the price comparison when the previous price failed', () => {
    expect(refusalsOf([row('10', 'abc'), row('5', '950')])).toEqual([
      [1, PRICE],
      [2, NOT_HIGHER],
    ])
  })

  test('skips only the minimum comparison when the previous minimum failed', () => {
    expect(refusalsOf([row('abc', '900'), row('5', '900')])).toEqual([
      [1, MINIMUM],
      [2, NOT_LOWER],
    ])
  })

  test('never looks further back than the previous row', () => {
    expect(refusalsOf([first, row('abc', 'abc'), row('5', '950')])).toEqual([[2, 'Step 2: check the minimum']])
  })

  test('compares against the filled field of an incomplete row', () => {
    expect(refusalsOf([row('10', ''), row('5', '900')])).toEqual([
      [1, INCOMPLETE],
      [2, NOT_HIGHER],
    ])
  })

  test('compares against a row that is only out of order', () => {
    expect(refusalsOf([first, row('5', '950'), row('7', '920')])).toEqual([[2, NOT_HIGHER]])
    expect(refusalsOf([first, row('5', '950'), row('4', '960')])).toEqual([
      [2, NOT_HIGHER],
      [3, 'Step 3: the minimum must be higher than in step 2'],
    ])
  })

  test('skips only the list price check when there is no list price', () => {
    expect(refusalsOf([row('10', '5000')], { listPrice: null })).toEqual([])
    expect(refusalsOf([first, row('20', '5000')], { listPrice: null })).toEqual([[2, NOT_LOWER]])
  })
})

describe('the server refusals', () => {
  const rows = [row('10', '900'), BLANK, row('20', '800')]

  test.each([
    ['variety.bulk_step_incomplete', 'Step 3: enter a minimum and a price'],
    ['variety.bulk_step_minimum_invalid', 'Step 3: check the minimum'],
    ['variety.bulk_step_price_invalid', 'Step 3: check the price'],
    ['variety.bulk_step_minimum_not_higher', 'Step 3: the minimum must be higher than in step 1'],
    ['variety.bulk_step_price_not_lower', 'Step 3: the price must be lower than in step 1'],
    ['variety.bulk_step_price_not_below_list', 'Step 3: the price must be below the list price'],
    ['quantity.too_many_decimals', 'Step 3: the minimum has too many decimals'],
    ['money.too_many_decimals', 'Step 3: the price has too many decimals'],
  ])('%s names the screen row of the second step sent', (code, message) => {
    expect(bulkStepServerRefusal(code, 2, rows)).toEqual({ row: 3, message })
  })

  test.each([undefined, 2])('too many steps is a form error, with the step %s', (step) => {
    expect(bulkStepServerRefusal('variety.bulk_steps_too_many', step, rows)).toEqual({
      row: null,
      message: 'A price can have up to 5 steps',
    })
  })

  test.each([
    ['too many decimals of a quantity without a step', 'quantity.too_many_decimals', undefined],
    ['too many decimals of money without a step', 'money.too_many_decimals', undefined],
    ['an unknown code', 'variety.price_entry_invalid', 1],
    ['a prototype name', 'toString', 1],
    ['step 0', 'variety.bulk_step_price_invalid', 0],
    ['a step past the steps sent', 'variety.bulk_step_price_invalid', 3],
    ['a step that is no integer', 'variety.bulk_step_price_invalid', 1.5],
    ['a minimum compared on the first step', 'variety.bulk_step_minimum_not_higher', 1],
    ['a price compared on the first step', 'variety.bulk_step_price_not_lower', 1],
  ])('answers nothing for %s', (_name, code, step) => {
    expect(bulkStepServerRefusal(code, step, rows)).toBeNull()
  })
})

test('no message holds a typed value', () => {
  const typed = [row('7,777', '8,888'), row('abc7', 'xyz8'), row('77', ''), row('7', '8888')]
  const messages = [
    ...refusalsOf(typed).map(([, message]) => message),
    bulkStepServerRefusal('money.too_many_decimals', 4, typed)?.message ?? '',
  ]

  expect(messages).toHaveLength(5)
  for (const message of messages) expect(message).not.toMatch(/7,777|8,888|abc7|xyz8|77|8888/)
})
