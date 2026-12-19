/**
 * `ANALYSIS_MIXED_LONG` (the Mobile check's mixed-Unit Analysis) is a literal copy of what the front's
 * reader accepts: it is read by the real `toAnalysisView`, its Sold lists are `analysisMixedLong`'s, and the
 * whole answer is `analysisMixedLong` but for the Product row's name.
 */

import { describe, expect, test } from 'vitest'
import { toAnalysisView, type Analysis } from '../api/analysis'
import { analysisMixedLong } from '../api/fixtures/unitVariants'
import { ANALYSIS_MIXED_LONG } from './resultsMixed.ts'
import { LONG_PRODUCT_NAME } from './withdrawalMixed.ts'

/** The wire shape, assigned with no cast: a field the type does not name stops the compile. */
const answer: Analysis = ANALYSIS_MIXED_LONG

describe('ANALYSIS_MIXED_LONG', () => {
  test('is read by the real Analysis reader, with every Sold Unit inside product_units', () => {
    const view = toAnalysisView(answer)
    expect(view.month.products.map((row) => row.name)).toEqual([LONG_PRODUCT_NAME])
    expect(answer.product_units).toEqual(['unit', 'gram', 'kilogram'])
  })

  test('keeps every Sold list of analysisMixedLong, by index and in order', () => {
    expect(answer.month.quantity_sold_by_unit).toEqual(analysisMixedLong.month.quantity_sold_by_unit)
    expect(answer.weeks.map((week) => week.quantity_sold_by_unit)).toEqual(
      analysisMixedLong.weeks.map((week) => week.quantity_sold_by_unit),
    )
    expect(answer.months.map((row) => row.quantity_sold_by_unit)).toEqual(
      analysisMixedLong.months.map((row) => row.quantity_sold_by_unit),
    )
  })

  test('is analysisMixedLong with only the month Product row named LONG_PRODUCT_NAME', () => {
    expect(answer).toEqual({
      ...analysisMixedLong,
      month: {
        ...analysisMixedLong.month,
        products: analysisMixedLong.month.products.map((row) => ({ ...row, name: LONG_PRODUCT_NAME })),
      },
    })
  })

  test('a list out of enum order, or a Product name that is not the long one, is not equal to it', () => {
    const reordered: Analysis = {
      ...answer,
      month: { ...answer.month, quantity_sold_by_unit: [...answer.month.quantity_sold_by_unit].reverse() },
    }
    expect(reordered.month.quantity_sold_by_unit).not.toEqual(analysisMixedLong.month.quantity_sold_by_unit)
    expect(answer.month.products[0]?.name).not.toBe(analysisMixedLong.month.products[0]?.name)
  })
})
