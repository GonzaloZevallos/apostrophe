/**
 * The pressed row of the phone's Customers list (`sliding-row.md`, `payment-return.md`), on the
 * built front with a real touch held still: today's grey fill and slight shrink, in the focus
 * fill's shape, clear of what the row shows at its edges. A debtor's row slides and the row of a
 * customer who owes nothing does not; both press alike. Every touch ends cancelled, so no row opens.
 * The pressed state itself is forced (see `readHeld`), so this proves the styles of a press, not
 * that a browser starts one.
 */

import type { CDPSession, Locator, Page } from '@playwright/test'
import { CUSTOMER, CUSTOMERS, CUSTOMER_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { openAllCustomers } from './helpers/openScreens.js'
import { idAt, seedRecords, signUp } from './helpers/seed.js'
import { settledBox, withTouch } from './helpers/slideRow.js'
import { expectPath } from './helpers/url.js'

const THEMES = [
  { name: 'light', colorScheme: 'light' },
  { name: 'dark', colorScheme: 'dark' },
] as const
const WIDTHS = [320, 390, 430]
const DEBTOR = 'Carla Cobrar'
const SETTLED = 'Sol Saldada'
/** How far the painted edge of the shrunk row stays from the row's content, at least. */
const MIN_CLEARANCE_PX = 4
const SHRUNK = 'matrix(0.98, 0, 0, 0.98, 0, 0)'

/** A row's link and what surrounds it, all read in one frame, with what the theme's tokens resolve to there. */
interface Reading {
  active: boolean
  focused: boolean
  fill: string
  radius: string
  shadow: string
  transform: string
  superficie: string
  fondoFoco: string
  radioCampo: string
  espacioSm: string
  /** The side edges of what the link paints: its box, carried out by its shadows, which shrink with it. */
  paintedLeft: number
  paintedRight: number
  /** From each painted edge in to the link's first and last element children. */
  clearLeft: number
  clearRight: number
  screenWidth: number
  rowScrollWidth: number
}

function read(link: Locator): Promise<Reading> {
  return link.evaluate((element) => {
    const swatch = document.createElement('div')
    swatch.style.backgroundColor = 'var(--superficie)'
    swatch.style.color = 'var(--fondo-foco)'
    swatch.style.borderRadius = 'var(--radio-campo)'
    swatch.style.width = 'var(--espacio-sm)'
    document.body.append(swatch)
    const resolved = getComputedStyle(swatch)
    const tokens = {
      superficie: resolved.backgroundColor,
      fondoFoco: resolved.color,
      radioCampo: resolved.borderRadius,
      espacioSm: resolved.width,
    }
    swatch.remove()

    const style = getComputedStyle(element)
    const scale = new DOMMatrix(style.transform).a
    const offsets = [...style.boxShadow.matchAll(/(-?[\d.]+)px -?[\d.]+px/g)].map((match) => Number(match[1]))
    const box = element.getBoundingClientRect()
    const paintedLeft = box.left + Math.min(0, ...offsets) * scale
    const paintedRight = box.right + Math.max(0, ...offsets) * scale
    const { firstElementChild: first, lastElementChild: last } = element
    const row = element.closest('[data-list-row]')
    if (first === null || last === null || row === null) throw new Error('not a list row with content')
    return {
      ...tokens,
      active: element.matches(':active'),
      focused: element.matches(':focus'),
      fill: style.backgroundColor,
      radius: style.borderRadius,
      shadow: style.boxShadow,
      transform: style.transform,
      paintedLeft,
      paintedRight,
      clearLeft: first.getBoundingClientRect().left - paintedLeft,
      clearRight: paintedRight - last.getBoundingClientRect().right,
      screenWidth: window.innerWidth,
      rowScrollWidth: row.scrollWidth,
    }
  })
}

/** Puts the link in `:active` while `during` runs, as GH-2502's spec does. */
async function forcedActive(client: CDPSession, link: Locator, during: () => Promise<void>): Promise<void> {
  await client.send('DOM.enable')
  await client.send('CSS.enable')
  await link.evaluate((element) => element.setAttribute('data-forced-press', ''))
  const { root } = await client.send('DOM.getDocument')
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-forced-press]' })
  try {
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] })
    await during()
  } finally {
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
    await link.evaluate((element) => element.removeAttribute('data-forced-press'))
  }
}

