/**
 * Collect while it gets the total, in a real browser (`docs/product/collect-total.md`): with the products read of
 * a new date held, "Getting total…" is on one line and not cut, in both themes, down to the narrowest phone. jsdom
 * sees no layout. The captures taken here are the ones committed in `docs/evidence/GH-2179/`. The button's size,
 * place and contrast are `collectStates.spec.ts`'s.
 */

import type { Locator, Page, TestInfo } from '@playwright/test'
import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { SALES_TEXT } from '../src/copy/sales.js'
import { SALE_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { settleFocusScroll } from './helpers/focusScroll.js'
import { collectDialog, collectSubmit, expectNewSaleOpen, fillSaleLine, openCollect, setSaleDate } from './helpers/sale.js'
import { businessToday } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'

/** `capture` names the pictures of a viewport; the narrowest one is asserted and not pictured. */
const VIEWPORTS = [
  { width: 320, height: 640, capture: '320' },
  { width: 390, height: 844, capture: '390' },
  { width: 1280, height: 900, capture: 'computer' },
  { width: 246, height: 437, capture: null },
]

const THEMES = [
  { tema: 'claro', capture: 'light' },
  { tema: 'oscuro', capture: 'dark' },
]

const daysBefore = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/** A Product with one price from a month ago, so a date within the month has a total. */
async function addProduct(page: Page, today: string): Promise<void> {
  const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Rosa' } })
  expect(registered.ok(), await registered.text()).toBe(true)
  const product: { id: number } = await registered.json()
  const priced = await page.request.post(`/api/products/${product.id}/prices`, {
    headers: FRONT_HEADER,
    data: { effective_from: daysBefore(today, 30), list_price: 1000 },
  })
  expect(priced.ok(), await priced.text()).toBe(true)
}

/**
 * The label inside the button: the one element there that clips what does not fit (`overflow: hidden`), found by
 * that style, since it has no role or name of its own. It does not wrap either, so a long text is cut, not broken.
 */
async function labelOf(button: Locator): Promise<{ text: string; lines: number; scrollWidth: number; clientWidth: number }> {
  return button.evaluate((element) => {
    const clipping = [...element.querySelectorAll('*')].filter((node) => getComputedStyle(node).overflowX === 'hidden')
    const [label] = clipping
    if (label === undefined || clipping.length !== 1) throw new Error(`${clipping.length} elements clip inside the button, not 1`)
    const range = document.createRange()
    range.selectNodeContents(label)
    const tops = [...range.getClientRects()].map((rect) => Math.round(rect.top))
    return { text: label.textContent ?? '', lines: new Set(tops).size, scrollWidth: label.scrollWidth, clientWidth: label.clientWidth }
  })
}

async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const file = testInfo.outputPath(`${name}.png`)
  await page.screenshot({ path: file, animations: 'disabled' })
  await testInfo.attach(name, { path: file, contentType: 'image/png' })
}

/**
 * Opens Collect over a new business's sale and changes its date with that date's products read held, so the
 * button waits until `release` is called.
 */
async function holdTheTotal(page: Page): Promise<{ button: Locator; release: () => void }> {
  await signUpNewBusiness(page)
  const today = await businessToday(page)
  const past = daysBefore(today, 2)
  await addProduct(page, today)
  await page.goto(SALE_NEW)
  await expectNewSaleOpen(page)
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
  const button = collectSubmit(page)
  await openCollect(page)
  await collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ }).click()
  await expect(button).toHaveAccessibleName(SALES_TEXT.collect('$ 2.000'))

  let release: () => void = () => undefined
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(
    (url) => url.pathname === '/api/products' && url.searchParams.get('on') === past,
    async (route) => {
      await released
      await route.continue()
    },
  )
  await setSaleDate(page, past)
  return { button, release }
}

for (const viewport of VIEWPORTS) {
  test.describe(`Collect getting the total at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    test('the waiting label fits its button in both themes, and the total takes its place', async ({ page }, testInfo) => {
      const { button, release } = await holdTheTotal(page)

      for (const theme of THEMES) {
        await page.evaluate((value) => document.documentElement.setAttribute('data-tema', value), theme.tema)
        await expect(button).toHaveAccessibleName(SALES_TEXT.collectGettingTotal)
        await expect(button).toHaveAttribute('aria-disabled', 'true')
        await expect(button).toHaveAttribute('aria-busy', 'true')
        const label = await labelOf(button)
        expect(label.text, theme.tema).toBe(SALES_TEXT.collectGettingTotal)
        expect(label.lines, `lines of the label, ${theme.tema}`).toBe(1)
        expect(label.scrollWidth, `the label is not cut, ${theme.tema}`).toBeLessThanOrEqual(label.clientWidth)
        if (viewport.capture !== null) {
          // On the computer the place kept for a failed save can leave Collect below the fold with the date row
          // open, which `docs/product/collect-button.md` accepts: the seller scrolls once. A phone never scrolls.
          if (viewport.capture === 'computer') {
            // The Date just typed still owes its own scroll, which would undo this one if it came later.
            await settleFocusScroll(page)
            await button.scrollIntoViewIfNeeded()
          }
          await expect(button).toBeInViewport({ ratio: 1 })
          await capture(page, testInfo, `collect-getting-total-${viewport.capture}-${theme.capture}`)
        }
      }

      release()
      await expect(button).toHaveAccessibleName(SALES_TEXT.collect('$ 2.000'))
      await expect(button).not.toHaveAttribute('aria-disabled')
      await expect(button).toHaveAttribute('aria-busy', 'false')
    })
  })
}

test.describe('the check of the waiting label', () => {
  test.use({ viewport: { width: 320, height: 640 } })

  test('finds a label that does not fit its button cut', async ({ page }) => {
    const { button, release } = await holdTheTotal(page)
    await expect(button).toHaveAccessibleName(SALES_TEXT.collectGettingTotal)
    // The app is served with `style-src 'self'`, so the sheet is adopted, never a <style>.
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('button[type="submit"] * { letter-spacing: 40px !important }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    })
    const label = await labelOf(button)
    expect(label.lines).toBe(1)
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth)
    release()
  })
})
