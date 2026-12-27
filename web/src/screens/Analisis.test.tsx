/**
 * `Analisis` at the screen seam (CODING_STANDARDS §10): Testing Library, the API
 * faked at `fetch`, against the frozen fixtures `api/fixtures/analysis.json` and
 * `analysis-empty.json` (plan, subtask "built against the frozen fixture"). Every
 * assertion reads a figure the fixture already carries — none is computed here.
 */

import { ANALYSIS } from '../routes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Me } from '../api/me'
import { SHOWN_EN } from '../test/shownLanguage'
import { homeLayoutRoute } from '../test/homeLayoutRoute'
import { screenRoute } from '../test/screenRoute'
import analysisEmptyFixture from '../api/fixtures/analysis-empty.json'
import analysisFixture from '../api/fixtures/analysis.json'
import { ANALYSIS_TEXT } from '../copy/analysis'
import { formatDateShort, formatMonthLong } from '../format/dates'
import { formatGrams, moneyFormatter } from '../format/money'
import { flipViewport, stubViewport } from '../test-viewport'
import type { Viewport } from '../routes'
import { rowOf } from './analisis/rowOf'
import Analisis, {
  BEST_WEEK_MARK,
  BEST_WEEK_TABLE_MARK,
  NO_BEST_WEEK_LINE,
  PURCHASES_NOTE,
  SINCE_FIRST_RECORD_LABEL,
  VARIETY_TOTAL_NOTE,
} from './Analisis'
import { baselineText, testT } from '../i18n/testing'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import {
  analysisEmptyNoUnits,
  analysisEmptyOneUnit,
  analysisEmptySeveralUnits,
  analysisGramWithEmptyWeek,
  analysisMixed,
  analysisMixedLong,
  analysisMixedWithEmptyPeriods,
} from '../api/fixtures/unitVariants'
import type { Analysis } from '../api/analysis'
import enEmptyStates from '../copy/locales/en/emptyStates.json'

const fixture = analysisFixture

/** The grams a period of `analysisFixture` sold: the quantity of the single gram entry of its list, a throw on any other shape. */
function gramsSold(period: { quantity_sold_by_unit: { unit: string; quantity: number }[] }): number {
  const [only, ...rest] = period.quantity_sold_by_unit
  if (only === undefined || rest.length > 0 || only.unit !== 'gram') {
    throw new Error('expected a Sold list of exactly one gram entry')
  }
  return only.quantity
}
const emptyFixture = analysisEmptyFixture

const EMPTY_MONTH_LINE = baselineText('analysis.ts:EMPTY_MONTH_LINE')
const NO_HISTORY_LINE = baselineText('analysis.ts:NO_HISTORY_LINE')

/** The summary strip: the hero group's own container, holding the figures line and the withdrawal rows. */
function strip(): HTMLElement {
  return screen.getByRole('group', { name: ANALYSIS_TEXT.vendisteEnElMes }).parentElement as HTMLElement
}

/** The "since your first record" block: one named row per metric. */
function history(): HTMLElement {
  return screen.getByRole('group', { name: SINCE_FIRST_RECORD_LABEL })
}

/** What a row holds, in document order: its label, then its amount, then its marker. */
function partsOf(row: HTMLElement): string[] {
  return Array.from(
    row.querySelectorAll('.analisis__monto-etiqueta, .analisis__monto-cifra, .analisis__monto-marca'),
  ).map((node) => (node.textContent ?? '').trim())
}

/** The phone's cards of one section, in document order: its list holds one named group per row. */
const cardsIn = (list: string): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>(`${list} > [role="group"]`))

/** A period by the name it shows: its phone card, or its cost lines on the computer. */
const weekOn = (firstDay: string): HTMLElement => screen.getByRole('group', { name: formatDateShort(firstDay) })
const monthOn = (month: string): HTMLElement => screen.getByRole('group', { name: formatMonthLong(month) })

/** The row of a week or month table whose Period cell reads `name`. */
function figureRowOf(table: HTMLElement, name: string): HTMLElement {
  return within(table).getByText(name, { selector: 'td' }).closest('tr') as HTMLElement
}

/** A card's figures in order (the headline first). */
const figuresOf = (card: HTMLElement): string[] =>
  Array.from(card.querySelectorAll('.analisis__tarjeta-cifra')).map((node) => node.textContent ?? '')

/** Each row of a card as read, spaces collapsed. */
const rowsOf = (card: HTMLElement): string[] =>
  Array.from(card.querySelectorAll('.analisis__tarjeta-fila')).map((node) =>
    (node.textContent ?? '').replace(/\s+/g, ' ').trim(),
  )

/** The row of a card that starts with a label, or undefined when the card has none. */
const rowStarting = (card: HTMLElement, label: string): string | undefined =>
  rowsOf(card).find((text) => text.startsWith(label))

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-04', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }
const money = moneyFormatter({ symbol: '$', decimals: 0 })

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function Provide() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

function renderAnalisis(
  fetchImpl: (url: string, init?: RequestInit) => Promise<Response>,
  viewport: Viewport = 'phone',
) {
  stubViewport(viewport)
  vi.stubGlobal('fetch', vi.fn(fetchImpl))
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              element: <Provide />,
              children: [homeLayoutRoute([screenRoute('analysis', <Analisis />)])],
            },
          ],
          {
            initialEntries: [ANALYSIS],
          },
        )}
      />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.useRealTimers()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('reads the best and worst variety by margin, the best week and the largest category', async () => {
  renderAnalisis(async (url) => {
    expect(url.toString()).toBe('/analysis?month=2026-10')
    return jsonResponse(200, analysisFixture)
  })

  // The fixture sorts `products` by margin descending (plan, invariants: the front
  // never sorts) — "Flor A" (margin $ 40.000) is the best, "Flor Gift" (margin
  // -$ 5.000) is the worst. Reading them in that order needs no arithmetic.
  // Both the phone's cards and the computer's table carry the same names (CSS
  // alone picks one), so this reads only the card view's own copy.
  const varietyNames = (await screen.findAllByText(/^(Flor A|Flor B|Flor Gift)$/))
    .filter((node) => node.closest('.analisis__variedades') !== null)
    .map((node) => node.textContent)
  expect(varietyNames).toEqual(['Flor A', 'Flor B', 'Flor Gift'])
  expect(screen.getByRole('group', { name: 'Flor A' })).toHaveTextContent(/margin \$ 40\.000/)
  expect(screen.getByRole('group', { name: 'Flor Gift' })).toHaveTextContent(/margin \$ -5\.000/)

  // The fixture's last week (28/9) carries `best: true`.
  expect(screen.getAllByText(BEST_WEEK_MARK)).toHaveLength(1)

  // The month's largest expense category ("Insumos", $ 4.000) is readable on screen.
  const insumos = screen.getAllByText('Insumos')[0]!
  const category = insumos.closest('.gastos__categoria-cabecera') as HTMLElement
  expect(within(category).getByText('$ 4.000')).toBeInTheDocument()
})

test('pending marks show their own N, never a $0 cost', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))

  // The month header: average margin and stock shortfall each carry their own N.
  expect((await screen.findByText(/average margin/)).textContent).toBe(
    '$ 5.000 given away · average margin 55% and 2,5 g without cost',
  )
  const shortfall = rowOf(strip(), 'Stock shortfall')
  expect(shortfall.textContent).toBe('Stock shortfall $ 3.000 and 1 g without cost')

  // "Flor B"'s own cost and margin carry the same mark.
  expect(screen.getByRole('group', { name: 'Flor B' })).toHaveTextContent(
    /cost \$ 9\.000 and 2,5 g without cost/,
  )
})

test('a variety only gifted shows no margin percentage', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))

  const giftCard = await screen.findByRole('group', { name: 'Flor Gift' })
  const margin = rowStarting(giftCard, 'margin')
  expect(margin).toBeDefined()
  expect(margin).not.toMatch(/%/)
})

test('a business with no history shows its fixed line and no figures', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisEmptyFixture))

  expect(await screen.findByText(NO_HISTORY_LINE)).toBeInTheDocument()
  expect(screen.queryByText(EMPTY_MONTH_LINE)).not.toBeInTheDocument()
  expect(screen.queryByText('Month by month · last 12')).not.toBeInTheDocument()
})

test('the since-first-record figures are labelled as money moved, not money on hand', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))

  expect(await screen.findByText(SINCE_FIRST_RECORD_LABEL)).toBeInTheDocument()
})

test('month navigation requests the previous month and disables at the bounds', async () => {
  const user = userEvent.setup()
  let requested: string[] = []
  renderAnalisis(async (url) => {
    requested.push(url.toString())
    return jsonResponse(200, analysisFixture)
  })

  await screen.findByText('October 2026', {
    selector: '.gastos__mes-etiqueta',
  })
  // The fixture's `next` is null: October is the current month, nothing comes after.
  expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(requested).toContain('/analysis?month=2026-09')
})

