/**
 * The pure mapping from `GET /analysis` rows to phone card props (`analisisCards.ts`):
 * the one display model `periodFigures`, the "No sales" words, row order per kind, rows that
 * exist only when the API sends them, the current week and the best-week mark. Every
 * expectation is a figure the fixture or the case itself carries.
 */

import { describe, expect, onTestFinished, test } from 'vitest'
import analysisFixture from '../api/fixtures/analysis.json'
import { analysisMixed } from '../api/fixtures/unitVariants'
import {
  type AnalysisMonthRowView,
  type AnalysisWeekView,
  type GiftCostView,
  type ReasonCostView,
  type RowCostView,
  type VarietyRowView,
  toAnalysisView,
} from '../api/analysis'
import {
  ANALYSIS_TEXT,
  COST_OF_GOODS_LABEL,
  SHORTFALL_LABEL,
} from '../copy/analysis'
import { COMMON_TEXT } from '../copy/common'
import inicioPseudo from '../copy/locales/en-XA/inicio.json'
import { formatDateShort, formatMonthLong } from '../format/dates'
import { formatGrams, moneyFormatter } from '../format/money'
import { addFixtureNamespace, removeFixtureNamespace, testT, testTIn } from '../i18n/testing'
import { BEST_WEEK_MARK } from './analisis/marks'
import {
  type AmountFigure,
  type CardProps,
  type PeriodFigure,
  isAmountFigure,
  monthCard,
  periodFigures,
  varietyCard,
  weekCard,
  withNoSales,
} from './analisisCards'

const money = moneyFormatter({ symbol: '$', decimals: 0 })
const NO_SALES = 'No sales'
const figuresOf = (period: AnalysisWeekView | AnalysisMonthRowView) => withNoSales(periodFigures(period, money, testT), NO_SALES)

/** The amount figures of a reading, narrowed with the one guard: only these have `parts`. */
const amountsOf = (figures: PeriodFigure[]): AmountFigure[] => figures.filter(isAmountFigure)
/** The rows of a card that draw an amount; the Sold row has its own checks. */
const amountRowsOf = (card: CardProps) => card.rows.flatMap((row) => (row.kind === 'amount' ? [row] : []))

const grams = (quantity: number) => [{ unit: 'gram' as const, quantity }]

const cost = (amount: number, pending = 0, all = false): RowCostView => ({
  amount,
  pending_by_unit: pending === 0 ? [] : grams(pending),
  all_pending: all,
})

/** The rows of the fixture's own reading, built by the reader: the first is a gram row with 20 g sold. */
const [gramVariety, , giftVariety] = toAnalysisView(analysisFixture).month.products
const [mixedVariety] = toAnalysisView(analysisMixed).month.products
if (gramVariety === undefined || giftVariety === undefined || mixedVariety === undefined) throw new Error('fixture has no Product row')
const variety: VarietyRowView = gramVariety

function reason(id: number, name: string, amount: number): ReasonCostView {
  return { reason_id: id, name, amount, pending: false, pending_by_unit: [] }
}

/** A week the fixture's own reading gives, so its Sold is built by the reader; the figures below override it. */
const fixtureWeek = toAnalysisView(analysisFixture).weeks.find((one) => one.first_day === '2026-08-10')
if (fixtureWeek === undefined) throw new Error('fixture has no week of 10/08')

const week: AnalysisWeekView = {
  ...fixtureWeek,
  first_day: '2026-09-28',
  last_day: '2026-10-04',
  sales: 120000,
  average_sale: 30000,
  gift_cost: { all_pending: false, amount: 1200, pending_by_unit: [] },
  purchases: 15000,
  expenses: 5000,
  cost_of_goods: cost(30000),
  shortfall: null,
  withdrawals: [],
  profit: { amount: 85000, pending_by_unit: [] },
  cash: 70000,
  best: false,
}

