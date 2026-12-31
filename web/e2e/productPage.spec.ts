/**
 * The Product page in a real phone browser (GH-850): at the three phone sizes and in both themes,
 * the state block and the actions show whole without scrolling, active and archived. Reached the
 * way the seller does: tapping the Product's name in Products, and "Blue Dream" through Archived.
 * The block sits at or below the phone header's bottom (the back arrow lives there) and the
 * actions end at or above the bottom navigation's top.
 *
 * The Product description (GH-2312), stubbed at its 500-character limit: on a 320px phone and on a
 * computer, in both themes, it is the last row of "In the catalog", whole, as wide as the list and
 * with its line breaks, and the page never scrolls sideways.
 */

import type { Browser, BrowserContext, Page } from '@playwright/test'
import { expect, gateTest as test, withToastRecorder } from './fixtures.js'
import { mobileBaseUrl, MOBILE_STATE_FILE } from './env.js'
import { newCell, PINNED_INSTANT, THEMES, type Theme } from './mobile/cells.js'
import { guardWrites, stubReads } from './mobile/network.js'
import { settle } from './mobile/walk.js'
import { ARCHIVED_VARIETIES, VARIETIES } from '../src/routes.ts'
import { LONG_DESCRIPTION } from '../src/mobile-standard/statesRecords.ts'

const SIZES = ['320x568', '375x812', '430x932'] as const

interface Margins {
  scrollY: number
  blockTop: number
  headerBottom: number
  actionsBottom: number
  navTop: number
}

/** The geometry the fit is judged on, read once the page settled. `actions` names the last action. */
async function measure(page: Page, back: string, lastAction: string): Promise<Margins> {
  const title = page.getByRole('heading', { level: 1 })
  const block = page.getByRole('main').getByRole('list').first()
  const arrow = page.getByRole('button', { name: back })
  const action = page.getByRole('main').getByRole('link', { name: lastAction }).or(page.getByRole('main').getByRole('button', { name: lastAction }))
  const nav = page.getByRole('navigation', { name: 'Navigation' })
  await expect(title).toBeVisible()
  await expect(block).toBeVisible()
  await expect(block).not.toHaveAttribute('aria-busy', 'true')
  const [blockBox, arrowBox, actionBox, navBox] = await Promise.all([
    block.boundingBox(),
    arrow.boundingBox(),
    action.first().boundingBox(),
    nav.boundingBox(),
  ])
  if (blockBox === null || arrowBox === null || actionBox === null || navBox === null) throw new Error('a measured element has no box')
  return {
    scrollY: await page.evaluate(() => window.scrollY),
    blockTop: blockBox.y,
    headerBottom: arrowBox.y + arrowBox.height,
    actionsBottom: actionBox.y + actionBox.height,
    navTop: navBox.y,
  }
}

function expectFits(margins: Margins, where: string): void {
  expect(margins.scrollY, `${where}: not scrolled`).toBe(0)
  expect(margins.blockTop, `${where}: block below the header`).toBeGreaterThanOrEqual(margins.headerBottom)
  expect(margins.actionsBottom, `${where}: actions above the bottom navigation`).toBeLessThanOrEqual(margins.navTop)
}

for (const theme of THEMES) {
  for (const size of SIZES) {
    test(`an active Product shows its block and actions without scrolling at ${size}, ${theme}`, async ({ browser }, info) => {
      const context = await newCell(browser, size, theme as Theme, MOBILE_STATE_FILE)
      await guardWrites(context)
      const page = await context.newPage()
      await page.goto(VARIETIES)
      await settle(page)
      await page.getByRole('main').getByRole('link', { name: /Golden Cookies/ }).first().click()
      await settle(page)
      const margins = await measure(page, '‹ Products', 'Take from stock')
      info.annotations.push({ type: 'margins', description: JSON.stringify(margins) })
      expectFits(margins, `active ${size} ${theme}`)
      await context.close()
    })

    test(`an archived Product shows its block and Restore without scrolling at ${size}, ${theme}`, async ({ browser }, info) => {
      const context = await newCell(browser, size, theme as Theme, MOBILE_STATE_FILE)
      await guardWrites(context)
      const page = await context.newPage()
      await page.goto(ARCHIVED_VARIETIES)
      await settle(page)
      await page.getByRole('main').getByRole('link', { name: /Blue Dream/ }).first().click()
      await settle(page)
      const margins = await measure(page, '‹ Archived', 'Restore')
      info.annotations.push({ type: 'margins', description: JSON.stringify(margins) })
      expectFits(margins, `archived ${size} ${theme}`)
      await context.close()
    })
  }
}