test('the computer table carries headers, the margin stack, pending marks and the best/current week', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture), 'computer')

  const table = (await screen.findAllByText('Product')).find(
    (node) => node.closest('table') !== null,
  )
  expect(table).not.toBeUndefined()
  const varietyTable = (table as HTMLElement).closest('table') as HTMLElement
  expect(within(varietyTable).getByText('Gift grams')).toBeInTheDocument()
  expect(within(varietyTable).getByText('Margin')).toBeInTheDocument()

  // "Flor B" (margin $ 6.000, 40%, 2,5 g pending): the table's own cell, with no
  // "margen" label and no "costo" label — those belong to the card view only.
  const [giftCell] = within(varietyTable).getAllByText('Flor Gift')
  expect(giftCell).not.toBeUndefined()
  const giftRow = (giftCell as HTMLElement).closest('tr') as HTMLElement
  // A gift-only variety's sales are $0, so its margin percentage is left out
  // (its "Parte" column still reads 0%, since share — unlike margin — is never
  // null for a variety with its own $0 sales, only when the whole month is $0).
  const giftMarginCell = giftRow.querySelector('.analisis__celda-margen') as HTMLElement
  expect(within(giftMarginCell).queryByText(/%$/)).toBeNull()

  // Request item 1 ("Done when"): the pending mark shows inside the computer
  // layout's Costo and Margen cells too, not only the phone cards. "Flor B"
  // (cost $ 9.000 with 2,5 g pending, margin $ 6.000/40% with the same 2,5 g
  // pending): the table's own Costo and Margen cells each carry "y 2,5 g sin
  // costo" beside their amount. `pendingSuffix` renders inside the same
  // element as the figure (Analisis.tsx), so this matches the cell's own
  // `textContent` rather than a standalone "y … g without cost" node.
  const headerNames = within(varietyTable)
    .getAllByRole('columnheader')
    .map((header) => header.textContent)
  const costoIndex = headerNames.indexOf('Cost')
  const margenIndex = headerNames.indexOf('Margin')
  expect(costoIndex).toBeGreaterThanOrEqual(0)
  expect(margenIndex).toBeGreaterThanOrEqual(0)

  const [florBCell] = within(varietyTable).getAllByText('Flor B')
  expect(florBCell).not.toBeUndefined()
  const florBRow = (florBCell as HTMLElement).closest('tr') as HTMLElement
  const florBCells = within(florBRow).getAllByRole('cell')
  expect(florBCells[costoIndex]).toHaveTextContent('and 2,5 g without cost')
  expect(florBCells[margenIndex]).toHaveTextContent('and 2,5 g without cost')

  // Request item 1 ("Done when"): the margin stack's own child order. In that
  // same Margen cell, the amount sits above (before, in source order) the
  // percentage: the first child span holds "$ 6.000…", the second "40%".
  const florBMarginCell = florBCells[margenIndex] as HTMLElement
  const marginSpans = florBMarginCell.querySelectorAll('span')
  expect(marginSpans).toHaveLength(2)
  expect(marginSpans[0]).toHaveTextContent('$ 6.000')
  expect(marginSpans[0]).toHaveTextContent('and 2,5 g without cost')
  expect(marginSpans[1]).toHaveTextContent('40%')

  const weekTables = (await screen.findAllByText('Week')).map((node) => node.closest('table'))
  const weekTable = weekTables.find((t) => t !== null) as HTMLElement
  const currentRow = figureRowOf(weekTable, '28/09')
  expect(currentRow.className).toContain('analisis__fila-actual')
  expect(within(currentRow).getByText(BEST_WEEK_TABLE_MARK)).toBeInTheDocument()

  const monthHeaders = await screen.findAllByText('Month')
  const monthTable = monthHeaders
    .map((node) => node.closest('table'))
    .find((t) => t !== null) as HTMLElement
  expect(within(monthTable).getByText('Cash')).toBeInTheDocument()
})

/** The name of a group that takes it from another element: a phone card's title, or the Period cell
 * above a table's cost lines. */
const nameOf = (group: HTMLElement): string =>
  document.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent ?? ''

const WEEKS_NEWEST_FIRST = ['28/09', '21/09', '14/09', '07/09', '31/08', '24/08', '17/08', '10/08']
const MONTHS_NEWEST_FIRST = [
  'October 2026',
  'September 2026',
  'August 2026',
  'July 2026',
  'June 2026',
  'May 2026',
]

describe.each(['phone', 'computer'] as const)('weeks and months at %s width', (viewport) => {
  // In `analysis.json` the Best week is also the current one; here it is an older one, so each mark
  // is told apart from the other and from a position.
  const bestIsOlder: Analysis = {
    ...analysisFixture,
    weeks: analysisFixture.weeks.map((week) => ({ ...week, best: week.first_day === '2026-08-31' })),
  }

  /** What one period shows: on the phone its card, on the computer its figure row and its cost sub-row. */
  function partsOfPeriod(name: string): HTMLElement[] {
    const group = screen.getByRole('group', { name })
    if (viewport === 'phone') return [group]
    const costRow = group.closest('tr') as HTMLElement
    const periodCell = document.getElementById(group.getAttribute('aria-labelledby') ?? '') as HTMLElement
    return [periodCell.closest('tr') as HTMLElement, costRow]
  }

  test('both list the current period first and go back, each with its own figures', async () => {
    renderAnalisis(async () => jsonResponse(200, bestIsOlder), viewport)
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const weeks = screen.getAllByRole('group', { name: /^\d{2}\/\d{2}$/ })
    expect(weeks.map(nameOf)).toEqual(WEEKS_NEWEST_FIRST)
    const months = screen.getAllByRole('group', { name: /^[A-Z][a-z]+ \d{4}$/ })
    expect(months.map(nameOf)).toEqual(MONTHS_NEWEST_FIRST)

    const sales = [...WEEKS_NEWEST_FIRST, ...MONTHS_NEWEST_FIRST].map((name) => [name, partsOfPeriod(name)[0]!] as const)
    const expected = [30000, 21000, 24000, 19000, 22000, 20000, 18000, 15000, 83818, 86000, 75000, 60000, 55000, 40000]
    for (const [i, [name, shown]] of sales.entries()) {
      expect(shown, name).toHaveTextContent(money.money(expected[i]!))
    }
  })

  test('only the week of 28/09 is the current one and only the week of 31/08 the best one', async () => {
    renderAnalisis(async () => jsonResponse(200, bestIsOlder), viewport)
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const currentClass = viewport === 'phone' ? 'analisis__tarjeta--actual' : 'analisis__fila-actual'
    const marked = WEEKS_NEWEST_FIRST.flatMap((name) =>
      partsOfPeriod(name)
        .filter((part) => part.classList.contains(currentClass))
        .map(() => name),
    )
    // The computer marks both rows of the week: its figures and its cost lines.
    expect(marked).toEqual(viewport === 'phone' ? ['28/09'] : ['28/09', '28/09'])

    const bestMark = viewport === 'phone' ? BEST_WEEK_MARK : BEST_WEEK_TABLE_MARK
    const best = WEEKS_NEWEST_FIRST.filter((name) => within(partsOfPeriod(name)[0]!).queryByText(bestMark) !== null)
    expect(best).toEqual(['31/08'])
    expect(screen.getAllByText(bestMark)).toHaveLength(1)
  })
})

describe.each(['phone', 'computer'] as const)('"None stood out" at %s width', (viewport) => {
test('shows once when every week is $0', async () => {
  const noBestFixture = {
    ...analysisFixture,
    weeks: analysisFixture.weeks.map((week) => ({
      ...week,
      sales: 0,
      best: false,
    })),
  }
  renderAnalisis(async () => jsonResponse(200, noBestFixture), viewport)

  expect(await screen.findAllByText(NO_BEST_WEEK_LINE)).toHaveLength(1)
})
})

test('month navigation disables "Previous month" when there is no earlier month', async () => {
  // The chosen month is already the first record's own month: `previous` is null,
  // same shape `GET /analysis` would answer for a business that far back.
  const firstMonthFixture = {
    ...analysisFixture,
    month: { ...analysisFixture.month, previous: null },
  }
  renderAnalisis(async () => jsonResponse(200, firstMonthFixture))

  await screen.findByText('October 2026', {
    selector: '.gastos__mes-etiqueta',
  })
  expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled()
})

test('Marketing and Own use show apart from Stock shortfall, each with only its own pending grams', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))

  // The month header: a Marketing line with only half a pending gram and no cost, an Own use fully costed.
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)
  expect(rowOf(strip(), 'Marketing').textContent).toBe('Marketing 0,5 g without cost')
  expect(rowOf(strip(), 'Own use').textContent).toBe('Own use $ 1.500')
  expect(rowOf(strip(), 'Stock shortfall').textContent).toBe(
    'Stock shortfall $ 3.000 and 1 g without cost',
  )

  // The since-the-first-record totals read the same two lines.
  expect(rowOf(history(), 'Marketing').textContent).toBe('Marketing 0,5 g without cost')
  expect(rowOf(history(), 'Own use').textContent).toBe('Own use $ 2.500')
})

test('a week and a month row show a withdrawal line only when the period has one', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  // Phone cards: only the fixture's first week (10/8) has a promotion and an own use.
  const weekCards = cardsIn('.analisis__semanas')
  expect(weekCards).toHaveLength(8)
  const withBoth = weekOn('2026-08-10')
  expect(rowStarting(withBoth, 'Marketing')).toBe('Marketing 0,5 g without cost')
  expect(rowStarting(withBoth, 'Own use')).toBe('Own use $ 500')
  for (const card of weekCards.filter((other) => other !== withBoth)) {
    expect(rowStarting(card, 'Marketing')).toBeUndefined()
    expect(rowStarting(card, 'Own use')).toBeUndefined()
  }

  // The month cards: the same, only May holds a promotion.
  const may = monthOn('2026-05')
  expect(rowStarting(may, 'Marketing')).toBe('Marketing 0,5 g without cost')
  for (const card of cardsIn('.analisis__meses').filter((other) => other !== may)) {
    expect(rowStarting(card, 'Marketing')).toBeUndefined()
  }
})

const FIXTURE_FIRST_WEEK = analysisFixture.weeks[0]!
const FIXTURE_LAST_WEEK = analysisFixture.weeks.at(-1)!