describe('varietyCard', () => {
  test('rows follow the table row: share, sold, gifted, cost, margin', () => {
    const card = varietyCard(variety, money)
    expect(card.title).toBe('Flor A')
    expect(card.headline).toBe(money.money(60000))
    expect(card.rows).toEqual([
      {
        kind: 'amount',
        before: '',
        figure: '73',
        after: ANALYSIS_TEXT.delMes,
        pending: null,
      },
      {
        kind: 'amount',
        before: '',
        figure: formatGrams(20),
        after: COMMON_TEXT.soldSuffix,
        pending: null,
      },
      {
        kind: 'amount',
        before: '',
        figure: formatGrams(0),
        after: ANALYSIS_TEXT.regalados,
        pending: null,
      },
      {
        kind: 'amount',
        before: ANALYSIS_TEXT.costo,
        figure: money.money(20000),
        after: '',
        pending: null,
      },
      {
        kind: 'amount',
        before: ANALYSIS_TEXT.margen,
        figure: money.money(40000),
        after: ' (67%)',
        pending: null,
      },
    ])
  })

  test('no share row and no percent when the API sends null', () => {
    const card = varietyCard(
      {
        ...variety,
        share_percent: null,
        margin: {
          amount: 70000,
          percent: null,
          pending: { quantity: 0, unit: 'gram' },
        },
      },
      money,
    )
    expect(card.rows).toHaveLength(4)
    expect(amountRowsOf(card)[0]?.after).toBe(COMMON_TEXT.soldSuffix)
    expect(card.rows.at(-1)).toEqual({
      kind: 'amount',
      before: ANALYSIS_TEXT.margen,
      figure: money.money(70000),
      after: '',
      pending: null,
    })
  })

  test('cost and margin carry their own pending text apart from the figure', () => {
    const card = varietyCard(
      {
        ...variety,
        cost: { costed: 20000, pending: { quantity: 2.5, unit: 'gram' } },
        margin: {
          amount: 70000,
          percent: 77,
          pending: { quantity: 2.5, unit: 'gram' },
        },
      },
      money,
    )
    const pending = ANALYSIS_TEXT.pendingSuffix(formatGrams(2.5))
    expect(card.rows[3]).toMatchObject({ figure: money.money(20000), pending })
    expect(card.rows[4]).toMatchObject({ figure: money.money(70000), pending })
    expect(amountRowsOf(card)[2]?.pending).toBeNull()
  })
})

describe('a Product card in its own Unit', () => {
  const soldRows = (card: CardProps) => amountRowsOf(card).filter((row) => row.after === COMMON_TEXT.soldSuffix || row.after === ANALYSIS_TEXT.regalados)

  test('the kilogram row of analysisMixed reads 1,25 kg sold and 0 kg given away', () => {
    const rows = soldRows(varietyCard(mixedVariety, money))
    expect(rows.map((row) => `${row.figure}${row.after}`)).toEqual([`1,25 kg${COMMON_TEXT.soldSuffix}`, `0 kg${ANALYSIS_TEXT.regalados}`])
  })

  test('a gram row is byte-identical to formatGrams: a plain space, never a hard one', () => {
    const [sold, gifted] = soldRows(varietyCard(giftVariety, money))
    expect(sold?.figure).toBe(formatGrams(0))
    expect(gifted?.figure).toBe(formatGrams(15))
    expect(gifted?.figure).toBe('15 g')
    expect(`${sold?.figure}${gifted?.figure}`).not.toContain('\u00a0')
  })
})

describe('a Business that sells by more than the gram', () => {
  const kgAndUnit = [
    { unit: 'kilogram' as const, quantity: 1.5 },
    { unit: 'unit' as const, quantity: 3 },
  ]

  test('a Product costs and margins carry one quantity in their own Unit', () => {
    const card = varietyCard(
      {
        ...variety,
        cost: { costed: 20000, pending: { quantity: 1.25, unit: 'kilogram' } },
        margin: {
          amount: 70000,
          percent: 77,
          pending: { quantity: 3, unit: 'unit' },
        },
      },
      money,
    )
    expect(amountRowsOf(card)[3]?.pending).toBe(ANALYSIS_TEXT.pendingSuffix('1,25\u00a0kg'))
    expect(amountRowsOf(card)[4]?.pending).toBe(ANALYSIS_TEXT.pendingSuffix('3\u00a0u'))
  })

  test('a week lists each Unit on its own, joined by the middle dot, never summed', () => {
    const marker = ANALYSIS_TEXT.pendingSuffix('1,5\u00a0kg · 3\u00a0u')
    const card = weekCard(
      { ...week, profit: { amount: 85000, pending_by_unit: kgAndUnit } },
      figuresOf({
        ...week,
        profit: { amount: 85000, pending_by_unit: kgAndUnit },
      }),
      false,
      money,
    )
    expect(amountRowsOf(card).find((row) => row.before === ANALYSIS_TEXT.ganancia)?.pending).toBe(marker)
  })

  test('a fully pending cost lists its Units without the leading "and"', () => {
    const period = {
      ...week,
      cost_of_goods: {
        amount: 0,
        pending_by_unit: kgAndUnit,
        all_pending: true,
      },
    }
    const costRow = weekCard(period, figuresOf(period), false, money).rows[3]
    expect(costRow).toMatchObject({
      figure: null,
      pending: ANALYSIS_TEXT.noCostAlone('1,5\u00a0kg · 3\u00a0u'),
    })
    expect(costRow?.kind === 'amount' && costRow.pending?.startsWith(' ')).toBe(false)
  })

  test('a Unit with nothing pending is left out of the mark', () => {
    const period = {
      ...week,
      profit: {
        amount: 85000,
        pending_by_unit: [
          { unit: 'kilogram' as const, quantity: 0 },
          { unit: 'unit' as const, quantity: 3 },
        ],
      },
    }
    const profit = periodFigures(period, money, testT)
      .filter(isAmountFigure)
      .find((figure) => figure.kind === 'profit')
    expect(profit?.parts.marker).toBe(ANALYSIS_TEXT.pendingSuffix('3\u00a0u'))
  })
})

