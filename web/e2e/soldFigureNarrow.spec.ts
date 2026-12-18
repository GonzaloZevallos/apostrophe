/**
 * The period Sold per Unit (GH-1657): each week and month card reads "<amounts> sold" and the computer's
 * Sold column the same amounts without "sold", through `SoldQuantity`. This proves, in a real browser, that
 * the long reading (`3 u · 123.456.789 g · 1.250,5 kg`, `analysisMixedLong`) and the mixed reading next to an
 * empty period (`analysisMixedWithEmptyPeriods`) fit a 320 px and a 246 px phone: no sideways scroll, no
 * ellipsis, every amount whole on one line, so a list breaks only between amounts. The computer column is
 * checked at the computer width, the only width that draws the table; the phone draws cards.
 *
 * Only `GET /analysis` is faked, with `page.route`, from deep clones of the shared Unit variants. The session
 * is a real signed-up business.
 */

import type { Locator, Page, Route } from '@playwright/test'
import { ANALYSIS } from '../src/routes.js'
import analysisFixture from '../src/api/fixtures/analysis.json' with { type: 'json' }
import { ANALYSIS_TEXT } from '../src/copy/analysis.js'
import { ERROR_GENERICO_MENSAJE } from '../src/copy/common.js'
import { expect, test } from './fixtures.js'
import { signUpNewBusiness } from './helpers/signup.js'

const PHONES = [
  { width: 320, height: 568 },
  { width: 246, height: 437 },
] as const
const COMPUTER = { width: 1280, height: 800 }

/** The Sold column's place in a week or month row: Period, Sales, Average sale, Sold. */
const SOLD_COLUMN = 3
/** Cells of a week or month row; the cost sub-row under it has one. */
const ROW_CELLS = 9

type Sold = { unit: string; quantity: number }[]

/** The `analysisMixedLong` and `analysisMixed` readings of `api/fixtures/unitVariants.ts`, written out: the e2e
 * project cannot import that module (its relative imports carry no extension, TS2835 under `node16`). */
const LONG: Sold = [
  { unit: 'unit', quantity: 3 },
  { unit: 'gram', quantity: 123456789 },
  { unit: 'kilogram', quantity: 1250.5 },
]
const MIXED: Sold = [
  { unit: 'unit', quantity: 3 },
  { unit: 'kilogram', quantity: 1.5 },
]
const PRODUCT_UNITS = ['unit', 'gram', 'kilogram']

/** The fixture's last week and month row hold `last`; the ones before them hold `before` (the gram list stays when null). */
function reading(last: Sold, before: Sold | null) {
  const base = structuredClone(analysisFixture)
  const set = <Period extends { quantity_sold: number }>(period: Period, list: Sold): Period => ({
    ...period,
    quantity_sold: list.reduce((sum, entry) => sum + entry.quantity, 0),
    quantity_sold_by_unit: list,
  })
  const at = <Period extends { quantity_sold: number }>(periods: Period[]): Period[] =>
    periods.map((period, index) =>
      index === periods.length - 1
        ? set(period, last)
        : before !== null && index === periods.length - 2
          ? set(period, before)
          : period,
    )
  return { ...base, month: set(base.month, last), weeks: at(base.weeks), months: at(base.months), product_units: PRODUCT_UNITS }
}

interface Reading {
  name: string
  body: unknown
  /** What each Sold line must read: the texts the page must hold, with and without "sold". */
  texts: readonly string[]
  /** What the month header's Sold reads, "sold" included: the same amounts as the card of the same period. */
  header: string
}

const READINGS: readonly Reading[] = [
  { name: 'analysisMixedLong', body: reading(LONG, null), texts: ['3 u · 123.456.789 g · 1.250,5 kg'], header: '3 u · 123.456.789 g · 1.250,5 kg sold' },
  { name: 'analysisMixedWithEmptyPeriods', body: reading([], MIXED), texts: ['0', '3 u · 1,5 kg'], header: '0 sold' },
]