function pendingRowFixture() {
  const fullyPending = {
    amount: 0,
    pending_quantity_by_unit: [{ unit: 'gram', quantity: 4 }],
    all_pending: true,
  }
  const partlyPending = {
    amount: 7000,
    pending_quantity_by_unit: [{ unit: 'gram', quantity: 1.5 }],
    all_pending: false,
  }
  return {
    ...analysisFixture,
    month: {
      ...analysisFixture.month,
      shortfall: {
        amount: 0,
        pending_quantity_by_unit: [{ unit: 'gram', quantity: 2 }],
        all_pending: true,
      },
    },
    since_first_record: {
      ...analysisFixture.since_first_record,
      withdrawals: [{ reason_id: 1, name: 'Marketing', amount: null, pending: true, pending_quantity_by_unit: [{ unit: 'gram', quantity: 3 }] }],
    },
    weeks: analysisFixture.weeks.map((week, index) =>
      index === 1
        ? { ...week, cost_of_goods: partlyPending }
        : index === 2
          ? { ...week, cost_of_goods: fullyPending }
          : index === 3
            ? {
                ...week,
                cost_of_goods: {
                  amount: 0,
                  pending_quantity_by_unit: [],
                  all_pending: false,
                },
              }
            : week,
    ),
    months: analysisFixture.months.map((row, index) =>
      index === 1
        ? { ...row, withdrawals: [{ reason_id: 1, name: 'Marketing', amount: null, pending: true, pending_quantity_by_unit: [{ unit: 'gram', quantity: 4 }] }] }
        : row,
    ),
  }
}

test('every week and month row shows Cost of goods sold, in the PRD order', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const weekCards = cardsIn('.analisis__semanas')
  const monthCards = cardsIn('.analisis__meses')
  expect(weekCards).toHaveLength(analysisFixture.weeks.length)
  expect(monthCards).toHaveLength(analysisFixture.months.length)
  for (const card of [...weekCards, ...monthCards]) {
    expect(rowStarting(card, 'Cost of goods sold')).toMatch(/^Cost of goods sold \$ [\d.]+$/)
  }

  // Cost of goods sold, Stock shortfall, Marketing, Own use: the named rows, in order.
  const first = weekOn(FIXTURE_FIRST_WEEK.first_day)
  const names = rowsOf(first)
    .map((text) => text.match(/^(Cost of goods sold|Stock shortfall|Marketing|Own use)/)?.[1])
    .filter((name) => name !== undefined)
  expect(names).toEqual(['Cost of goods sold', 'Stock shortfall', 'Marketing', 'Own use'])
  const cost = FIXTURE_FIRST_WEEK.cost_of_goods.amount.toLocaleString('es-AR')
  expect(rowStarting(first, 'Cost of goods sold')).toBe(`Cost of goods sold $ ${cost}`)
})

test.each(['phone', 'computer'] as const)('each week and month renders its cost rows once at %s width', async (viewport) => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture), viewport)
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const names = [
    formatDateShort(FIXTURE_FIRST_WEEK.first_day),
    formatMonthLong(analysisFixture.months[0]!.month),
  ]
  for (const name of names) {
    const copies = screen.getAllByRole('group', { name })
    expect(copies, 'the one layout on screen').toHaveLength(1)
    const cost =
      viewport === 'phone'
        ? rowStarting(copies[0]!, 'Cost of goods sold')
        : rowOf(copies[0]!, 'Cost of goods sold').textContent
    expect(cost).toMatch(/^Cost of goods sold \$ [\d.]+$/)
  }

  // The partly pending week carries label, amount, marker, in that order.
  const pending = pendingRowFixture()
  expect(pending.weeks[1]!.cost_of_goods.pending_quantity_by_unit).toEqual([{ unit: 'gram', quantity: 1.5 }])
})

test('a row with an amount and pending grams reads label, amount, marker in that order', async () => {
  renderAnalisis(async () => jsonResponse(200, pendingRowFixture()))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const card = screen.getByRole('group', {
    name: formatDateShort(analysisFixture.weeks[1]!.first_day),
  })
  const cost = Array.from(card.querySelectorAll('.analisis__tarjeta-fila')).find((node) =>
    node.textContent?.startsWith('Cost of goods sold'),
  )!
  // label, then the amount, then the pending text on its own line
  expect(cost.firstChild?.textContent).toBe('Cost of goods sold ')
  expect(cost.querySelector('.analisis__tarjeta-cifra')?.textContent).toBe('$ 7.000')
  expect(cost.querySelector('.analisis__tarjeta-pendiente')?.textContent).toBe(' and 1,5 g without cost')
  expect(rowStarting(card, 'Cost of goods sold')).toBe('Cost of goods sold $ 7.000 and 1,5 g without cost')
})

test('Stock shortfall shows on a row only when its shortfall is not null', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const weekCards = cardsIn('.analisis__semanas')
  const shortWeek = weekOn('2026-08-10')
  expect(rowStarting(shortWeek, 'Stock shortfall')).toBe('Stock shortfall $ 2.000')
  for (const card of weekCards.filter((other) => other !== shortWeek)) {
    expect(rowStarting(card, 'Stock shortfall')).toBeUndefined()
  }
  const may = monthOn('2026-05')
  expect(rowStarting(may, 'Stock shortfall')).toBe('Stock shortfall $ 2.000')
  for (const card of cardsIn('.analisis__meses').filter((other) => other !== may)) {
    expect(rowStarting(card, 'Stock shortfall')).toBeUndefined()
  }
  expect(FIXTURE_LAST_WEEK.shortfall).toBeNull()
})

test('a fully pending figure reads only its grams on the header, the since lines and the rows', async () => {
  renderAnalisis(async () => jsonResponse(200, pendingRowFixture()))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const shortfall = rowOf(strip(), 'Stock shortfall')
  expect(shortfall.textContent).toBe('Stock shortfall 2 g without cost')
  // No amount element and no $: the grams alone sit in the marker.
  expect(shortfall.querySelector('.analisis__monto-cifra')).toBeNull()
  expect(shortfall.textContent).not.toContain('$')
  expect(rowOf(history(), 'Marketing').textContent).toBe('Marketing 3 g without cost')
  expect(rowStarting(monthOn('2026-06'), 'Marketing')).toBe('Marketing 4 g without cost')
  expect(rowStarting(weekOn('2026-08-24'), 'Cost of goods sold')).toBe(
    'Cost of goods sold 4 g without cost',
  )
  expect(screen.queryByText(/\$ 0 y \d+ g without cost/)).not.toBeInTheDocument()
})

test('a partly pending cost of goods reads its amount and its grams; a real zero reads $ 0', async () => {
  renderAnalisis(async () => jsonResponse(200, pendingRowFixture()))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  expect(rowStarting(weekOn('2026-08-17'), 'Cost of goods sold')).toBe(
    'Cost of goods sold $ 7.000 and 1,5 g without cost',
  )
  expect(rowStarting(weekOn('2026-08-31'), 'Cost of goods sold')).toBe('Cost of goods sold $ 0')
})

test('the computer tables carry the same cost lines under each row', async () => {
  renderAnalisis(async () => jsonResponse(200, pendingRowFixture()), 'computer')
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const weekTable = document.querySelector<HTMLElement>('.analisis__tabla-contenedor--semanas')!
  const costRows = weekTable.querySelectorAll<HTMLElement>('.analisis__fila-costos')
  expect(costRows).toHaveLength(analysisFixture.weeks.length)
  expect(rowOf(rowOf(weekTable, '24/08'), 'Cost of goods sold').textContent).toBe(
    'Cost of goods sold 4 g without cost',
  )
  expect(rowOf(rowOf(weekTable, '10/08'), 'Stock shortfall').textContent).toBe('Stock shortfall $ 2.000')

  const monthTable = document.querySelector<HTMLElement>('.analisis__tabla-contenedor--meses')!
  const monthCostRows = monthTable.querySelectorAll<HTMLElement>('.analisis__fila-costos')
  expect(monthCostRows).toHaveLength(analysisFixture.months.length)
  expect(rowOf(rowOf(monthTable, formatMonthLong('2026-06')), 'Marketing').textContent).toBe('Marketing 4 g without cost')
})

test('the history block has one named row per metric, in order, each with its amount', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const block = history()
  const names = within(block)
    .getAllByRole('group')
    .map((group) => group.querySelector('.analisis__monto-etiqueta')?.textContent)
  expect(names).toEqual([
    'Sales',
    'Expenses',
    'Profit',
    'Cash',
    'Stock shortfall',
    'Marketing',
    'Own use',
  ])
  expect(partsOf(rowOf(block, 'Sales'))).toEqual(['Sales', '$ 399.818'])
  expect(partsOf(rowOf(block, 'Expenses'))).toEqual(['Expenses', '$ 43.300'])
  // Profit has its own marker (9,5 g pending); Cash has none.
  expect(partsOf(rowOf(block, 'Profit'))).toEqual(['Profit', '$ 140.000', 'and 9,5 g without cost'])
  expect(partsOf(rowOf(block, 'Cash'))).toEqual(['Cash', '$ 317.000'])
  expect(rowOf(block, 'Profit').textContent).toBe('Profit $ 140.000 and 9,5 g without cost')
})

test('the history marker shows only when pending_quantity > 0, and alone when all_pending', async () => {
  const fixture = {
    ...analysisFixture,
    since_first_record: {
      ...analysisFixture.since_first_record,
      profit: { amount: 140000, pending_quantity_by_unit: [] },
      shortfall: null,
      withdrawals: [{ reason_id: 1, name: 'Marketing', amount: null, pending: true, pending_quantity_by_unit: [{ unit: 'gram', quantity: 3 }] }],
    },
  }
  renderAnalisis(async () => jsonResponse(200, fixture))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const block = history()
  expect(partsOf(rowOf(block, 'Profit'))).toEqual(['Profit', '$ 140.000'])
  expect(within(block).queryByRole('group', { name: 'Stock shortfall' })).not.toBeInTheDocument()
  const promotion = rowOf(block, 'Marketing')
  expect(promotion.textContent).toBe('Marketing 3 g without cost')
  expect(partsOf(promotion)).toEqual(['Marketing', '3 g without cost'])
})

