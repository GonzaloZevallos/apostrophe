/**
 * The Mobile check's `figure-split` rule judges Unit amounts (GH-1703): this proves, in a real phone
 * browser, that the collector reports the two broken shapes and stays quiet on the real markup.
 *
 * The page is the real Analysis screen at 246 px with `GET /analysis` faked (a deep clone of the shared
 * fixture holding the long reading `3 u · 123.456.789 g · 1.250,5 kg`), so the real `SoldQuantity` card is
 * on it. Its Sold line is narrowed until it wraps between amounts: the amounts are `nowrap` spans, the
 * separator is text between them, and the collector must report nothing on it. Three broken fixtures are
 * then mounted beside it: an amount span without `nowrap` that wraps, a `nowrap` amount whose suffix
 * fell onto a line of its own, and the same orphan inside one more `div` (reported once, on the inner
 * element). `collectGeometry` runs through `page.evaluate` with `geometryArgs`, the arguments the walk sends.
 * Every text comes from the static English bundles; a fixture that stops wrapping fails on its own
 * assertion, never as "no violation".
 */

import type { Locator, Page, Route } from '@playwright/test'
import { ANALYSIS } from '../src/routes.js'
import analysisFixture from '../src/api/fixtures/analysis.json' with { type: 'json' }
import { AMOUNT_SOURCES } from '../src/mobile-standard/amounts.ts'
import { ENGLISH_STATIC } from '../src/i18n/englishStatic.ts'
import { resolveKey } from '../src/i18n/resolve.ts'
import { expect, test } from './fixtures.js'
import { MOBILE_STATE_FILE } from './env.js'
import { newCell, THEMES, type Theme } from './mobile/cells.js'
import { geometryArgs } from './mobile/collect.js'
import { collectGeometry } from './mobile/collectGeometry.js'
import { settle } from './mobile/walk.js'

const SIZE = '246x437' as const
const FIXTURES = ['split-amount', 'orphan-sold', 'orphan-sold-wrapped'] as const

const SUFFIX = resolveKey(ENGLISH_STATIC, 'common:gramsSold', { grams: '' })
const abbr = (unit: 'unit' | 'gram' | 'kilogram'): string => resolveKey(ENGLISH_STATIC, `products:unit.${unit}.abbr`)
/** The reading's amounts as `SoldQuantity` writes them: a plain space between figure and abbreviation. */
const AMOUNTS = [`3 ${abbr('unit')}`, `123.456.789 ${abbr('gram')}`, `1.250,5 ${abbr('kilogram')}`] as const
const LAST_AMOUNT = `${AMOUNTS[2]}${SUFFIX}`

const LONG = [
  { unit: 'unit', quantity: 3 },
  { unit: 'gram', quantity: 123456789 },
  { unit: 'kilogram', quantity: 1250.5 },
]

/** The shared Analysis fixture with every period holding the long reading. */
function longReading() {
  const base = structuredClone(analysisFixture)
  const set = <Period extends { quantity_sold_by_unit: unknown }>(period: Period): Period => ({
    ...period,
    quantity_sold_by_unit: LONG,
  })
  return {
    ...base,
    month: set(base.month),
    weeks: base.weeks.map(set),
    months: base.months.map(set),
    product_units: ['unit', 'gram', 'kilogram'],
  }
}

async function fakeAnalysis(page: Page, body: unknown): Promise<void> {
  await page.route('**/*', async (route: Route) => {
    const request = route.request()
    if (request.resourceType() !== 'fetch' || request.method() !== 'GET') return route.fallback()
    if (/\/analysis$/.test(new URL(request.url()).pathname)) return route.fulfill({ json: body })
    return route.fallback()
  })
}

/** Tags the real card's Sold line and its amount spans, and narrows the line so it wraps between amounts. */
async function tagAndNarrow(line: Locator): Promise<string[]> {
  return line.evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error('the Sold line is not an element')
    element.setAttribute('data-testid', 'sold-line')
    const spans = Array.from(element.querySelectorAll(':scope > span'))
    spans.forEach((span, index) => span.setAttribute('data-testid', `sold-amount-${index + 1}`))
    const widest = Math.max(...spans.map((span) => span.getBoundingClientRect().width))
    element.style.width = `${Math.ceil(widest) + 1}px`
    return spans.map((span) => (span.textContent ?? '').replace(/\s+/g, ' ').trim())
  })
}

