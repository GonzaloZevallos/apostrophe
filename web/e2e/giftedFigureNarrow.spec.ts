/**
 * "You gave away" is the Gift cost in money (owner decision 2026-12-13); what is still pending
 * reads as the Units' own quantities in the "and … without cost" mark. This proves, in a real
 * browser, that the long case (a Gift cost with [{kilogram, 1.5}, {unit, 3}, {liter, 2}] pending)
 * fits a 320 px and a 246 px phone and the computer width: no sideways scroll, no ellipsis, the
 * money figure whole on one line and as big as its neighbour, and the mark breaking only between
 * quantities, never inside one.
 *
 * No screen lets a Unit be chosen yet, so only `GET /panel` and `GET /analysis` are faked, with
 * `page.route`, from deep clones of the shared fixtures with only `gift_cost` overridden. The
 * session is a real signed-up business.
 */

import type { Locator, Page, Route } from '@playwright/test'
import { ANALYSIS, HOME } from '../src/routes.js'
import analysisFixture from '../src/api/fixtures/analysis.json' with { type: 'json' }
import panelFixture from '../src/api/fixtures/panel.json' with { type: 'json' }
import { ANALYSIS_TEXT } from '../src/copy/analysis.js'
import { COMMON_TEXT, ERROR_GENERICO_MENSAJE } from '../src/copy/common.js'
import { INICIO_TEXT } from '../src/copy/inicio.js'
import { ENGLISH_STATIC } from '../src/i18n/englishStatic.ts'
import { resolveKey } from '../src/i18n/resolve.ts'
import { expect, test } from './fixtures.js'
import { signUpNewBusiness } from './helpers/signup.js'

/** Written literally: what the mixed case must read, with plain spaces (the app puts a U+00A0 inside each). */
const QUANTITIES = '1,5 kg · 3 u · 2 l'
const EACH_QUANTITY = ['1,5 kg', '3 u', '2 l'] as const

const PENDING = [
  { unit: 'kilogram', quantity: 1.5 },
  { unit: 'unit', quantity: 3 },
  { unit: 'liter', quantity: 2 },
]

const WEEK_FIRST_DAY = '2026-08-31'
/** The one months-table row that carries the mixed Gift cost; the table finds it by that mark, not by its title. */
const MONTH_FIRST_DAY = '2026-08-01'
/** The week card's title and the table's date cell read the day and the month of `first_day`, as "31/08". */
const [, WEEK_MONTH, WEEK_DAY] = WEEK_FIRST_DAY.split('-')
const WEEK_TITLE = `${WEEK_DAY}/${WEEK_MONTH}`

const PHONES = [
  { width: 320, height: 568 },
  { width: 246, height: 437 },
] as const
const COMPUTER = { width: 1280, height: 800 }

type Part = 'part' | 'all'

function analysisGift(part: Part, amount: number) {
  return part === 'part'
    ? { amount, all_pending: false, pending_by_unit: PENDING }
    : { amount: null, all_pending: true, pending_by_unit: PENDING }
}

function panelGift(part: Part, amount: number) {
  return part === 'part'
    ? { amount, any_pending: true, all_pending: false }
    : { amount: null, any_pending: true, all_pending: true }
}

function analysisBody(part: Part) {
  const base = structuredClone(analysisFixture)
  return {
    ...base,
    month: { ...base.month, gift_cost: analysisGift(part, 654) },
    weeks: base.weeks.map((week) =>
      week.first_day === WEEK_FIRST_DAY ? { ...week, gift_cost: analysisGift(part, 432) } : week,
    ),
    months: base.months.map((row) =>
      row.first_day === MONTH_FIRST_DAY ? { ...row, gift_cost: analysisGift(part, 543) } : row,
    ),
  }
}

function panelBody(part: Part) {
  const base = structuredClone(panelFixture)
  return {
    ...base,
    periods: {
      ...base.periods,
      week: { ...base.periods.week, gift_cost: panelGift(part, 246) },
      month: { ...base.periods.month, gift_cost: panelGift(part, 357) },
    },
  }
}

async function fakeReads(page: Page, part: Part): Promise<void> {
  await page.route('**/*', async (route: Route) => {
    const request = route.request()
    if (request.resourceType() !== 'fetch' || request.method() !== 'GET') return route.fallback()
    const path = new URL(request.url()).pathname
    const read = /\/(panel|analysis)$/.exec(path)?.[1]
    if (read === 'panel') return route.fulfill({ json: panelBody(part) })
    if (read === 'analysis') return route.fulfill({ json: analysisBody(part) })
    return route.fallback()
  })
}

const normal = (text: string | null): string => (text ?? '').replace(/\s+/g, ' ').trim()

/** Where a gifted figure is drawn: its container, the money figure (none when all is pending), its
 * neighbouring money figure and the mark (none on Home). */
interface Site {
  name: string
  container: Locator
  figure: Locator | null
  neighbour: Locator | null
  mark: Locator | null
}

async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth, `${where}: the document scrolls sideways`).toBeLessThanOrEqual(clientWidth)
}