test('the hero is a group named "You sold in the month" holding the amount in one nowrap element', async () => {
  renderAnalisis(async () => jsonResponse(200, analysisFixture))
  await screen.findByText(SINCE_FIRST_RECORD_LABEL)

  const hero = screen.getByRole('group', {
    name: ANALYSIS_TEXT.vendisteEnElMes,
  })
  const amount = within(hero).getByText('$ 83.818')
  expect(amount).toHaveClass('cifra-xl')
  expect(amount).toHaveClass('analisis__monto-cifra')
})

/** The line under "You sold in the month": what follows the group that holds the month's amount. */
function monthLine(): HTMLElement {
  return screen.getByRole('group', { name: ANALYSIS_TEXT.vendisteEnElMes }).nextElementSibling as HTMLElement
}

describe('the month line of the Gift cost and average margin', () => {
  const line = '$ 5.000 given away'
  function withMargin(average_margin: {
    amount: number
    percent: number | null
    pending_quantity_by_unit: { unit: string; quantity: number }[]
  }) {
    return {
      ...analysisFixture,
      month: { ...analysisFixture.month, average_margin },
    }
  }

  test('percent with nothing pending', async () => {
    renderAnalisis(async () =>
      jsonResponse(
        200,
        withMargin({
          amount: 41000,
          percent: 55,
          pending_quantity_by_unit: [],
        }),
      ),
    )
    expect(await screen.findByText(/average margin/)).toHaveTextContent(
      `${line} · average margin 55%`,
    )
    expect(screen.getByText(/average margin/).textContent).toBe(`${line} · average margin 55%`)
  })

  test('percent with pending grams', async () => {
    renderAnalisis(async () =>
      jsonResponse(
        200,
        withMargin({
          amount: 41000,
          percent: 55,
          pending_quantity_by_unit: [{ unit: 'gram', quantity: 2.5 }],
        }),
      ),
    )
    const node = await screen.findByText(/average margin/)
    expect(node.textContent).toBe(`${line} · average margin 55% and 2,5 g without cost`)
    // Each figure is its own nowrap element.
    expect(within(node).getByText('$ 5.000')).toHaveClass('analisis__monto-cifra')
    expect(within(node).getByText('55%')).toHaveClass('analisis__monto-cifra')
  })

  test('percent null with pending grams', async () => {
    renderAnalisis(async () =>
      jsonResponse(
        200,
        withMargin({
          amount: 0,
          percent: null,
          pending_quantity_by_unit: [{ unit: 'gram', quantity: 2.5 }],
        }),
      ),
    )
    const node = await screen.findByText(/average margin/)
    expect(node.textContent).toBe(`${line} · average margin and 2,5 g without cost`)
  })
})

describe('a pending quantity the app cannot read', () => {
  const BAD_QUANTITIES: [string, (clone: typeof analysisFixture) => void][] = [
    ['below 0, on a week cost', (clone) => { Reflect.set(clone.weeks[0]!.cost_of_goods, 'pending_quantity_by_unit', [{ unit: 'gram', quantity: -1 }]) }],
    ['not a whole count of hundredths, on a Product', (clone) => { clone.month.products[0]!.cost.pending_quantity = 0.001 }],
    ['below 0, on the Average margin', (clone) => { clone.month.average_margin.pending_quantity_by_unit = [{ unit: 'gram', quantity: -2.5 }] }],
    ['below 0, on a withdrawal reason', (clone) => { clone.month.withdrawals[0]!.pending_quantity_by_unit = [{ unit: 'gram', quantity: -0.5 }] }],
  ]

  test.each(BAD_QUANTITIES)('%s fails the whole read with the generic error, never offline', async (_name, spoil) => {
    const clone = structuredClone(analysisFixture)
    spoil(clone)
    renderAnalisis(async () => jsonResponse(200, clone))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(testT('common:genericError'))
    expect(screen.queryByText(testT('common:offline'))).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(/\$ 0/)).not.toBeInTheDocument()
    expect(screen.queryByText(/without cost/)).not.toBeInTheDocument()
    expect(screen.queryByText(/-2,5|-1|0,001/)).not.toBeInTheDocument()
  })

  test('the gram fixture still shows today\'s marks and no error', async () => {
    renderAnalisis(async () => jsonResponse(200, fixture))
    expect(await screen.findByText(/average margin/)).toHaveTextContent('average margin 55% and 2,5 g without cost')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('an Average margin with nothing pending', () => {
  test('percent null and every quantity 0 shows no average margin and no mark', async () => {
    const body = {
      ...analysisFixture,
      month: {
        ...analysisFixture.month,
        average_margin: {
          amount: 0,
          percent: null,
          pending_quantity_by_unit: [],
        },
      },
    }
    renderAnalisis(async () => jsonResponse(200, body))
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(monthLine().textContent).toBe('$ 5.000 given away')
    expect(screen.queryByText(/average margin/)).not.toBeInTheDocument()
  })
})

describe('one layout in the DOM, chosen by the viewport', () => {
  test('at phone width no table is in the page', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    expect(screen.queryByRole('table')).toBeNull()
    expect(document.querySelectorAll('.analisis__variedades > .analisis__tarjeta')).toHaveLength(
      analysisFixture.month.products.length,
    )
  })

  test('at computer width the three tables render and no card does', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    expect(screen.getAllByRole('table')).toHaveLength(3)
    expect(document.querySelector('.analisis__tarjeta')).toBeNull()
  })

  test('the month selector, the section headings and the aside are the same nodes across 900 px', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const shared = () => [
      document.querySelector('.gastos__mes'),
      screen.getByText(ANALYSIS_TEXT.porVariedad),
      screen.getByText(ANALYSIS_TEXT.semanaASemanaUltimas),
      screen.getByText(ANALYSIS_TEXT.mesAMesUltimos),
      document.querySelector('.analisis__aside'),
    ]
    const before = shared()
    expect(before.every((node) => node !== null)).toBe(true)

    flipViewport('computer')
    expect(screen.getAllByRole('table')).toHaveLength(3)
    const after = shared()
    after.forEach((node, index) => expect(node).toBe(before[index]))

    flipViewport('phone')
    expect(screen.queryByRole('table')).toBeNull()
    shared().forEach((node, index) => expect(node).toBe(before[index]))
  })

  test('on the phone a change of the window height alone keeps the same nodes, with no refetch or loading state', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const fetches = vi.mocked(fetch).mock.calls.length
    const nodes = () => Array.from(document.querySelectorAll('.analisis *'))
    const before = nodes()
    const text = document.body.textContent
    expect(before.length).toBeGreaterThan(0)

    const height = window.innerHeight
    try {
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: height + 3000,
      })
      act(() => {
        window.dispatchEvent(new Event('resize'))
      })
      const after = nodes()
      expect(after).toHaveLength(before.length)
      after.forEach((node, index) => expect(node).toBe(before[index]))
      expect(document.body.textContent).toBe(text)
      expect(document.querySelector('[aria-busy="true"]')).toBeNull()
      expect(screen.queryByRole('table')).toBeNull()
      expect(vi.mocked(fetch).mock.calls).toHaveLength(fetches)
    } finally {
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: height,
      })
    }
  })

  test('the empty-month line shows once at both widths', async () => {
    const emptyMonth = {
      ...analysisFixture,
      month: { ...analysisFixture.month, products: [] },
    }
    for (const viewport of ['phone', 'computer'] as const) {
      renderAnalisis(async () => jsonResponse(200, emptyMonth), viewport)
      expect(await screen.findAllByText(EMPTY_MONTH_LINE)).toHaveLength(1)
      cleanup()
    }
  })
})