async function fakeAnalysis(page: Page, body: unknown): Promise<void> {
  await page.route('**/*', async (route: Route) => {
    const request = route.request()
    if (request.resourceType() !== 'fetch' || request.method() !== 'GET') return route.fallback()
    if (/\/analysis$/.test(new URL(request.url()).pathname)) return route.fulfill({ json: body })
    return route.fallback()
  })
}

async function openAnalysis(page: Page, body: unknown, size: { width: number; height: number }): Promise<void> {
  await signUpNewBusiness(page)
  await fakeAnalysis(page, body)
  await page.setViewportSize(size)
  await page.goto(ANALYSIS)
  await expect(page.getByText(ERROR_GENERICO_MENSAJE)).toHaveCount(0)
  // The reading draws at once: wait for it, so no row is read before the tables and cards exist.
  await expect(page.getByText(ANALYSIS_TEXT.vendisteEnElMes)).toBeVisible()
}

async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth, `${where}: the document scrolls sideways`).toBeLessThanOrEqual(clientWidth)
}

/** What each amount span of `row` shows: its text, its line boxes, its `white-space` and any ellipsis up the tree. */
async function readAmounts(row: Locator) {
  return row.evaluate((element) => {
    const spans = Array.from(element.querySelectorAll(':scope > span'))
    return spans.map((span) => {
      // The amount and the suffix are two text nodes, so a one-line span has two rects: count the lines, not the rects.
      const linesOf = (rects: DOMRect[]): number => {
        let lines = 0
        let bottom = Number.NEGATIVE_INFINITY
        for (const rect of [...rects].sort((left, right) => left.top - right.top)) {
          if (rect.top >= bottom - 1) lines += 1
          bottom = Math.max(bottom, rect.bottom)
        }
        return lines
      }
      const range = document.createRange()
      range.selectNodeContents(span)
      const ellipsis: string[] = []
      for (let node: Element | null = span; node !== null; node = node.parentElement) {
        if (getComputedStyle(node).textOverflow === 'ellipsis') ellipsis.push(node.tagName.toLowerCase())
        if (node === element) break
      }
      return {
        text: (span.textContent ?? '').replace(/\s+/g, ' ').trim(),
        lines: linesOf(Array.from(range.getClientRects())),
        whiteSpace: getComputedStyle(span).whiteSpace,
        ellipsis,
      }
    })
  })
}

/** The amounts of a Sold line are whole: one line each, `nowrap`, no ellipsis, in the order the reading lists them. */
async function expectAmountsWhole(
  row: Locator,
  amounts: readonly string[],
  suffix: string,
  where: string,
): Promise<void> {
  // A line that holds other spans after its amounts (the month header) is read only as far as its amounts go.
  const read = (await readAmounts(row)).slice(0, amounts.length)
  expect(
    read.map((amount) => amount.text),
    `${where}: the amounts`,
  ).toEqual(amounts.map((amount, index) => (index === amounts.length - 1 ? `${amount}${suffix}` : amount)))
  for (const amount of read) {
    expect(amount.lines, `${where}: "${amount.text}" is on one line`).toBe(1)
    expect(amount.whiteSpace, `${where}: "${amount.text}" keeps nowrap`).toBe('nowrap')
    expect(amount.ellipsis, `${where}: an ellipsis on these containers`).toEqual([])
  }
}

/** The last amount of every card's Sold line ("... sold"); its parent is the line. */
const SOLD_LAST_AMOUNT = /^[\d.,]+( (g|kg|u|l|ml|m|cm))? sold$/

/** A Sold line holds only amount spans. The regex also matches the product cards' "20 g sold" row, a `div` of
 * the card (its parent is the card, whose children are `div`s): those are not period Sold lines. */
const isSoldLine = (row: Locator): Promise<boolean> =>
  row.evaluate(
    (element) => element.children.length > 0 && Array.from(element.children).every((child) => child.tagName === 'SPAN'),
  )

