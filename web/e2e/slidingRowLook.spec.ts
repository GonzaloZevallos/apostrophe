/**
 * The look of a debtor's row in Customers while it is slid on a phone (sliding-row.md;
 * DESIGN_STANDARDS.md, rule 15): its content has no pressed or focus fill half way and open, and no
 * focus fill back at the start with the finger down. The touch is real, through the DevTools
 * protocol. `:active` is forced: Chromium drops it when a touch scroll starts, and the report is
 * that iOS keeps it, so this proves the styles and not what iOS does.
 *
 * Reads made during a gesture are soft and one-shot: a retried one would spend the test's time
 * waiting for a fill that stays.
 */

import type { Locator, Page } from '@playwright/test'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMERS, VARIETIES } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { OWING, idAt, seedSale, signUp } from './helpers/seed.js'
import { collectLink, holdRowTouch } from './helpers/slideRow.js'
import { expectToast } from './helpers/toast.js'

const THEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 430]
const DEBTOR = 'Nora Fila'
const NO_FILL = 'rgba(0, 0, 0, 0)'
/** How far a finger travels before Chromium starts to scroll. */
const SLOP_PX = 15
/** Past the row's action, so that it is surely open. */
const PAST_END_PX = 40

/** A customer who owes one sale, on "Owed to you". */
async function openDebtor(page: Page): Promise<void> {
  await signUp(page, 'fila')
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill(DEBTOR)
  await expectToast(page, 'Customer saved', () => page.getByRole('button', { name: 'Save', exact: true }).click())
  const customerId = await idAt(page, CUSTOMER)
  await seedSale(page, { customerId, lines: [{ product: 'Rosa', quantity: '5' }], payment: OWING })
  await page.goto(CUSTOMERS)
}

/** What the row's link paints, and the initials circle it draws first. */
function lookOf(link: Locator) {
  return link.evaluate((element) => {
    const { backgroundColor, boxShadow, transform } = getComputedStyle(element)
    const circle = element.firstElementChild
    return {
      background: backgroundColor,
      shadow: boxShadow,
      transform,
      avatar: circle ? getComputedStyle(circle).backgroundColor : 'no circle',
    }
  })
}

/** Waits until the row's scroll position is the same for a few frames. */
async function settle(row: Locator): Promise<void> {
  await row.evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        let last = Number.NaN
        let same = 0
        const frame = (): void => {
          same = element.scrollLeft === last ? same + 1 : 0
          last = element.scrollLeft
          if (same === 3) return resolve()
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }),
  )
}

const scrollLeftOf = (row: Locator): Promise<number> => row.evaluate((element) => element.scrollLeft)

/** The finger has taken the row part of the way: neither closed nor open. */
async function expectHalfWay(row: Locator, end: number): Promise<void> {
  await expect.poll(() => scrollLeftOf(row), { message: 'the row left its start' }).toBeGreaterThan(0)
  await settle(row)
  expect(await scrollLeftOf(row), 'the row is half way').toBeLessThan(end)
}

/** The row is at `position`: 0 closed, its action's width open. */
async function expectAt(row: Locator, position: number): Promise<void> {
  await expect.poll(() => scrollLeftOf(row), { message: `the row is at ${position}` }).toBe(position)
  await settle(row)
}

/** Forces `:active` on the link while `during` runs. */
async function pressedWhile(page: Page, link: Locator, during: () => Promise<void>): Promise<void> {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('DOM.enable')
  await devtools.send('CSS.enable')
  await link.evaluate((element) => element.setAttribute('data-forced-press', ''))
  const { root } = await devtools.send('DOM.getDocument')
  const { nodeId } = await devtools.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-forced-press]' })
  try {
    await devtools.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] })
    await during()
  } finally {
    await devtools.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
    await devtools.detach()
  }
}

async function slidRowShowsNoFill(page: Page, theme: (typeof THEMES)[number], width: number): Promise<void> {
  await page.emulateMedia({ colorScheme: theme })
  await page.setViewportSize({ width, height: 844 })
  await openDebtor(page)

  const owing = page.getByRole('region', { name: 'Owed to you' })
  const link = owing.getByRole('link', { name: new RegExp(`^${DEBTOR}`) })
  // `has` is read inside the row, so the link it is given starts at the page, not at the region.
  const collect = collectLink(page, DEBTOR)
  const row = page.locator('[data-list-row]', { has: collect })
  await expect(link).toBeVisible()

  const rest = await lookOf(link)
  expect(rest.background, 'the resting row has no fill').toBe(NO_FILL)
  const scrollWidth = await row.evaluate((element) => element.scrollWidth)
  const end = await collect.evaluate((element) => element.getBoundingClientRect().width)
  expect(end, 'the row has one action to open to').toBeGreaterThan(0)
  /** The finger holds the row out, at least as far as it rests open. */
  const expectHeldOpen = async (): Promise<void> => {
    await expect.poll(() => scrollLeftOf(row), { message: 'the row is held open' }).toBeGreaterThanOrEqual(end)
    await settle(row)
  }

  await link.focus()
  await expect(link).toBeFocused()
  const focused = await lookOf(link)
  expect(focused.background, 'the closed focused row is filled').not.toBe(NO_FILL)
  expect(focused.shadow, 'the focus fill runs past the sides').not.toBe('none')

  const expectBareWithFocus = async (when: string): Promise<void> => {
    await expect(link).toBeFocused()
    expect.soft(await lookOf(link), `focused, ${when}`).toEqual(rest)
  }
  await holdRowTouch(page, row, async (finger) => {
    await finger.slideTo(end / 2 + SLOP_PX)
    await expectHalfWay(row, end)
    await expectBareWithFocus('half way')
    await finger.slideTo(end + PAST_END_PX)
    await expectHeldOpen()
    await expectBareWithFocus('open')
    await finger.slideTo(0)
    await expectAt(row, 0)
    await expectBareWithFocus('back at the start, finger down')
    await finger.lift()
  })
  await expectAt(row, 0)
  await expect(link).toBeFocused()
  await expect.poll(() => lookOf(link), { message: 'closed after the lift, the focus fill is back' }).toEqual(focused)

  await link.blur()
  await pressedWhile(page, link, async () => {
    const pressed = await lookOf(link)
    expect(pressed.background, 'the forced press fills the closed row').not.toBe(NO_FILL)
    expect(pressed.transform, 'the forced press shrinks the closed row').not.toBe('none')
    expect(pressed.avatar, 'the forced press changes the initials circle').not.toBe(rest.avatar)
    await holdRowTouch(page, row, async (finger) => {
      await finger.slideTo(end / 2 + SLOP_PX)
      await expectHalfWay(row, end)
      expect.soft(await lookOf(link), 'pressed, half way').toEqual(rest)
      await finger.slideTo(end + PAST_END_PX)
      await expectHeldOpen()
      expect.soft(await lookOf(link), 'pressed, open').toEqual(rest)
    })
    // Let go, the row rests at its action's width, with the same scroll width.
    await expectAt(row, end)
    expect(await row.evaluate((element) => element.scrollWidth), 'the scroll width is unchanged').toBe(scrollWidth)
  })
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test(`a slid debtor's row has no fill on its content (${theme}, ${width} px)`, async ({ page }) => {
      await slidRowShowsNoFill(page, theme, width)
    })
  }
}
