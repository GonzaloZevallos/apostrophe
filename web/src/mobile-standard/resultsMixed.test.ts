/**
 * `PANEL_MIXED` (the Mobile check's mixed-Unit Home) is read by the real `toPanelView`, and its unit and
 * kilogram entries are `panelMixed`'s. `ANALYSIS_MIXED_LONG` (the Mobile check's mixed-Unit Analysis) is a literal copy of what the front's
 * reader accepts: it is read by the real `toAnalysisView`, its Sold lists are `analysisMixedLong`'s, and the
 * whole answer is `analysisMixedLong` but for the Product row's name.
 */

import { describe, expect, test } from 'vitest'
import { toAnalysisView, type Analysis } from '../api/analysis'
import { toPanelView, type PanelAnswer } from '../api/panel'
import { analysisMixedLong, panelMixed } from '../api/fixtures/unitVariants'
import { ANALYSIS_MIXED_LONG, PANEL_MIXED } from './resultsMixed.ts'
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

/** The wire shape, assigned with no cast: a field the type does not name stops the compile. */
const panel: PanelAnswer = PANEL_MIXED

describe('PANEL_MIXED', () => {
  test('is read by the real panel reader, with three Units in Today, Week and Month', () => {
    const view = toPanelView(panel)
    for (const period of [view.periods.today, view.periods.week, view.periods.month]) {
      expect(period.sold.byUnit.map((entry) => entry.unit)).toEqual(['unit', 'gram', 'kilogram'])
    }
  })

  test('lists the same product_units as panelMixed', () => {
    expect(panel.product_units).toEqual(panelMixed.product_units)
  })

  test('keeps the unit and kilogram entries of panelMixed in Today, Week and Month', () => {
    for (const period of ['today', 'week', 'month'] as const) {
      const sold = panel.periods[period].quantity_sold_by_unit
      const kept = (list: { unit: string }[]) => list.filter((entry) => entry.unit !== 'gram')
      expect(kept(sold)).toEqual(panelMixed.periods[period].quantity_sold_by_unit)
      expect(sold.map((entry) => entry.unit)).toEqual(['unit', 'gram', 'kilogram'])
    }
  })

  test('a Sold list that lost its gram entry is not the three-Unit list', () => {
    const without = panelMixed.periods.week.quantity_sold_by_unit
    expect(panel.periods.week.quantity_sold_by_unit).not.toEqual(without)
  })
})
