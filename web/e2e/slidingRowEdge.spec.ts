/**
 * A debtor's row in Customers > "Owed to you", on the phone, past the width of its action
 * (`sliding-row.md`): the action's own colour leaves no gap there, and adds nothing to the row's
 * resting point or a closed row. Read from the painted pixels.
 *
 * With its action available the row has the full slide, so it scrolls as far as it is wide and the
 * action stays at the screen edge: the fill runs from the content to the action, available and
 * pressed. With its action unavailable the row ends at the action's width and the fill runs past it
 * to the screen edge. That stretch is staged, because Chromium does not stretch a scroller: an empty
 * child lengthens the row, which scrolls that much further. No transform: the actions group is the
 * end snap target and could be snapped back over the gap. The strip to the right of the action past
 * the full slide's point belongs to the full slide's own spec.
 *
 * Snapping goes off before the row is scrolled by hand, and a hard position check comes before every
 * sample, so a clamp or a re-snap fails as staging and never looks like a pass. Nothing here scrolls
 * the page after the slide, which would close the row.
 */

import type { Locator, Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMERS, VARIETIES } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { OWING, idAt, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { bringRowIntoView, expectRowClosed, slideRowOpen } from './helpers/slideRow.js'
import { expectToast } from './helpers/toast.js'
import { uniqueTag } from './helpers/unique.js'

const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 430]
const DEBTOR = 'Beto Deudor'
/** How far past its open resting point the row is scrolled. */
const STRETCH_PX = 40

/** A new business with one debtor, on Customers > "Owed to you". */
async function openDebtor(page: Page): Promise<void> {
  await signUpNewBusiness(page, {
    businessName: `Flores del Borde ${uniqueTag()}`,
    email: `duena-borde-${uniqueTag()}@example.com`,
  })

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
  await seedSale(page, { customerId, lines: [{ product: 'Rosa', quantity: '2' }], payment: OWING })

  await page.goto(CUSTOMERS)
}

/** The colour painted at one CSS pixel, written as `getComputedStyle` writes an opaque colour. */
function colourAt(shot: PNG, x: number, y: number): string {
  const at = (y * shot.width + x) * 4
  return `rgb(${String(shot.data[at])}, ${String(shot.data[at + 1])}, ${String(shot.data[at + 2])})`
}

/** The screen as painted, one pixel per CSS pixel. Scrolls nothing. */
async function screenshot(page: Page): Promise<PNG> {
  return PNG.sync.read(await page.screenshot({ scale: 'css' }))
}

/** The action's box, its fill once any transition is over, and the two colours around it. */
function readAction(action: Locator) {
  return action.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
    const colourOf = (value: string): string => {
      const probe = document.createElement('div')
      probe.style.backgroundColor = value
      document.body.append(probe)
      const colour = getComputedStyle(probe).backgroundColor
      probe.remove()
      return colour
    }
    const { left, right, top, height } = element.getBoundingClientRect()
    return {
      left,
      right,
      middle: Math.floor(top + height / 2),
      screen: window.innerWidth,
      fill: getComputedStyle(element).backgroundColor,
      paper: colourOf('var(--papel)'),
      background: getComputedStyle(document.body).backgroundColor,
    }
  })
}

/** Takes snapping off the open row and scrolls it `STRETCH_PX` further. */
async function scrollFurther(row: Locator): Promise<void> {
  await row.evaluate((element, stretch) => {
    element.style.scrollSnapType = 'none'
    element.scrollBy({ left: stretch, behavior: 'instant' })
  }, STRETCH_PX)
}

/** Turns the open row into one pulled `STRETCH_PX` past its end, keeping that much to scroll to. */
async function stageStretch(row: Locator): Promise<void> {
  await row.evaluate((element, stretch) => {
    element.style.scrollSnapType = 'none'
    const spacer = document.createElement('div')
    spacer.dataset.stretch = ''
    spacer.style.flex = 'none'
    spacer.style.width = `${String(stretch)}px`
    element.append(spacer)
    element.scrollBy({ left: stretch, behavior: 'instant' })
  }, STRETCH_PX)
}

/** Scrolls the row back, removes what `stageStretch` added and gives it its snapping again. */
async function unstageStretch(row: Locator): Promise<void> {
  await row.evaluate((element, stretch) => {
    element.scrollBy({ left: -stretch, behavior: 'instant' })
    element.querySelector('[data-stretch]')?.remove()
    element.style.scrollSnapType = ''
  }, STRETCH_PX)
}

/** Waits until the row can scroll `reach` px and rests open, `rest` px from closed. */
async function expectRestsOpen(row: Locator, rest: number, reach: number, state: string): Promise<void> {
  await expect
    .poll(
      () =>
        row.evaluate(
          (element, expected) =>
            Math.abs(element.scrollWidth - element.clientWidth - expected.reach) <= 1 &&
            Math.abs(element.scrollLeft - expected.rest) <= 1,
          { rest, reach },
        ),
      { message: `${state}: the row scrolls ${String(reach)} px and rests at ${String(rest)}` },
    )
    .toBe(true)
}