/** The amounts a Sold line holds, read off its text, in order. */
const amountsOf = (text: string): string[] => text.split(' · ')

/** The fixture reading with its first Product row in kilograms, as `analysisMixed` has it: 1,25 kg sold. */
function withKilogramRow() {
  const base = reading(MIXED, null)
  const [first, ...others] = base.month.products
  if (first === undefined) throw new Error('fixture has no Product row')
  return { ...base, month: { ...base.month, products: [{ ...first, unit: 'kilogram', quantity_sold: 1.25 }, ...others] } }
}

for (const size of PHONES) {
  test.describe(`${size.width} px phone`, () => {
    test('the kilogram Product card reads "1,25 kg sold" whole on one line', async ({ page }) => {
      await openAnalysis(page, withKilogramRow(), size)
      const card = page.getByRole('group', { name: analysisFixture.month.products[0]?.name ?? '' })
      // A Product card row is a div: the figure span, then " sold" as text beside it (not inside the span).
      const row = card.getByText('1,25 kg sold')
      await row.scrollIntoViewIfNeeded()
      await expect(row).toHaveText('1,25 kg sold')
      await expectAmountsWhole(row, ['1,25 kg'], '', `${size.width} px kilogram Product card`)
      await expectNoSidewaysScroll(page, `${size.width} px kilogram Product card`)
    })

    for (const reading of READINGS) {
      test(`${reading.name}: every card Sold row fits, each amount whole`, async ({ page }) => {
        await openAnalysis(page, reading.body, size)
        // The cards are named groups; the month header's own Sold line is read below, apart from them.
        const rows = page.getByRole('group').getByText(SOLD_LAST_AMOUNT).locator('..')
        const count = await rows.count()
        const seen: string[] = []
        for (let index = 0; index < count; index += 1) {
          const row = rows.nth(index)
          if (!(await isSoldLine(row))) continue
          await row.scrollIntoViewIfNeeded()
          const text = ((await row.textContent()) ?? '').replace(/\s+/g, ' ').trim()
          seen.push(text)
          await expectAmountsWhole(row, amountsOf(text.replace(/ sold$/, '')), ' sold', `${reading.name} card ${index}`)
          await expectNoSidewaysScroll(page, `${reading.name} card ${index}`)
        }
        expect(seen.length, 'the week and month cards show Sold rows').toBeGreaterThan(0)
        for (const text of reading.texts) expect(seen, `${reading.name}: a card reads it`).toContain(`${text} sold`)

        // The month header is a Sold line of its own, followed by the Gift cost, so it is read as far as its amounts.
        const header = page.locator('.pie').filter({ hasText: ANALYSIS_TEXT.regalados.trim() })
        await expect(header).toHaveCount(1)
        await expect(header).toContainText(reading.header)
        await expectAmountsWhole(header, amountsOf(reading.header.replace(/ sold$/, '')), ' sold', `${reading.name} header`)
        await expectNoSidewaysScroll(page, `${reading.name} header`)
      })
    }
  })
}

test.describe('computer width', () => {
  for (const reading of READINGS) {
    test(`${reading.name}: the Sold column reads the card text without "sold", never blank`, async ({ page }) => {
      await openAnalysis(page, reading.body, COMPUTER)
      const seen: string[] = []
      for (const row of await page.getByRole('table').getByRole('row').all()) {
        const cells = row.getByRole('cell')
        if ((await cells.count()) !== ROW_CELLS) continue
        const cell = cells.nth(SOLD_COLUMN)
        const text = ((await cell.textContent()) ?? '').replace(/\s+/g, ' ').trim()
        expect(text, `${reading.name}: the Sold cell is never blank`).not.toBe('')
        seen.push(text)
        await expectAmountsWhole(cell, amountsOf(text), '', `${reading.name} column`)
      }
      for (const text of reading.texts) expect(seen, `${reading.name}: a cell reads it`).toContain(text)
      await expectNoSidewaysScroll(page, `${reading.name} computer`)
    })
  }
})