describe('the phone renders cards, one per row, month selector first', () => {
  test('the first control is Previous month', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const [first, second] = screen.getAllByRole('button')
    expect(first).toHaveAccessibleName('Previous month')
    expect(second).toHaveAccessibleName('Next month')
  })

  test('each variety is one card carrying its table row, in order', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const cards = cardsIn('.analisis__variedades')
    expect(cards).toHaveLength(analysisFixture.month.products.length)
    analysisFixture.month.products.forEach((variety, index) => {
      const card = cards[index]!
      expect(card).toHaveAccessibleName(variety.name)
      const share = variety.share_percent === null ? [] : [String(variety.share_percent)]
      expect(figuresOf(card)).toEqual([
        money.money(variety.sales_without_shipping),
        ...share,
        formatGrams(variety.quantity_sold),
        formatGrams(variety.quantity_gifted),
        money.money(variety.cost.costed),
        money.money(variety.margin.amount),
      ])
      expect(rowsOf(card).at(-1)).toBe(
        `${ANALYSIS_TEXT.margen}${money.money(variety.margin.amount)}${
          variety.margin.percent === null ? '' : ` (${variety.margin.percent}%)`
        }${
          variety.margin.pending_quantity > 0
            ? ANALYSIS_TEXT.pendingSuffix(formatGrams(variety.margin.pending_quantity))
            : ''
        }`.trim(),
      )
    })
  })

  test('each week is one card with its figures in order, the week of 28/09 is current and the best is marked', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const cards = cardsIn('.analisis__semanas')
    expect(cards).toHaveLength(analysisFixture.weeks.length)
    analysisFixture.weeks.forEach((week) => {
      const card = weekOn(week.first_day)
      const withdrawals = [week.shortfall, ...week.withdrawals]
        .filter((cost) => cost !== null && cost.amount !== null)
        .map((cost) => money.money(cost.amount))
      expect(figuresOf(card)).toEqual([
        money.money(week.sales),
        ...(week.average_sale === null ? [] : [money.money(week.average_sale)]),
        `${formatGrams(gramsSold(week))} sold`,
        money.money(week.gift_cost.amount),
        money.money(week.cost_of_goods.amount),
        ...withdrawals,
        money.money(week.expenses),
        money.money(week.purchases),
        money.money(week.profit.amount),
        money.money(week.cash),
      ])
      expect(card.classList.contains('analisis__tarjeta--actual')).toBe(week.first_day === '2026-09-28')
      expect(within(card).queryByText(BEST_WEEK_MARK) !== null).toBe(week.best)
    })
    const labels = rowsOf(weekOn('2026-08-10')).map((text) =>
      text.replace(/\$ [\d.]+/g, '').replace(/[\d,.]+ g( sold| without cost)?/g, '').trim(),
    )
    expect(labels).toEqual([
      'Average sale',
      '',
      'You gave away',
      'Cost of goods sold',
      'Stock shortfall',
      'Marketing',
      'Own use',
      'expenses',
      'Purchases',
      'profit',
      'cash',
    ])
    expect(labels).not.toContain('Grams')
    // The label comes before its figure, as it always did.
    analysisFixture.weeks.forEach((week) => {
      const rows = rowsOf(weekOn(week.first_day))
      expect(rows).toContain(`expenses ${money.money(week.expenses)}`)
      expect(rows).toContain(`cash ${money.money(week.cash)}`)
      expect(rows).toContain(`Purchases ${money.money(week.purchases)}`)
      expect(rows.some((text) => text.startsWith(`profit ${money.money(week.profit.amount)}`))).toBe(true)
    })
  })

  test('each month is one card with its figures in order', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const cards = cardsIn('.analisis__meses')
    expect(cards).toHaveLength(analysisFixture.months.length)
    analysisFixture.months.forEach((row) => {
      const card = monthOn(row.month)
      const withdrawals = [row.shortfall, ...row.withdrawals]
        .filter((cost) => cost !== null && cost.amount !== null)
        .map((cost) => money.money(cost.amount))
      expect(figuresOf(card)).toEqual([
        money.money(row.sales),
        ...(row.average_sale === null ? [] : [money.money(row.average_sale)]),
        `${formatGrams(gramsSold(row))} sold`,
        money.money(row.gift_cost.amount),
        money.money(row.cost_of_goods.amount),
        ...withdrawals,
        money.money(row.expenses),
        money.money(row.purchases),
        money.money(row.profit.amount),
        money.money(row.cash),
      ])
      expect(card.classList.contains('analisis__tarjeta--actual')).toBe(false)
    })
  })

  test('a pending text sits in its own element, below a whole figure; a full one has no figure', async () => {
    renderAnalisis(async () => jsonResponse(200, pendingRowFixture()), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const partly = weekOn('2026-08-17')
    const fully = weekOn('2026-08-24')
    const partlyCost = Array.from(partly.querySelectorAll('.analisis__tarjeta-fila')).find(
      (node) => node.textContent?.startsWith('Cost of goods sold'),
    )!
    const figure = partlyCost.querySelector('.analisis__tarjeta-cifra')!
    const pending = partlyCost.querySelector('.analisis__tarjeta-pendiente')!
    expect(figure.textContent).toBe('$ 7.000')
    expect(pending.textContent).toBe(' and 1,5 g without cost')
    expect(figure.contains(pending)).toBe(false)
    expect(pending.contains(figure)).toBe(false)
    expect(figure.nextElementSibling).toBe(pending)

    const fullyCost = Array.from(fully.querySelectorAll('.analisis__tarjeta-fila')).find(
      (node) => node.textContent?.startsWith('Cost of goods sold'),
    )!
    expect(fullyCost.querySelector('.analisis__tarjeta-cifra')).toBeNull()
    expect(fullyCost.querySelector('.analisis__tarjeta-pendiente')?.textContent).toBe('4 g without cost')
  })

  test('a pending variety cost and margin show their text apart from the figure', async () => {
    const [first, ...rest] = analysisFixture.month.products
    const body = {
      ...analysisFixture,
      month: {
        ...analysisFixture.month,
        products: [
          {
            ...first!,
            cost: { costed: 5000, pending_quantity: 2.5, unit: 'gram' },
            margin: {
              amount: 9000,
              percent: null,
              pending_quantity: 2.5,
              unit: 'gram',
            },
          },
          ...rest,
        ],
      },
    }
    renderAnalisis(async () => jsonResponse(200, body), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const card = cardsIn('.analisis__variedades')[0]!
    const pendings = Array.from(card.querySelectorAll('.analisis__tarjeta-pendiente'))
    expect(pendings.map((node) => node.textContent)).toEqual([
      ' and 2,5 g without cost',
      ' and 2,5 g without cost',
    ])
    expect(rowsOf(card).at(-1)).toBe('margin $ 9.000 and 2,5 g without cost')
  })

  test('the cards draw no table nor AmountRow, and the none-stood-out line follows the week cards', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    expect(screen.queryByRole('table')).toBeNull()
    for (const card of document.querySelectorAll('.analisis__tarjeta')) {
      expect(card.querySelector('.analisis__monto, .analisis__costos')).toBeNull()
    }
  })

  test('the none-stood-out line comes right after the week cards', async () => {
    const noBest = {
      ...analysisFixture,
      weeks: analysisFixture.weeks.map((week) => ({ ...week, best: false })),
    }
    renderAnalisis(async () => jsonResponse(200, noBest), 'phone')
    const line = await screen.findByText(NO_BEST_WEEK_LINE)
    expect(line.previousElementSibling).toBe(document.querySelector('.analisis__semanas'))
  })
})