/** No computed `text-overflow: ellipsis` on `leaf` or any ancestor up to `container`; names the offender. */
async function expectNoEllipsis(leaf: Locator, container: Locator, where: string): Promise<void> {
  const stop = await container.elementHandle()
  const offenders = await leaf.evaluate((element, limit) => {
    const found: string[] = []
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      if (getComputedStyle(node).textOverflow === 'ellipsis') found.push(node.tagName.toLowerCase())
      if (node === limit) break
    }
    return found
  }, stop)
  expect(offenders, `${where}: an ellipsis on these containers`).toEqual([])
}

/** The number of line boxes the first occurrence of `needle` takes inside `root`, measured with a Range on its text node. */
async function lineBoxes(root: Locator, needle: string): Promise<number> {
  return root.evaluate((element, text) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const at = (node.textContent ?? '').replace(/ /g, ' ').indexOf(text)
      if (at === -1) continue
      const range = document.createRange()
      range.setStart(node, at)
      range.setEnd(node, at + text.length)
      return range.getClientRects().length
    }
    return -1
  }, needle)
}

async function expectFigureLikeNeighbour(site: Site, nowrap: boolean): Promise<void> {
  if (site.figure === null || site.neighbour === null) return
  const read = (locator: Locator) =>
    locator.evaluate((element) => {
      const style = getComputedStyle(element)
      const range = document.createRange()
      range.selectNodeContents(element)
      return {
        size: style.fontSize,
        weight: style.fontWeight,
        numeric: style.fontVariantNumeric,
        whiteSpace: style.whiteSpace,
        lines: range.getClientRects().length,
      }
    })
  const figure = await read(site.figure)
  const neighbour = await read(site.neighbour)
  expect(figure.lines, `${site.name}: the money figure is on one line`).toBe(1)
  if (nowrap) expect(figure.whiteSpace, `${site.name}: the money figure keeps nowrap`).toBe('nowrap')
  expect(figure.size, `${site.name}: font-size`).toBe(neighbour.size)
  expect(figure.weight, `${site.name}: font-weight`).toBe(neighbour.weight)
  expect(figure.numeric, `${site.name}: tabular figures`).toBe(neighbour.numeric)
  expect(figure.numeric, `${site.name}: tabular figures`).toContain('tabular-nums')
}

async function expectMarkBreaksOnlyBetweenQuantities(site: Site): Promise<void> {
  const root = site.mark ?? site.container
  if (site.mark !== null) {
    const style = await site.mark.evaluate((element) => {
      const computed = getComputedStyle(element)
      return { whiteSpace: computed.whiteSpace, overflowWrap: computed.overflowWrap }
    })
    expect(style.whiteSpace, `${site.name}: mark white-space`).toBe('normal')
    expect(style.overflowWrap, `${site.name}: mark overflow-wrap`).toBe('normal')
  }
  for (const quantity of EACH_QUANTITY) {
    expect(await lineBoxes(root, quantity), `${site.name}: "${quantity}" is on one line`).toBe(1)
  }
}

/** Guards, then layout; the guards come first so a faked answer that never reached the screen fails as that. */
async function expectSite(page: Page, site: Site, part: Part, label: string, checkQuantities: boolean): Promise<void> {
  await site.container.scrollIntoViewIfNeeded()
  await expect(site.container, `${site.name}: the row is on show`).toBeVisible()
  await expect(site.container).toContainText(label)
  if (checkQuantities) {
    const mark = site.mark ?? site.container
    await expect(mark).toContainText(QUANTITIES)
    if (site.mark !== null) {
      const expected = part === 'part' ? ANALYSIS_TEXT.pendingSuffix(QUANTITIES) : ANALYSIS_TEXT.noCostAlone(QUANTITIES)
      expect(normal(await site.mark.textContent()), `${site.name}: the mark`).toBe(normal(expected))
    }
  }
  await expect(page.getByText(ERROR_GENERICO_MENSAJE)).toHaveCount(0)

  await expectNoSidewaysScroll(page, site.name)
  await expectNoEllipsis(site.mark ?? site.container, site.container, site.name)
  if (site.figure !== null) await expectNoEllipsis(site.figure, site.container, site.name)
  if (part === 'part') await expect(site.container).not.toContainText(/\$\s?0(?!\d)/)
  if (checkQuantities) await expectMarkBreaksOnlyBetweenQuantities(site)
}

function card(page: Page, title: string): Locator {
  return page.getByRole('group', { name: title, exact: true })
}

function cardSite(page: Page, name: string, title: string): Site {
  const cardLocator = card(page, title)
  const row = cardLocator.getByText(INICIO_TEXT.regalaste)
  return {
    name,
    container: row,
    figure: row.locator('span'),
    neighbour: cardLocator.getByText(ANALYSIS_TEXT.compras).locator('span'),
    mark: row.getByText(QUANTITIES),
  }
}

function headerSite(page: Page): Site {
  const line = page.locator('.pie').filter({ hasText: ANALYSIS_TEXT.regalados.trim() })
  return {
    name: 'month header',
    container: line,
    figure: line.locator('span[aria-describedby] > span'),
    // The Average margin figure, the other figure of the line.
    neighbour: line.getByText(/^-?[\d.,]+%$/),
    mark: line.getByText(QUANTITIES),
  }
}