/** A computer-wide context: `newCell` is a phone only. */
async function newComputer(browser: Browser, theme: Theme): Promise<BrowserContext> {
  const context = await withToastRecorder(browser.newContext({
    baseURL: mobileBaseUrl(),
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
    storageState: MOBILE_STATE_FILE,
    colorScheme: 'light',
  }))
  await context.clock.setFixedTime(PINNED_INSTANT)
  if (theme === 'oscuro') {
    await context.addInitScript(() => {
      localStorage.setItem('tema', 'oscuro')
    })
  }
  return context
}

const ATTRIBUTES = { shown: true, emoji: '🍪', indica_share: 70, aroma: 'Vanilla', description: LONG_DESCRIPTION }

const DESCRIBED = [
  {
    kind: 'live',
    list: VARIETIES,
    name: 'Golden Cookies',
    path: /^\/catalog$/,
    answer: (id: number) => ({ text: null, header: '', footer: '', products: [{ ...ATTRIBUTES, product_id: id, name: 'Golden Cookies', state: 'in' }] }),
  },
  {
    kind: 'archived',
    list: ARCHIVED_VARIETIES,
    name: 'Blue Dream',
    path: /^\/catalog\/archived$/,
    answer: (id: number) => [{ ...ATTRIBUTES, product_id: id, name: 'Blue Dream' }],
  },
]

for (const theme of THEMES) {
  for (const width of [320, 1280] as const) {
    for (const product of DESCRIBED) {
      test(`the ${product.kind} Product page shows the whole description at ${width}px, ${theme}`, async ({ browser }) => {
        const context = width === 320 ? await newCell(browser, '320x568', theme as Theme, MOBILE_STATE_FILE) : await newComputer(browser, theme as Theme)
        await guardWrites(context)
        const page = await context.newPage()
        await page.goto(product.list)
        await settle(page)
        await page.getByRole('main').getByRole('link', { name: new RegExp(product.name) }).first().click()
        await settle(page)
        const id = Number(new URL(page.url()).pathname.split('/').pop())
        await stubReads(context, [{ path: product.path, status: 200, body: product.answer(id) }])
        await page.reload()
        await settle(page)
        const text = page.getByRole('definition').filter({ hasText: 'Sweet and earthy' })
        await expect(text).toBeVisible()
        const drawn = await text.evaluate((definition) => {
          const row = definition.parentElement
          const list = row?.parentElement
          if (!row || !list) throw new Error('the description is not in a row of a list')
          return {
            text: definition.textContent,
            whiteSpace: getComputedStyle(definition).whiteSpace,
            isLast: list.lastElementChild === row,
            rowWidth: row.getBoundingClientRect().width,
            listWidth: list.getBoundingClientRect().width,
            pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          }
        })
        expect(drawn.pageOverflow, 'no sideways scroll').toBeLessThanOrEqual(0)
        expect(drawn.text).toBe(LONG_DESCRIPTION)
        expect(drawn.whiteSpace).toBe('pre-wrap')
        expect(drawn.isLast, 'the last row').toBe(true)
        expect(drawn.rowWidth, 'as wide as the list').toBeCloseTo(drawn.listWidth, 0)
        await context.close()
      })
    }
  }
}