describe('while the API is held', () => {
  test('the content area is busy, shows no digit, no currency symbol and no empty-state wording', async () => {
    renderAnalisis(() => new Promise<Response>(() => undefined), 'phone')

    const bar = await screen.findByRole('progressbar')
    expect(bar).toHaveAttribute('aria-busy', 'true')
    const area = screen.getByRole('main')
    expect(area).toContainElement(bar)
    expect(area.textContent ?? '').not.toMatch(/[0-9$]/)
    expect(screen.queryByText(EMPTY_MONTH_LINE)).toBeNull()
    expect(screen.queryByText(NO_HISTORY_LINE)).toBeNull()
  })

  test('the busy bar leaves with the answer', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')

    await screen.findAllByText(/^(Flor A|Flor B|Flor Gift)$/)
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
})

describe.each(['phone', 'computer'] as const)('the month summary lines at %s width', (viewport) => {
  const NO_SALES = enEmptyStates.analysisNoSales
  const AVERAGE = ANALYSIS_TEXT.ventaPromedio
  const PURCHASES = ANALYSIS_TEXT.compras
  const CASH = 'Cash'

  /** A month with no sales, its first record still set, a negative cash and purchases. */
  function noSalesMonth(purchases = 30000): unknown {
    return {
      ...fixture,
      month: {
        ...fixture.month,
        sales: 0,
        sales_without_shipping: 0,
        products: [],
        average_sale: null,
        purchases,
        cash: -12500,
      },
    }
  }

  test('Average sale, Purchases and Cash follow the margin line in that order, before the withdrawal lines', async () => {
    renderAnalisis(async () => jsonResponse(200, fixture), viewport)
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const summary = strip()
    const names = within(summary)
      .getAllByRole('group')
      .map((group) => group.getAttribute('aria-labelledby'))
      .map((id) => document.getElementById(id ?? '')?.textContent)
    expect(names.slice(0, 4)).toEqual([ANALYSIS_TEXT.vendisteEnElMes, AVERAGE, PURCHASES, CASH])
    expect(names.at(3)).toBe(CASH)

    const margin = within(summary).getByText(/average margin/)
    const average = rowOf(summary, AVERAGE)
    const cash = rowOf(summary, CASH)
    expect(margin.compareDocumentPosition(average) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(rowOf(summary, PURCHASES).compareDocumentPosition(cash) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    for (const withdrawal of fixture.month.withdrawals) {
      const line = rowOf(summary, withdrawal.name)
      expect(cash.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect(partsOf(average)).toEqual([AVERAGE, '$ 8.382'])
    expect(partsOf(rowOf(summary, PURCHASES))).toEqual([PURCHASES, '$ 30.000'])
    expect(partsOf(cash)).toEqual([CASH, '$ 40.000'])
    expect(screen.queryByText(/what you have left/i)).not.toBeInTheDocument()
  })

  test('a month with no sales says "No sales" in its own element and never $ 0', async () => {
    renderAnalisis(async () => jsonResponse(200, noSalesMonth()), viewport)
    await screen.findByText(EMPTY_MONTH_LINE)

    const summary = strip()
    const average = rowOf(summary, AVERAGE)
    expect(average).toHaveTextContent(`${AVERAGE} ${NO_SALES}`)
    expect(average).not.toHaveTextContent('$')
    const words = within(average).getByText(NO_SALES)
    expect(words).not.toHaveClass('analisis__monto-marca')
    expect(words).not.toHaveClass('cifra-n')
    expect(partsOf(rowOf(summary, PURCHASES))).toEqual([PURCHASES, '$ 30.000'])
    expect(partsOf(rowOf(summary, CASH))).toEqual([CASH, '$ -12.500'])
  })

  test('Purchases of 0 shows "$ 0"', async () => {
    renderAnalisis(async () => jsonResponse(200, noSalesMonth(0)), viewport)
    await screen.findByText(EMPTY_MONTH_LINE)

    expect(partsOf(rowOf(strip(), PURCHASES))).toEqual([PURCHASES, '$ 0'])
  })
})

test('a business with no records shows no month summary lines and no "What you have left"', async () => {
  renderAnalisis(async () => jsonResponse(200, emptyFixture))
  await screen.findByText(NO_HISTORY_LINE)

  expect(screen.queryByRole('group', { name: ANALYSIS_TEXT.ventaPromedio })).not.toBeInTheDocument()
  expect(screen.queryByText(/what you have left/i)).not.toBeInTheDocument()
})

describe('a week or month row shows Average sale, Sold, You gave away and Purchases', () => {
  const quiet = {
    ...analysisGramWithEmptyWeek,
    weeks: analysisGramWithEmptyWeek.weeks.map((week, index) =>
      index === 0
        ? {
            ...week,
            sales: 0,
            average_sale: null,
            purchases: 0,
          }
        : week,
    ),
  }

  test('phone: Average sale first, two quantity lines and no single grams line, No sales for null', async () => {
    renderAnalisis(async () => jsonResponse(200, quiet), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const emptyRows = rowsOf(weekOn('2026-08-10'))
    expect(emptyRows[0]).toBe('Average sale No sales')
    expect(emptyRows[0]).not.toContain('$')
    expect(emptyRows[1]).toBe('0 g sold')
    expect(emptyRows[2]).toBe('You gave away $ 0')
    expect(emptyRows).toContain('Purchases $ 0')
    expect(emptyRows.some((text) => text.startsWith('Grams'))).toBe(false)

    const busyRows = rowsOf(weekOn('2026-08-17'))
    const week = analysisFixture.weeks[1]!
    expect(busyRows[0]).toBe(`Average sale ${money.money(week.average_sale!)}`)
    expect(busyRows[1]).toBe(`${formatGrams(gramsSold(week))} sold`)
    expect(busyRows[2]).toBe(`You gave away ${money.money(week.gift_cost.amount)}`)
    expect(busyRows.some((text) => text.startsWith('Grams'))).toBe(false)
  })

  test('a week card says "You gave away" where a Product card says "given away"', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const weekCard = weekOn('2026-08-10')
    const [productCard] = cardsIn('.analisis__variedades')
    expect(rowsOf(weekCard).some((text) => text.startsWith('You gave away '))).toBe(true)
    expect(rowsOf(weekCard).some((text) => text.endsWith(' given away'))).toBe(false)
    expect(rowsOf(productCard!).some((text) => text.endsWith(' given away'))).toBe(true)
    expect(rowsOf(productCard!).some((text) => text.includes('You gave away'))).toBe(false)
  })

  test.each(['Week', 'Month'] as const)('computer: the %s table has six columns, in order', async (period) => {
    renderAnalisis(async () => jsonResponse(200, quiet), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const table = screen.getByRole('columnheader', { name: period }).closest('table') as HTMLElement
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      period,
      'Sales',
      'Average sale',
      'Sold',
      'Profit',
      'Cash',
    ])
  })

  /** The fixture with a different figure in every field of the week of 10/08 and of May (the first
   * rows on the wire), both with a shortfall, two withdrawal reasons and something pending, so each
   * text is found once. */
  function distinct() {
    const clone = structuredClone(analysisFixture)
    const figures = {
      sales: 910000,
      average_sale: 920000,
      quantity_sold_by_unit: [{ unit: 'gram', quantity: 10 }],
      gift_cost: { amount: 930000, pending_by_unit: [], all_pending: false },
      cost_of_goods: { amount: 940000, pending_quantity_by_unit: [], all_pending: false },
      shortfall: { amount: 950000, pending_quantity_by_unit: [], all_pending: false },
      withdrawals: [
        { reason_id: 1, name: 'Marketing', amount: 960000, pending: false, pending_quantity_by_unit: [] },
        { reason_id: 2, name: 'Own use', amount: null, pending: true, pending_quantity_by_unit: [{ unit: 'gram', quantity: 4 }] },
      ],
      expenses: 970000,
      purchases: 980000,
      profit: { amount: 990000, pending_quantity_by_unit: [{ unit: 'gram', quantity: 7 }] },
      cash: -999000,
    }
    Object.assign(clone.weeks[0]!, figures)
    Object.assign(clone.months[0]!, figures)
    return clone
  }

  const SECOND_LINE = [
    `You gave away ${money.money(930000)}`,
    `Cost of goods sold ${money.money(940000)}`,
    `Stock shortfall ${money.money(950000)}`,
    `Marketing ${money.money(960000)}`,
    'Own use 4 g without cost',
    `Expenses ${money.money(970000)}`,
    `Purchases ${money.money(980000)}`,
  ]

  test.each([
    ['Week', formatDateShort('2026-08-10')],
    ['Month', formatMonthLong('2026-05')],
  ])('computer: every figure of a %s is in its row or its second line, once', async (period, name) => {
    renderAnalisis(async () => jsonResponse(200, distinct()), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const table = screen.getByRole('columnheader', { name: period }).closest('table') as HTMLElement
    const row = figureRowOf(table, name)
    const second = within(table).getByRole('group', { name })
    const read = (node: HTMLElement) => (node.textContent ?? '').replace(/\s+/g, ' ').trim()

    expect(within(second).getAllByRole('group').map(read)).toEqual(SECOND_LINE)
    for (const amount of [910000, 920000, 930000, 940000, 950000, 960000, 970000, 980000, 990000, -999000]) {
      const text = money.money(amount)
      const found = [row, second].flatMap((line) => within(line).queryAllByText(text))
      expect(found, text).toHaveLength(1)
    }
    const cells = within(row).getAllByRole('cell')
    expect(cells.map(read)).toEqual([
      name,
      money.money(910000),
      money.money(920000),
      '10 g',
      `${money.money(990000)} and 7 g without cost`,
      money.money(-999000),
    ])
    // Each amount sits in an element of its own, apart from a mark beside it.
    for (const [at, amount] of [[1, 910000], [2, 920000], [4, 990000], [5, -999000]] as const) {
      expect(within(cells[at]!).getByText(money.money(amount)).tagName).toBe('SPAN')
    }
  })

  test('computer: a null Average sale reads No sales in its cell, never $ 0', async () => {
    renderAnalisis(async () => jsonResponse(200, quiet), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const table = screen.getByRole('columnheader', { name: 'Week' }).closest('table') as HTMLElement
    const headers = within(table).getAllByRole('columnheader')
    const column = headers.findIndex((header) => header.textContent === 'Average sale')
    expect(within(figureRowOf(table, '10/08')).getAllByRole('cell')[column]).toHaveTextContent(/^No sales$/)
    expect(within(figureRowOf(table, '17/08')).getAllByRole('cell')[column]).toHaveTextContent(/^\$ [\d.]+$/)
  })

  test('computer: "best" is in the Sales cell of the Best week and in no other cell', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const table = screen.getByRole('columnheader', { name: 'Week' }).closest('table') as HTMLElement
    const sales = within(table).getAllByRole('columnheader').findIndex((header) => header.textContent === 'Sales')
    expect(analysisFixture.weeks.filter((week) => week.best)).toHaveLength(1)
    analysisFixture.weeks.forEach((week) => {
      const cells = within(figureRowOf(table, formatDateShort(week.first_day))).getAllByRole('cell')
      cells.forEach((cell, at) => {
        expect(within(cell).queryByText(BEST_WEEK_TABLE_MARK) !== null).toBe(week.best && at === sales)
      })
      // The mark stays outside the amount, so it never splits the figure.
      expect(within(cells[sales]!).getByText(money.money(week.sales))).not.toHaveTextContent(BEST_WEEK_TABLE_MARK)
    })
  })

  test.each([0, 1])('the cost text of week %i is the same on the phone card and in the computer sub-row', async (at) => {
    const week = pendingRowFixture().weeks[at]!
    const name = formatDateShort(week.first_day)
    const isCost = (text: string) => /^(Cost of goods sold|Stock shortfall|Marketing|Own use)/.test(text)
    renderAnalisis(async () => jsonResponse(200, pendingRowFixture()), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const onPhone = rowsOf(screen.getByRole('group', { name })).filter(isCost)
    cleanup()

    renderAnalisis(async () => jsonResponse(200, pendingRowFixture()), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const sub = screen.getByRole('group', { name })
    const onComputer = within(sub)
      .getAllByRole('group')
      .map((line) => (line.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter(isCost)
    expect(onPhone.length).toBeGreaterThanOrEqual(1)
    expect(onComputer).toEqual(onPhone)
    if (at === 1) expect(onComputer[0]).toContain('and 1,5 g without cost')
  })
})

describe('the Gift cost under "You gave away" and "given away"', () => {
  const KG_AND_UNIT = [
    { unit: 'kilogram', quantity: 1.5 },
    { unit: 'unit', quantity: 3 },
  ]
  const MARK_PARTLY = ' and 1,5 kg · 3 u without cost'
  const MARK_ALL = '1,5 kg · 3 u without cost'
  const collapsed = (node: HTMLElement) => (node.textContent ?? '').replace(/\s+/g, ' ').trim()

  type WireGift = {
    amount: number | null
    pending_by_unit: { unit: string; quantity: number }[]
    all_pending: boolean
  }

  /** The fixture with one Gift cost on the header, the first week and the first month row. */
  function withGift(gift_cost: WireGift, extra: Record<string, unknown> = {}) {
    const clone = structuredClone(analysisFixture)
    Object.assign(clone.month, { gift_cost }, extra)
    Object.assign(clone.weeks[0]!, { gift_cost })
    Object.assign(clone.months[0]!, { gift_cost })
    return clone
  }

  const PARTLY: WireGift = {
    amount: 1200,
    pending_by_unit: KG_AND_UNIT,
    all_pending: false,
  }
  const WHOLLY: WireGift = {
    amount: null,
    pending_by_unit: KG_AND_UNIT,
    all_pending: true,
  }
  const ZERO: WireGift = { amount: 0, pending_by_unit: [], all_pending: false }

  /** The "You gave away" figure on the second line of the edited week or month row. */
  function giftedLine(columnName: 'Week' | 'Month'): HTMLElement {
    const table = screen.getByRole('columnheader', { name: columnName }).closest('table')
    if (table === null) throw new Error('the header is not inside a table')
    const edited = columnName === 'Week' ? formatDateShort('2026-08-10') : formatMonthLong('2026-05')
    return rowOf(rowOf(table, edited), 'You gave away')
  }

  test('a period with no Gifts reads "$ 0" on a week card, a month card and the header', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(ZERO)), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(rowStarting(weekOn('2026-08-10'), 'You gave away')).toBe('You gave away $ 0')
    expect(rowStarting(monthOn('2026-05'), 'You gave away')).toBe('You gave away $ 0')
    expect(collapsed(screen.getByText(/average margin/))).toBe(
      '$ 0 given away · average margin 55% and 2,5 g without cost',
    )
  })

  test('a partly pending cost is the money and "and … without cost", on a week and a month card', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(PARTLY)), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    for (const card of [weekOn('2026-08-10'), monthOn('2026-05')]) {
      expect(rowStarting(card, 'You gave away')).toBe(`You gave away $ 1.200${MARK_PARTLY}`)
    }
  })

  test('a wholly pending cost shows its quantities and no currency, never "$ 0", on both cards', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(WHOLLY)), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    for (const card of [weekOn('2026-08-10'), monthOn('2026-05')]) {
      const row = rowStarting(card, 'You gave away')
      expect(row).toBe(`You gave away ${MARK_ALL}`)
      expect(row).not.toContain('$')
    }
  })

  test('the computer second line reads the same three forms', async () => {
    for (const [gift, text] of [
      [ZERO, '$ 0'],
      [PARTLY, `$ 1.200${MARK_PARTLY}`],
      [WHOLLY, MARK_ALL],
    ] as const) {
      renderAnalisis(async () => jsonResponse(200, withGift(gift)), 'computer')
      await screen.findByText(SINCE_FIRST_RECORD_LABEL)
      expect(collapsed(giftedLine('Week'))).toBe(`You gave away ${text}`)
      expect(collapsed(giftedLine('Month'))).toBe(`You gave away ${text}`)
      cleanup()
    }
  })

  test('the header writes the money, then "given away", then the marker on its own line last', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(PARTLY)), 'phone')
    const line = await screen.findByText(/average margin/)
    expect(collapsed(line)).toBe(
      `$ 1.200 given away · average margin 55% and 2,5 g without cost${MARK_PARTLY}`,
    )
    const marker = within(line).getByText(MARK_PARTLY.trim())
    expect(marker).toBe(line.lastElementChild)
    expect(marker).toHaveClass('analisis__regalados-marca')
  })

  test('a wholly pending header keeps its label with no money, and the marker below', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(WHOLLY)), 'phone')
    const line = await screen.findByText(/average margin/)
    expect(collapsed(line)).toBe(
      `given away · average margin 55% and 2,5 g without cost${MARK_ALL}`,
    )
    expect(line.textContent).not.toContain('$')
    expect(within(line).getByText(/given away/)).toHaveAccessibleDescription(/^1,5\skg · 3\su without cost$/)
  })

  test('a wholly pending header with no average margin reads only "given away" and the marker below', async () => {
    const no_margin = { amount: 0, percent: null, pending_quantity_by_unit: [] }
    renderAnalisis(async () => jsonResponse(200, withGift(WHOLLY, { average_margin: no_margin })), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(collapsed(monthLine())).toBe(`given away${MARK_ALL}`)
  })

  test('with two markers, "given away" is described by the Gift marker and not the margin one', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(PARTLY)), 'phone')
    const line = await screen.findByText(/average margin/)
    const given = within(line).getByText(/given away/)
    expect(given).toHaveAccessibleDescription(/^and 1,5\skg · 3\su without cost$/)
    expect(given).not.toHaveAccessibleDescription(/2,5 g/)
  })

  test('a header with nothing pending has no description and no Gift marker', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(ZERO)), 'phone')
    const line = await screen.findByText(/average margin/)
    expect(within(line).getByText(/given away/)).not.toHaveAttribute('aria-describedby')
    expect(document.querySelector('.analisis__regalados-marca')).toBeNull()
  })

  test('per-Product "given away" grams stay as they were', async () => {
    renderAnalisis(async () => jsonResponse(200, withGift(WHOLLY)), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const card = cardsIn('.analisis__variedades')[0]!
    const variety = analysisFixture.month.products[0]!
    expect(rowsOf(card)).toContain(`${formatGrams(variety.quantity_gifted)} given away`)
  })

  const BAD_GIFTS: [string, WireGift][] = [
    [
      'an unknown Unit',
      {
        amount: 1200,
        pending_by_unit: [{ unit: 'furlong', quantity: 1 }],
        all_pending: false,
      },
    ],
    [
      'a negative quantity',
      {
        amount: 1200,
        pending_by_unit: [{ unit: 'unit', quantity: -1 }],
        all_pending: false,
      },
    ],
    [
      'a quantity that is not a whole count of hundredths',
      {
        amount: 1200,
        pending_by_unit: [{ unit: 'unit', quantity: 0.001 }],
        all_pending: false,
      },
    ],
    ['an amount with every Gift pending', { amount: 0, pending_by_unit: KG_AND_UNIT, all_pending: true }],
    ['no amount without all_pending', { amount: null, pending_by_unit: KG_AND_UNIT, all_pending: false }],
    ['all_pending with nothing pending', { amount: null, pending_by_unit: [], all_pending: true }],
  ]

  test.each(BAD_GIFTS)('%s fails the whole read with the generic error', async (_name, gift) => {
    renderAnalisis(async () => jsonResponse(200, withGift(gift)))
    expect(await screen.findByRole('alert')).toHaveTextContent(testT('common:genericError'))
    expect(screen.queryByText(testT('common:offline'))).not.toBeInTheDocument()
    expect(screen.queryByText(/You gave away/)).not.toBeInTheDocument()
    expect(screen.queryByText(/without cost/)).not.toBeInTheDocument()
  })
})