/** The row is `STRETCH_PX` past its resting point. */
async function expectScrolledFurther(row: Locator, rest: number): Promise<void> {
  const scrolled = await row.evaluate((element) => element.scrollLeft)
  expect(Math.abs(scrolled - (rest + STRETCH_PX)), `staging: the row is at ${String(scrolled)}`).toBeLessThanOrEqual(0.5)
}

/** The staging holds: the row is that far past its resting point, and the action that far from the edge. */
async function expectStaged(row: Locator, action: Locator, rest: number): Promise<void> {
  await expectScrolledFurther(row, rest)
  const { right, screen } = await readAction(action)
  expect(
    Math.abs(right - (screen - STRETCH_PX)),
    `staging: the action ends at ${String(right)} of ${String(screen)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The `STRETCH_PX` pixels from `from`, at the action's mid-height, are all the action's own fill. */
async function expectStripFilled(page: Page, action: Locator, from: number, to: number, state: string): Promise<void> {
  const { middle, fill, background } = await readAction(action)
  const shot = await screenshot(page)
  const strip: string[] = []
  for (let x = Math.round(from); x < Math.round(to); x += 1) strip.push(colourAt(shot, x, middle))
  expect(strip, `${state}: the sampled strip`).toHaveLength(STRETCH_PX)

  const other = strip.find((colour) => colour !== fill)
  expect
    .soft(other, `${state}: the strip is ${String(other)}, not the action's fill ${fill}; the page is ${background}`)
    .toBeUndefined()
}

/** Every pixel from the action to the screen edge, at its mid-height, is the action's own fill. */
async function expectFillToTheEdge(page: Page, row: Locator, action: Locator, rest: number, state: string): Promise<void> {
  await expectStaged(row, action, rest)
  const { right, screen } = await readAction(action)
  await expectStripFilled(page, action, right, screen, state)
}

/** The action stays at the screen edge, and every pixel from the content to it, at its mid-height,
 * is its fill. The content is the box that holds the row's link. */
async function expectFillFromTheContent(
  page: Page,
  row: Locator,
  rowLink: Locator,
  action: Locator,
  rest: number,
  state: string,
): Promise<void> {
  await expectScrolledFurther(row, rest)
  const { left, right, screen } = await readAction(action)
  expect(Math.abs(right - screen), `${state}: the action ends at ${String(right)} of ${String(screen)}`).toBeLessThanOrEqual(0.5)
  const contentRight = await rowLink.evaluate((link) => link.parentElement?.getBoundingClientRect().right ?? Number.NaN)
  await expectStripFilled(page, action, contentRight, left, state)
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(`the last action's colour leaves no gap past the action's width (${scheme}, ${String(width)} px)`, async ({
      page,
    }) => {
      test.setTimeout(120_000)
      await page.setViewportSize({ width, height: 844 })
      await page.emulateMedia({ colorScheme: scheme })
      await openDebtor(page)

      const action = page.getByRole('link', { name: `Collect from ${DEBTOR}`, exact: true })
      const row = page.locator('[data-list-row]', { has: action })
      const rowLink = page.getByRole('region', { name: 'Owed to you' }).getByRole('link', { name: new RegExp(`^${DEBTOR}`) })
      await bringRowIntoView(rowLink)

      // Closed: nothing of the action shows at the screen edge.
      await expectRowClosed(page, DEBTOR)
      const closed = await readAction(action)
      expect(colourAt(await screenshot(page), width - 1, closed.middle), 'the closed row at the screen edge').not.toBe(
        closed.fill,
      )

      // Open: the row rests at the action's width, and the full slide lets it scroll its whole width.
      await slideRowOpen(page, DEBTOR)
      const rest = await action.evaluate((element) => element.getBoundingClientRect().width)
      expect(rest, 'the action has a width').toBeGreaterThan(0)
      const rowWidth = await row.evaluate((element) => element.clientWidth)
      await expectRestsOpen(row, rest, rowWidth, 'open')

      // Unavailable: no full slide, so the row ends at the action.
      await action.evaluate((element) => element.setAttribute('aria-disabled', 'true'))
      await expectRestsOpen(row, rest, rest, 'unavailable')
      await stageStretch(row)
      await expectFillToTheEdge(page, row, action, rest, 'unavailable')
      await action.evaluate((element) => element.removeAttribute('aria-disabled'))
      await unstageStretch(row)
      await expectRestsOpen(row, rest, rowWidth, 'available again')

      await scrollFurther(row)
      await expectFillFromTheContent(page, row, rowLink, action, rest, 'available')

      const box = await readAction(action)
      await page.mouse.move((box.left + box.right) / 2, box.middle)
      await page.mouse.down()
      expect(await action.evaluate((element) => element.matches(':active')), 'the action is pressed').toBe(true)
      await expectFillFromTheContent(page, row, rowLink, action, rest, 'pressed')
      // Its 3 px inner ring stays inside the button.
      const pressed = await readAction(action)
      expect(
        colourAt(await screenshot(page), Math.round(pressed.right) - 2, pressed.middle),
        'the pressed ring inside the right edge',
      ).toBe(pressed.paper)
      // Lifted away from the link, so it does not navigate.
      await page.mouse.move(0, 0)
      await page.mouse.up()
    })
  }
}