/** Mounts the three broken fixtures and answers each one's line count, and the real card's, by one range method. */
async function mountFixtures(page: Page, amount: string, suffix: string): Promise<Record<string, number>> {
  return page.evaluate(
    ({ amount, suffix }) => {
      const lines = (element: Element): number => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const tops = Array.from(range.getClientRects())
          .filter((rect) => rect.width > 0)
          .map((rect) => Math.round(rect.top))
          .sort((a, b) => a - b)
        let count = 0
        let last = -Infinity
        for (const top of tops) {
          if (top - last > 3) count += 1
          last = top
        }
        return count
      }
      const box = document.createElement('div')
      box.setAttribute('data-testid', 'fixtures')
      box.style.padding = '8px'
      const text = (value: string): Text => document.createTextNode(value)

      // 1. An amount span without `nowrap`, narrowed to half its width.
      const split = document.createElement('span')
      split.setAttribute('data-testid', 'split-amount')
      split.style.display = 'inline-block'
      split.append(text(`${amount}${suffix}`))
      box.append(split)

      // 2. A `nowrap` amount, its suffix a sibling text node, in a div one pixel wider than the amount.
      const orphan = (id: string): HTMLElement => {
        const line = document.createElement('div')
        line.setAttribute('data-testid', id)
        const span = document.createElement('span')
        span.className = 'nowrap'
        span.append(text(amount))
        line.append(span, text(suffix))
        return line
      }
      const plain = orphan('orphan-sold')
      // 3. The same line inside one more div with the same text.
      const wrapped = document.createElement('div')
      wrapped.setAttribute('data-testid', 'orphan-sold-wrapped-outer')
      const inner = orphan('orphan-sold-wrapped')
      wrapped.append(inner)
      box.append(plain, wrapped)
      document.body.append(box)

      split.style.width = `${split.getBoundingClientRect().width / 2}px`
      for (const line of [plain, inner]) {
        const span = line.querySelector('span')
        if (span === null) throw new Error('no amount span')
        line.style.width = `${span.getBoundingClientRect().width + 1}px`
      }
      const card = document.querySelector('[data-testid="sold-line"]')
      if (card === null) throw new Error('the real Sold line is not tagged')
      return {
        'split-amount': lines(split),
        'orphan-sold': lines(plain),
        'orphan-sold-wrapped': lines(inner),
        'sold-line': lines(card),
      }
    },
    { amount, suffix },
  )
}

for (const theme of THEMES) {
  test(`figure-split reports the broken sold figures and not the real Sold line at ${SIZE}, ${theme}`, async ({ browser }) => {
    const context = await newCell(browser, SIZE, theme as Theme, MOBILE_STATE_FILE)
    const page = await context.newPage()
    await fakeAnalysis(page, longReading())
    await page.goto(ANALYSIS)
    await settle(page)

    // The real card: the last amount of a card's Sold line, whose parent is the line.
    const last = page.getByRole('group').getByText(LAST_AMOUNT, { exact: true }).first()
    await expect(last).toBeVisible()
    await last.scrollIntoViewIfNeeded()
    const texts = await tagAndNarrow(last.locator('..'))
    expect(texts, 'the real card holds three amounts').toHaveLength(3)
    const amount = new RegExp(AMOUNT_SOURCES[0] ?? '')
    for (const text of texts) expect(amount.test(text), `"${text}" is an amount`).toBe(true)

    const lines = await mountFixtures(page, AMOUNTS[2], SUFFIX)
    for (const [name, count] of Object.entries(lines)) {
      expect(count, `${name} wraps, or the fixture proves nothing`).toBeGreaterThan(1)
    }

    const found = await page.evaluate(collectGeometry, geometryArgs({ screen: 'analysis', size: SIZE, theme }))
    const targets = found
      .filter((violation) => violation.rule === 'figure-split')
      .map((violation) => violation.target)
      .filter((target) => target.startsWith('sold-') || FIXTURES.some((id) => target.startsWith(id)))
    // Each fixture once, the wrapped one on its inner element, and nothing on the real card.
    expect(targets.sort()).toEqual([...FIXTURES].sort())
    await context.close()
  })
}