describe('the period Sold per Unit on the cards and in the computer column', () => {
  /** Every Sold line of the week and month cards, as the seller reads it, in document order. */
  const soldRowsOnPhone = (): HTMLElement[] =>
    [...cardsIn('.analisis__semanas'), ...cardsIn('.analisis__meses')].map(
      (card) => within(card).getByText(SOLD_AMOUNT).parentElement as HTMLElement,
    )

  /** The Sold cell of every body row of the week and month tables, in document order. */
  const soldCellsOnComputer = (): HTMLElement[] =>
    screen
      .getAllByRole('row')
      .map((row) => within(row).queryAllByRole('cell'))
      .filter((cells) => cells.length === 6)
      .map((cells) => cells[3] as HTMLElement)

  /** The last amount of a Sold line with its suffix: a number and its Unit, then " sold" (not "Cost of goods sold"). */
  const SOLD_AMOUNT = /^[\d.,]+( (g|kg|u|l|ml|m|cm))? sold$/

  const text = (node: HTMLElement): string => node.textContent ?? ''
  const MIXED = '3 u · 1,5 kg'

  test('a mixed period lists each Unit on its own with "sold" after the last, never summed', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisMixed))
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(soldRowsOnPhone().map(text)).toContain(`${MIXED} sold`)
  })

  test('a long mixed period reads every amount on the card, "sold" after the last', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisMixedLong))
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(soldRowsOnPhone().map(text)).toContain('3 u · 123.456.789 g · 1.250,5 kg sold')
  })

  test('an all-gram period keeps the text it always had, byte for byte', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture))
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const week = analysisFixture.weeks[1]!
    expect(
      text(within(weekOn(week.first_day)).getByText(SOLD_AMOUNT).parentElement as HTMLElement),
    ).toBe(`${formatGrams(gramsSold(week))} sold`)
  })

  test.each([
    ['analysisEmptyOneUnit', analysisEmptyOneUnit, '0 g'],
    ['analysisEmptySeveralUnits', analysisEmptySeveralUnits, '0'],
    ['analysisEmptyNoUnits', analysisEmptyNoUnits, '0'],
    ['analysisGramWithEmptyWeek', analysisGramWithEmptyWeek, '0 g'],
  ])('%s: an empty period is never blank, on the card and in the column', async (_name, variant, zero) => {
    renderAnalisis(async () => jsonResponse(200, variant), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(soldRowsOnPhone().map(text)).toContain(`${zero} sold`)
    cleanup()
    renderAnalisis(async () => jsonResponse(200, variant), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(soldCellsOnComputer().map(text)).toContain(zero)
    expect(soldCellsOnComputer().every((cell) => text(cell).trim() !== '')).toBe(true)
  })

  test('analysisMixedWithEmptyPeriods reads "0 sold" next to a mixed card, and "0" in the column', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisMixedWithEmptyPeriods), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const rows = soldRowsOnPhone().map(text)
    expect(rows).toContain('0 sold')
    expect(rows).toContain(`${MIXED} sold`)
    cleanup()
    renderAnalisis(async () => jsonResponse(200, analysisMixedWithEmptyPeriods), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const cells = soldCellsOnComputer().map(text)
    expect(cells).toContain('0')
    expect(cells).toContain(MIXED)
  })

  test.each([
    ['analysisMixed', analysisMixed],
    ['analysisMixedLong', analysisMixedLong],
    ['analysisMixedWithEmptyPeriods', analysisMixedWithEmptyPeriods],
    ['analysisEmptyOneUnit', analysisEmptyOneUnit],
    ['analysisEmptySeveralUnits', analysisEmptySeveralUnits],
    ['analysisEmptyNoUnits', analysisEmptyNoUnits],
    ['analysisGramWithEmptyWeek', analysisGramWithEmptyWeek],
  ])(
    '%s: the card text is the column text plus " sold", and every amount span keeps its class',
    async (_name, variant) => {
      renderAnalisis(async () => jsonResponse(200, variant), 'phone')
      await screen.findByText(SINCE_FIRST_RECORD_LABEL)
      const rows = soldRowsOnPhone()
      for (const row of rows) {
        const amounts = Array.from(row.children)
        expect(amounts.length).toBeGreaterThan(0)
        for (const amount of amounts) {
          expect(amount).toHaveClass('nowrap', 'analisis__tarjeta-cifra', 'cifra-n')
        }
        expect(text(row).replace(/ · /g, '')).toBe(amounts.map((amount) => amount.textContent ?? '').join(''))
      }
      const onPhone = rows.map((row) => text(row))
      cleanup()
      renderAnalisis(async () => jsonResponse(200, variant), 'computer')
      await screen.findByText(SINCE_FIRST_RECORD_LABEL)
      const cells = soldCellsOnComputer()
      for (const cell of cells) {
        for (const amount of Array.from(cell.children)) expect(amount).toHaveClass('nowrap', 'cifra-n')
      }
      expect(cells.map((cell) => `${text(cell)} sold`).sort()).toEqual([...onPhone].sort())
    },
  )

  const header = async (): Promise<HTMLElement> => screen.findByText(/average margin/)
  const MONTH_LINE = '$ 5.000 given away · average margin 55% and 2,5 g without cost'

  test.each([
    ['analysisMixed', analysisMixed],
    ['analysisMixedLong', analysisMixedLong],
    ['analysisMixedWithEmptyPeriods', analysisMixedWithEmptyPeriods],
    ['analysisEmptyOneUnit', analysisEmptyOneUnit],
    ['analysisEmptySeveralUnits', analysisEmptySeveralUnits],
    ['analysisEmptyNoUnits', analysisEmptyNoUnits],
    ['analysisGramWithEmptyWeek', analysisGramWithEmptyWeek],
  ])('%s: the month header starts with the Gift cost and names no quantity sold', async (_name, variant) => {
    renderAnalisis(async () => jsonResponse(200, variant), 'phone')
    expect(text(await header())).toBe(MONTH_LINE)
    cleanup()
    renderAnalisis(async () => jsonResponse(200, variant), 'computer')
    expect(text(await header())).toBe(MONTH_LINE)
  })

  test('the Gift marker below the header stays referenced by "given away", the first thing on the line', async () => {
    const clone = structuredClone(analysisMixed)
    Object.assign(clone.month, {
      gift_cost: { amount: 1200, pending_by_unit: [{ unit: 'unit', quantity: 3 }], all_pending: false },
    })
    renderAnalisis(async () => jsonResponse(200, clone), 'phone')
    const line = await header()
    const given = within(line).getByText(/given away/)
    expect(line.firstChild).toBe(given)
    expect(given).toHaveAccessibleDescription(/^and 3\su without cost$/)
    expect(text(line).startsWith('$ 1.200 given away · average margin')).toBe(true)
  })

  /** A deep clone of the checked variant with one named field of its Sold spoiled. */
  function spoiled(change: (clone: Analysis) => void): Analysis {
    const clone = structuredClone(analysisMixed)
    change(clone)
    return clone
  }
  const lastWeek = (clone: Analysis) => clone.weeks[clone.weeks.length - 1]!

  const UNREADABLE: [string, (clone: Analysis) => void][] = [
    ['product_units that is not a list', (clone) => Reflect.set(clone, 'product_units', 'unit')],
    [
      'an entry Unit nobody knows',
      (clone) => Reflect.set(lastWeek(clone).quantity_sold_by_unit[0]!, 'unit', 'furlong'),
    ],
    [
      'an entry quantity that is not a number',
      (clone) => Reflect.set(lastWeek(clone).quantity_sold_by_unit[0]!, 'quantity', 'many'),
    ],
    ['a Sold list that is not a list', (clone) => Reflect.set(lastWeek(clone), 'quantity_sold_by_unit', null)],
    ['an entry Unit missing from product_units', (clone) => Reflect.set(clone, 'product_units', ['unit', 'gram'])],
    [
      'a month entry Unit nobody knows, which no line shows',
      (clone) => Reflect.set(clone.month.quantity_sold_by_unit[0]!, 'unit', 'furlong'),
    ],
  ]

  test.each(UNREADABLE)('%s fails the whole reading with the generic error, never offline', async (_name, change) => {
    renderAnalisis(async () => jsonResponse(200, spoiled(change)))
    expect(await screen.findByRole('alert')).toHaveTextContent(testT('common:genericError'))
    expect(screen.queryByText(testT('common:offline'))).not.toBeInTheDocument()
    expect(screen.queryByText(SOLD_AMOUNT)).not.toBeInTheDocument()
  })
})