/** Holds one real finger still on the link's centre, reads the row pressed, and cancels the touch.
 * `:active` is forced: no Chromium build tried sets it for a held DevTools touch, only briefly for
 * a finished tap (`docs/evidence/GH-2497/e2e-pressed.md`). */
async function readHeld(page: Page, link: Locator): Promise<Reading> {
  const box = await settledBox(link)
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const pressed: Reading[] = []
  await link.evaluate((element) => {
    const heard: string[] = []
    ;(window as Window & { heardByRow?: string[] }).heardByRow = heard
    for (const type of ['touchend', 'touchcancel', 'click']) element.addEventListener(type, () => heard.push(type), { once: true })
  })
  await withTouch(page, async (client) => {
    try {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [centre] })
      await forcedActive(client, link, async () => {
        pressed.push(await read(link))
      })
    } finally {
      await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    }
  })
  const [first] = pressed
  if (first === undefined) throw new Error('no pressed reading')
  expect(first.active, 'the held row is pressed').toBe(true)
  await expect
    .poll(() => page.evaluate(() => (window as Window & { heardByRow?: string[] }).heardByRow), {
      message: 'the touch ends cancelled, with no lift and no click to open the row',
    })
    .toEqual(['touchcancel'])
  await expectPath(page, CUSTOMERS)
  return first
}

/** The grey fill in the focus fill's shape: rounded, with a shadow past each side. */
function expectPressedShape(held: Reading): void {
  expect(held.fill, 'the grey fill').toBe(held.superficie)
  expect(held.radius, 'the rounded corners').toBe(held.radioCampo)
  expect(held.shadow, 'the two side shadows').toBe(
    `${held.superficie} -${held.espacioSm} 0px 0px 0px, ${held.superficie} ${held.espacioSm} 0px 0px 0px`,
  )
}

async function expectPressedRow(page: Page, link: Locator): Promise<void> {
  const rest = await read(link)
  const held = await readHeld(page, link)
  expectPressedShape(held)
  expect(held.transform, 'the slight shrink').toBe(SHRUNK)
  expect(held.clearLeft, 'air before the content').toBeGreaterThanOrEqual(MIN_CLEARANCE_PX)
  expect(held.clearRight, 'air after the content').toBeGreaterThanOrEqual(MIN_CLEARANCE_PX)
  expect(held.paintedLeft, 'the fill starts inside the screen').toBeGreaterThanOrEqual(0)
  expect(held.paintedRight, 'the fill ends inside the screen').toBeLessThanOrEqual(held.screenWidth)
  expect(held.rowScrollWidth, 'the press adds nothing to scroll').toBe(rest.rowScrollWidth)

  await link.focus()
  const focused = await read(link)
  expect(focused.fill, 'the focus fill before the press').toBe(focused.fondoFoco)
  const both = await readHeld(page, link)
  expect({ focused: both.focused, active: both.active }, 'focused and pressed at once').toEqual({ focused: true, active: true })
  expectPressedShape(both)
}

/** A debtor, whose amount ends at the row's right edge, and a customer who owes nothing. */
async function seedBothKindsOfRow(page: Page): Promise<void> {
  await signUp(page, 'press')
  await seedRecords(page, DEBTOR)
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill(SETTLED)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await idAt(page, CUSTOMER)
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test(`a pressed Customers row is a soft rounded fill, ${theme.name} at ${width} px`, async ({ page }) => {
      await seedBothKindsOfRow(page)
      await page.setViewportSize({ width, height: 844 })
      await page.emulateMedia({ colorScheme: theme.colorScheme })
      await page.goto(CUSTOMERS)
      await openAllCustomers(page)
      const html = page.locator('html')
      if (theme.colorScheme === 'dark') await expect(html).toHaveAttribute('data-tema', 'oscuro')
      else await expect(html).not.toHaveAttribute('data-tema')

      for (const name of [DEBTOR, SETTLED]) {
        await test.step(name, () => expectPressedRow(page, page.getByRole('link', { name: new RegExp(`^${name}`) })))
      }
    })
  }
}