describe('the Gift cost under "You gave away"', () => {
  const kgAndUnit = [
    { unit: 'kilogram' as const, quantity: 1.5 },
    { unit: 'unit' as const, quantity: 3 },
  ]
  const gifted = (gift_cost: GiftCostView) =>
    periodFigures({ ...week, gift_cost }, money, testT)
      .filter(isAmountFigure)
      .find((entry) => entry.kind === 'gifted')

  test('a period with no Gifts reads the Money zero, with no marker', () => {
    expect(gifted({ all_pending: false, amount: 0, pending_by_unit: [] })?.parts).toEqual({
      amount: money.money(0),
      marker: '',
      none: null,
    })
  })

  test('a partly pending cost is the money and "and … without cost" per Unit', () => {
    expect(gifted({ all_pending: false, amount: 1200, pending_by_unit: kgAndUnit })?.parts).toEqual({
      amount: money.money(1200),
      marker: ANALYSIS_TEXT.pendingSuffix('1,5\u00a0kg · 3\u00a0u'),
      none: null,
    })
  })

  test('a wholly pending cost has no amount and no currency, only its quantities', () => {
    const parts = gifted({
      all_pending: true,
      pending_by_unit: kgAndUnit,
    })?.parts
    expect(parts).toEqual({
      amount: null,
      marker: ANALYSIS_TEXT.noCostAlone('1,5\u00a0kg · 3\u00a0u'),
      none: null,
    })
    expect(parts?.marker).not.toContain('$')
    expect(parts?.marker.startsWith(' ')).toBe(false)
  })

  test('a week card and a month card carry the same gifted row', () => {
    const gift_cost: GiftCostView = {
      all_pending: false,
      amount: 1200,
      pending_by_unit: kgAndUnit,
    }
    const period = { ...week, gift_cost }
    const row = (card: CardProps) => amountRowsOf(card).find((entry) => entry.before === 'You gave away ')
    const weekRow = row(weekCard(period, figuresOf(period), false, money))
    const monthRow = row(monthCard({ ...period, month: '2026-09' }, figuresOf(period), money))
    expect(weekRow).toEqual({
      kind: 'amount',
      before: 'You gave away ',
      figure: money.money(1200),
      after: '',
      pending: ANALYSIS_TEXT.pendingSuffix('1,5\u00a0kg · 3\u00a0u'),
    })
    expect(monthRow).toEqual(weekRow)
  })
})

