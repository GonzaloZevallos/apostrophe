import { describe, expect, test } from 'vitest'
import { addBulkStep, bulkStepsChanged, removeBulkStep, type BulkStepRow } from './bulkStepRules'

const row = (minimum: string, price: string): BulkStepRow => ({ minimum, price })
const BLANK = row('', '')
const five = [row('1', '9'), row('2', '8'), row('3', '7'), row('4', '6'), row('5', '5')]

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