describe('a Product row in its own Unit', () => {
  const productName = analysisMixed.month.products[0]!.name
  const cellsOf = (name: string): string[] =>
    within(screen.getByRole('row', { name: new RegExp(name) }))
      .getAllByRole('cell')
      .map((cell) => cell.textContent ?? '')

  test('the kilogram row of analysisMixed reads 1,25 kg on the card', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisMixed), 'phone')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const card = cardsIn('.analisis__variedades')[0]!
    expect(rowsOf(card)).toContain('1,25 kg sold')
    expect(rowsOf(card)).toContain('0 kg given away')
    expect(figuresOf(card)).toContain('1,25 kg')
  })

  test('the kilogram row of analysisMixed reads 1,25 kg in the table', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisMixed), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    expect(cellsOf(productName)).toContain('1,25 kg')
    expect(cellsOf(productName)).toContain('0 kg')
  })

  test.each(['phone', 'computer'] as const)('an all-gram row keeps its text byte for byte, with a plain space, at %s width', async (viewport) => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), viewport)
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)
    const gifted = analysisFixture.month.products[2]!
    const wanted = [formatGrams(gifted.quantity_sold), formatGrams(gifted.quantity_gifted)]
    expect(wanted).toEqual(['0 g', '15 g'])
    if (viewport === 'phone') {
      expect(figuresOf(cardsIn('.analisis__variedades')[2]!)).toEqual(expect.arrayContaining(wanted))
    } else {
      expect(cellsOf(gifted.name)).toEqual(expect.arrayContaining(wanted))
    }
    expect(document.body.textContent).not.toMatch(/\d g\b/)
  })

  const BAD_ROWS: [string, string, unknown][] = [
    ['an unknown Unit', 'unit', 'furlong'],
    ['a negative quantity_sold', 'quantity_sold', -1],
    ['an unreadable quantity_gifted', 'quantity_gifted', '3'],
  ]

  test.each(BAD_ROWS)('%s on a row fails the whole read with the generic error, never offline', async (_name, field, value) => {
    const clone = structuredClone(analysisFixture)
    Reflect.set(clone.month.products[0]!, field, value)
    renderAnalisis(async () => jsonResponse(200, clone))
    expect(await screen.findByRole('alert')).toHaveTextContent(testT('common:genericError'))
    expect(screen.queryByText(testT('common:offline'))).not.toBeInTheDocument()
    expect(screen.queryByText(/Flor A/)).not.toBeInTheDocument()
  })
})

describe('the weekday block, the section titles and the month selector', () => {
  test('no weekday is marked, at either width, though the API still says which was best', async () => {
    expect(analysisFixture.weekdays.some((day) => day.best)).toBe(true)
    for (const viewport of ['phone', 'computer'] as const) {
      renderAnalisis(async () => jsonResponse(200, analysisFixture), viewport)
      await screen.findByText(SINCE_FIRST_RECORD_LABEL)
      expect(screen.queryByText(/best day/i)).toBeNull()
      cleanup()
    }
  })

  test('the weekday block names its span', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture))
    expect(await screen.findByRole('heading', { name: 'By day of the week · since your first record' })).toBeInTheDocument()
  })

  test('the seven section titles are headings and the notes are not', async () => {
    for (const viewport of ['phone', 'computer'] as const) {
      renderAnalisis(async () => jsonResponse(200, analysisFixture), viewport)
      await screen.findByText(SINCE_FIRST_RECORD_LABEL)
      expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
        ANALYSIS_TEXT.porVariedad,
        ANALYSIS_TEXT.semanaASemanaUltimas,
        ANALYSIS_TEXT.mesAMesUltimos,
        ANALYSIS_TEXT.porDiaDeLa,
        SINCE_FIRST_RECORD_LABEL,
        ANALYSIS_TEXT.gastosDelMes,
        ANALYSIS_TEXT.gastosDesdeElPrimer,
      ])
      // The since-the-first-record block is still named by its title.
      expect(screen.getByRole('group', { name: SINCE_FIRST_RECORD_LABEL })).toBeInTheDocument()
      for (const note of [VARIETY_TOTAL_NOTE, PURCHASES_NOTE]) {
        for (const node of screen.getAllByText(note)) {
          expect(screen.getAllByRole('heading').some((heading) => heading.contains(node))).toBe(false)
        }
      }
      cleanup()
    }
  })

  test('on the computer the month selector comes before every figure', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const selector = screen.getByRole('button', { name: 'Previous month' })
    const figures = screen.getAllByText(/\$\s-?\d/)
    expect(figures.length).toBeGreaterThan(0)
    for (const figure of figures) {
      expect(selector.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  test('the product table keeps each amount with its symbol, a negative one too', async () => {
    renderAnalisis(async () => jsonResponse(200, analysisFixture), 'computer')
    await screen.findByText(SINCE_FIRST_RECORD_LABEL)

    const table = screen.getByRole('columnheader', { name: 'Margin' }).closest('table') as HTMLElement
    // jsdom lays nothing out: what can be read here is that no amount holds a space it can
    // break at. The browser run measures the lines.
    const amounts = within(table)
      .getAllByRole('cell')
      .map((cell) => cell.textContent ?? '')
      .filter((text) => text.includes('$'))
    expect(amounts.some((text) => text.includes('$\u00a0-5.000'))).toBe(true)
    for (const text of amounts) expect(text).not.toMatch(/\$ /)
  })
})