describe('periodFigures', () => {
  const kinds = (period: AnalysisWeekView) => periodFigures(period, money, testT).map((figure) => figure.kind)

  test('order: average sale, sold, gifted, cost of goods, expenses, purchases, profit, cash', () => {
    expect(kinds(week)).toEqual([
      'averageSale',
      'sold',
      'gifted',
      'costOfGoods',
      'expenses',
      'purchases',
      'profit',
      'cash',
    ])
  })

  test('shortfall and one entry per reason, in API order, sit after the cost of goods', () => {
    const full = {
      ...week,
      shortfall: cost(100),
      withdrawals: [reason(3, 'Gifts', 50), reason(2, 'Own use', 300)],
    }
    expect(kinds(full)).toEqual([
      'averageSale',
      'sold',
      'gifted',
      'costOfGoods',
      'shortfall',
      'withdrawal',
      'withdrawal',
      'expenses',
      'purchases',
      'profit',
      'cash',
    ])
    const labels = amountsOf(periodFigures(full, money, testT)).map((figure) => figure.before)
    expect(labels.slice(3, 6)).toEqual([`${SHORTFALL_LABEL} `, 'Gifts ', 'Own use '])
  })

  test('each figure reads as the API sent it, with its own words', () => {
    const figures = periodFigures(week, money, testT)
    expect(figures[1]).toEqual({ kind: 'sold', sold: week.sold })
    expect(amountsOf(figures).map((figure) => [figure.before, figure.parts.amount, figure.after])).toEqual([
      [`${ANALYSIS_TEXT.ventaPromedio} `, money.money(30000), ''],
      ['You gave away ', money.money(1200), ''],
      [`${COST_OF_GOODS_LABEL} `, money.money(30000), ''],
      [ANALYSIS_TEXT.gastos, money.money(5000), ''],
      [`${ANALYSIS_TEXT.compras} `, money.money(15000), ''],
      [ANALYSIS_TEXT.ganancia, money.money(85000), ''],
      [ANALYSIS_TEXT.caja, money.money(70000), ''],
    ])
  })

  test('a null Average sale has no amount, never "$ 0"; withNoSales fills in the words', () => {
    const figures = periodFigures({ ...week, average_sale: null }, money, testT)
    expect(amountsOf(figures)[0]?.parts).toEqual({
      amount: null,
      marker: '',
      none: null,
    })
    const filled = withNoSales(figures, NO_SALES)
    expect(amountsOf(filled)[0]?.parts).toEqual({
      amount: null,
      marker: '',
      none: NO_SALES,
    })
    expect(filled.slice(1)).toEqual(figures.slice(1))
  })

  test('withNoSales leaves a real Average sale alone', () => {
    const figures = periodFigures(week, money, testT)
    expect(withNoSales(figures, NO_SALES)).toEqual(figures)
  })

  test('the gifted words come from the t the caller passes', () => {
    addFixtureNamespace('inicio', inicioPseudo, 'en-XA')
    onTestFinished(() => removeFixtureNamespace('inicio', 'en-XA'))
    const figures = amountsOf(periodFigures(week, money, testTIn('en-XA')))
    expect(figures.find((figure) => figure.kind === 'gifted')?.before).toBe(`${inicioPseudo.regalaste} `)
  })

  test('Purchases of 0 is a real amount', () => {
    const purchases = periodFigures({ ...week, purchases: 0 }, money, testT)
      .filter(isAmountFigure)
      .find((figure) => figure.kind === 'purchases')
    expect(purchases?.parts.amount).toBe(money.money(0))
    expect(purchases?.parts.none).toBeNull()
  })

  test('a fully pending cost has only its grams; a partly pending one adds them to the amount', () => {
    const all = periodFigures({ ...week, cost_of_goods: cost(0, 4, true) }, money, testT)
    expect(all.filter(isAmountFigure).find((figure) => figure.kind === 'costOfGoods')?.parts).toEqual({
      amount: null,
      marker: ANALYSIS_TEXT.noCostAlone(formatGrams(4)),
      none: null,
    })
    const part = periodFigures(
      {
        ...week,
        cost_of_goods: cost(30000, 2.5),
        profit: { amount: 85000, pending_by_unit: grams(2.5) },
      },
      money,
      testT,
    )
    const marker = ANALYSIS_TEXT.pendingSuffix(formatGrams(2.5))
    expect(part.filter(isAmountFigure).find((figure) => figure.kind === 'costOfGoods')?.parts).toMatchObject({
      amount: money.money(30000),
      marker,
    })
    expect(part.filter(isAmountFigure).find((figure) => figure.kind === 'profit')?.parts).toMatchObject({
      amount: money.money(85000),
      marker,
    })
  })

  test('a withdrawal reason with every gram pending has only its grams', () => {
    const line: ReasonCostView = {
      reason_id: 1,
      name: 'Gifts',
      amount: null,
      pending: true,
      pending_by_unit: grams(3),
    }
    const figure = periodFigures({ ...week, withdrawals: [line] }, money, testT)
      .filter(isAmountFigure)
      .find((entry) => entry.kind === 'withdrawal')
    expect(figure?.parts).toEqual({
      amount: null,
      marker: ANALYSIS_TEXT.noCostAlone(formatGrams(3)),
      none: null,
    })
  })

  test('negative profit and cash keep their minus sign', () => {
    const figures = periodFigures({ ...week, profit: { amount: -4000, pending_by_unit: [] }, cash: -15000 }, money, testT)
    expect(figures.filter(isAmountFigure).find((figure) => figure.kind === 'profit')?.parts.amount).toBe(
      money.money(-4000),
    )
    expect(figures.filter(isAmountFigure).find((figure) => figure.kind === 'cash')?.parts.amount).toBe(
      money.money(-15000),
    )
    expect(money.money(-4000)).toMatch(/[-−]/)
  })
})