/** The words that name the figure: the month header says "given away", every other row "You gave away". */
function labelOf(site: Site): string {
  return site.name === 'month header' ? ANALYSIS_TEXT.regalados.trim() : INICIO_TEXT.regalaste
}

async function analysisPhone(page: Page, part: Part): Promise<Site[]> {
  const header = headerSite(page)
  await expect(header.container).toHaveCount(1)
  const sites = [cardSite(page, 'week card row', WEEK_TITLE), header]
  // All pending has no money figure and so no neighbour to compare with: the mark stands alone.
  return part === 'all' ? sites.map((site) => ({ ...site, figure: null, neighbour: null })) : sites
}

/** The "You gave away" figure on the second line of a week or month row: the group named by the row's
 * Period cell holds one labelled group per figure. */
function secondLine(page: Page, tableHeader: string, rowHas: Locator): Site {
  const table = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: tableHeader, exact: true }) })
  const line = table.getByRole('row').filter({ has: rowHas }).getByRole('group', { name: INICIO_TEXT.regalaste, exact: true })
  return { name: `${tableHeader} table`, container: line, figure: null, neighbour: null, mark: null }
}

async function openAnalysis(page: Page, part: Part, size: { width: number; height: number }): Promise<void> {
  await signUpNewBusiness(page)
  await fakeReads(page, part)
  await page.setViewportSize(size)
  await page.goto(ANALYSIS)
  await expect(page.getByText(ERROR_GENERICO_MENSAJE)).toHaveCount(0)
}

async function homeSite(page: Page, tab: string, name: string): Promise<Site> {
  await page.getByRole('button', { name: tab, exact: true }).click()
  const group = page.getByRole('group', { name: INICIO_TEXT.regalaste, exact: true })
  return {
    name,
    container: group,
    figure: group.locator('span').nth(1),
    neighbour: page.getByRole('group', { name: COMMON_TEXT.expenses, exact: true }).locator('span').nth(1),
    mark: null,
  }
}

for (const size of PHONES) {
  test.describe(`${size.width} px phone`, () => {
    test('Analysis shows the mixed without-cost mark whole on the week row and the month header', async ({
      page,
    }) => {
      await openAnalysis(page, 'part', size)
      for (const site of await analysisPhone(page, 'part')) {
        await expectSite(page, site, 'part', labelOf(site), true)
        await expectFigureLikeNeighbour(site, true)
      }
    })

    test('Home Week and Month show the Gift cost as one money figure with the pending note', async ({ page }) => {
      await signUpNewBusiness(page)
      await fakeReads(page, 'part')
      await page.setViewportSize(size)
      await page.goto(HOME)
      for (const [tab, name] of [
        [COMMON_TEXT.week, 'Home Week'],
        [COMMON_TEXT.month, 'Home Month'],
      ] as const) {
        const site = await homeSite(page, tab, name)
        await expectSite(page, site, 'part', INICIO_TEXT.regalaste, false)
        await expect(site.container).toContainText(resolveKey(ENGLISH_STATIC, 'inicio:pendingCostNote'))
        await expectFigureLikeNeighbour(site, false)
      }
    })
  })
}

test.describe('all pending at 246 px', () => {
  const size = PHONES[1]

  test('Analysis reads the quantities alone with "without cost", never "$ 0"', async ({ page }) => {
    await openAnalysis(page, 'all', size)
    for (const site of await analysisPhone(page, 'all')) {
      await expectSite(page, site, 'all', labelOf(site), true)
      await expect(site.container).not.toContainText(/\$/)
    }
  })

  test('Home reads "without cost", never "$ 0"', async ({ page }) => {
    await signUpNewBusiness(page)
    await fakeReads(page, 'all')
    await page.setViewportSize(size)
    await page.goto(HOME)
    for (const [tab, name] of [
      [COMMON_TEXT.week, 'Home Week'],
      [COMMON_TEXT.month, 'Home Month'],
    ] as const) {
      const site = await homeSite(page, tab, name)
      await expectSite(page, site, 'all', INICIO_TEXT.regalaste, false)
      await expect(site.container).toContainText(resolveKey(ENGLISH_STATIC, 'inicio:giftsWithoutCost'))
      await expect(site.container).not.toContainText(/\$\s?0(?!\d)/)
    }
  })
})

test.describe('computer width', () => {
  test('the weeks and months tables keep the document from scrolling sideways with the mixed mark', async ({ page }) => {
    await openAnalysis(page, 'part', COMPUTER)
    const sites = [
      // The week's second line is the group named by its Period cell.
      secondLine(page, COMMON_TEXT.week, page.getByRole('group', { name: WEEK_TITLE, exact: true })),
      // The months table's row is the one whose second line carries the mark.
      secondLine(page, COMMON_TEXT.month, page.getByRole('cell').filter({ hasText: QUANTITIES })),
    ]
    for (const site of sites) await expectSite(page, site, 'part', QUANTITIES, true)
  })
})
