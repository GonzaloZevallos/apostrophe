/**
 * Collect's three states in a real browser (`docs/product/collect-total.md`): the button keeps its size and
 * place while it goes from ready to waiting and back and on to fix, and the unavailable look stays readable
 * in both themes. jsdom sees no layout and no colour; what is sent is the component tests'.
 */

import type { Locator, Page } from '@playwright/test'
import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { SALE_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { effectiveRatio, ink } from './helpers/ink.js'
import {
  collectDialog,
  collectSubmit,
  expectNewSaleOpen,
  fillSaleLine,
  isComputerLayout,
  openCollect,
  setSaleDate,
  setShipping,
} from './helpers/sale.js'
import { businessToday } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
]

const daysBefore = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/** A Product with one price from a month ago, so a date within the month costs the same as today. */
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

async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('no box')
  return box
}

/**
 * The button's size and place inside the Sheet's actions, and its place on the screen. The actions are the
 * button's parent on a phone. A computer has no such element (`SheetActions`): there the parent is the whole
 * form, so the actions start where the content before the button ends. The date row's summary and a refusal
 * grow that content and move the button down the form, which is not a change of its place in the actions.
 * The scroll a focused field gets (`shell/keepFocusVisible.ts`) is made to happen first, and then undone.
 */
async function measure(page: Page, computer: boolean) {
  const button = collectSubmit(page)
  await page.evaluate(() => window.visualViewport?.dispatchEvent(new Event('resize')))
  await button.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) node.scrollTop = 0
  })
  const own = await boxOf(button)
  const parent = await boxOf(button.locator('..'))
  const above = computer ? await boxOf(button.locator('xpath=preceding-sibling::*[1]')) : null
  const top = above === null ? parent.y : above.y + above.height
  return {
    inActions: { x: own.x - parent.x, y: own.y - top, width: own.width, height: own.height },
    onScreen: { x: own.x, y: own.y },
  }
}

/** The fill the button rests on: the first one painted by an ancestor. */
async function backdropOf(button: Locator): Promise<string> {
  return button.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      const { backgroundColor } = getComputedStyle(node)
      if (backgroundColor !== 'rgba(0, 0, 0, 0)') return backgroundColor
    }
    throw new Error('nothing is painted under the button')
  })
}

async function expectReady(button: Locator): Promise<void> {
  await expect(button).toHaveAccessibleName('Collect $ 2.000')
  await expect(button).not.toHaveAttribute('aria-disabled')
  await expect(button).toHaveAttribute('aria-busy', 'false')
}

for (const viewport of VIEWPORTS) {
  test.describe(`Collect's states at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    test('the button keeps its size and place through ready, waiting, ready and fix', async ({ page }) => {
      await signUpNewBusiness(page)
      const today = await businessToday(page)
      const past = daysBefore(today, 2)
      await addProduct(page, today)
      await page.goto(SALE_NEW)
      await expectNewSaleOpen(page)
      await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
      const computer = await isComputerLayout(page)
      const button = collectSubmit(page)

      await openCollect(page)
      await collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ }).click()
      await expectReady(button)
      const ready = await measure(page, computer)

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
      await expect(button).toHaveAccessibleName('Getting total…')
      await expect(button).toHaveAttribute('aria-disabled', 'true')
      await expect(button).toHaveAttribute('aria-busy', 'true')
      const waiting = await measure(page, computer)
      for (const theme of ['claro', 'oscuro']) {
        await page.evaluate((value) => document.documentElement.setAttribute('data-tema', value), theme)
        const ratio = effectiveRatio(await ink(page, button), await backdropOf(button))
        expect(ratio, `waiting, ${theme}`).toBeGreaterThanOrEqual(4.5)
      }

      release()
      await expectReady(button)
      const again = await measure(page, computer)

      await setShipping(page, '-5')
      await expect(button).toHaveAccessibleName('Collect')
      await expect(button).toHaveAttribute('aria-disabled', 'true')
      await expect(button).toHaveAttribute('aria-busy', 'false')
      const fix = await measure(page, computer)

      expect(waiting.inActions, 'waiting against ready').toEqual(ready.inActions)
      expect(again.inActions, 'ready again against ready').toEqual(ready.inActions)
      expect(fix.inActions, 'fix against ready').toEqual(ready.inActions)
      if (!computer) {
        expect(waiting.onScreen, 'waiting on the screen').toEqual(ready.onScreen)
        expect(again.onScreen, 'ready again on the screen').toEqual(ready.onScreen)
      }
    })
  })
}