describe('weekCard', () => {
  test('rows in order, one per figure, no single grams line', () => {
    const card = weekCard(week, figuresOf(week), false, money)
    expect(card.title).toBe(formatDateShort('2026-09-28'))
    expect(card.headline).toBe(money.money(120000))
    expect(card.rows[1]).toEqual({ kind: 'sold', sold: week.sold })
    expect(amountRowsOf(card).map((row) => [row.before, row.figure])).toEqual([
      [`${ANALYSIS_TEXT.ventaPromedio} `, money.money(30000)],
      ['You gave away ', money.money(1200)],
      [`${COST_OF_GOODS_LABEL} `, money.money(30000)],
      [ANALYSIS_TEXT.gastos, money.money(5000)],
      [`${ANALYSIS_TEXT.compras} `, money.money(15000)],
      [ANALYSIS_TEXT.ganancia, money.money(85000)],
      [ANALYSIS_TEXT.caja, money.money(70000)],
    ])
    expect(amountRowsOf(card).map((row) => row.before)).not.toContain(`${COMMON_TEXT.grams} `)
    expect(card.current).toBe(false)
    expect(card.mark).toBeUndefined()
  })

  test('a null Average sale shows the No sales words and no figure', () => {
    const nothing = { ...week, average_sale: null }
    const card = weekCard(nothing, figuresOf(nothing), false, money)
    expect(card.rows[0]).toEqual({
      kind: 'amount',
      before: `${ANALYSIS_TEXT.ventaPromedio} `,
      figure: null,
      after: '',
      pending: null,
      none: NO_SALES,
    })
  })

  test('a fully pending cost has no figure, only its grams on the pending line', () => {
    const pending = { ...week, cost_of_goods: cost(0, 4, true) }
    const card = weekCard(pending, figuresOf(pending), false, money)
    expect(card.rows[3]).toMatchObject({
      before: `${COST_OF_GOODS_LABEL} `,
      figure: null,
      pending: ANALYSIS_TEXT.noCostAlone(formatGrams(4)),
    })
  })

  test('current and best come from the arguments and the API', () => {
    const best = { ...week, best: true }
    const card = weekCard(best, figuresOf(best), true, money)
    expect(card.current).toBe(true)
    expect(card.mark).toBe(BEST_WEEK_MARK)
  })
})

describe('monthCard', () => {
  const row: AnalysisMonthRowView = {
    ...week,
    month: '2026-09',
    first_day: '2026-09-01',
  }

  test('titled by the month, same rows as a week, never current nor marked', () => {
    const card = monthCard(row, figuresOf(row), money)
    expect(card.title).toBe(formatMonthLong('2026-09'))
    expect(card.headline).toBe(money.money(120000))
    expect(card.rows).toEqual(weekCard(week, figuresOf(week), false, money).rows)
    expect(card.current).toBeUndefined()
    expect(card.mark).toBeUndefined()
  })

  test('maps every fixture month', () => {
    for (const month of toAnalysisView(analysisFixture).months) {
      expect(monthCard(month, figuresOf(month), money).rows.length).toBeGreaterThanOrEqual(8)
    }
  })
})

describe('the Sold figure of a period', () => {
  const mixedWeek = toAnalysisView(structuredClone(analysisMixed)).weeks.find((one) => one.first_day === '2026-09-28')
  if (mixedWeek === undefined) throw new Error('variant has no week of 28/09')

  test('carries the period Sold as read, and isAmountFigure refuses it', () => {
    expect(mixedWeek.sold.byUnit.map((entry) => entry.unit)).toEqual(['unit', 'kilogram'])
    const figures = periodFigures(mixedWeek, money, testT)
    const sold = figures.find((entry) => entry.kind === 'sold')
    expect(sold).toEqual({ kind: 'sold', sold: mixedWeek.sold })
    expect(sold !== undefined && isAmountFigure(sold)).toBe(false)
    expect(figures.filter(isAmountFigure)).toHaveLength(figures.length - 1)
  })

  test('withNoSales leaves it alone and the card row carries the same Sold', () => {
    const figures = periodFigures(mixedWeek, money, testT)
    expect(withNoSales(figures, NO_SALES)).toEqual(figures)
    const card = weekCard(mixedWeek, withNoSales(figures, NO_SALES), false, money)
    expect(card.rows[1]).toEqual({ kind: 'sold', sold: mixedWeek.sold })
    expect(monthCard({ ...mixedWeek, month: '2026-10' }, figures, money).rows[1]).toEqual(card.rows[1])
  })
})
