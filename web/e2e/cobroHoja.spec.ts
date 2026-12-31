/**
 * Registrar cobro as the seller sees it, at a phone and at a computer viewport, from each of
 * its three entry points: "Collect" on Customers, "Collect" on Home and the card's "Record
 * payment" (ADR-0044). On both it is a modal dialog over the screen it was opened from, which
 * stays in the page behind it; on the phone it is a sheet with "Close" on top and no bar or
 * "New sale" over it. Close and a save land back on the origin, the save with the balance
 * already lower; with something typed, Close asks first. Roles, names, text and URLs only.
 */

import type { Page } from '@playwright/test'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMERS, HOME, VARIETIES } from '../src/routes.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { newSaleEntry } from './helpers/chrome.js'
import { OWING, idAt, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectPath } from './helpers/url.js'
import { expectRowClosed, slideAndCollect } from './helpers/slideRow.js'

type Origin = 'customers' | 'home' | 'card'

const ORIGINS: readonly Origin[] = ['customers', 'home', 'card']
const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'computer', width: 1280, height: 800 },
] as const

/** The control on the origin that opens Record payment. */
const OPENER = {
  customers: 'Collect from Carla Cobrar',
  home: 'Collect from Carla Cobrar',
  card: 'Record payment',
} as const

const ORIGIN_PATH = { customers: CUSTOMERS, home: HOME, card: CUSTOMER } as const

/** Signs up and sells "Carla Cobrar" five thousand pesos of roses on credit. */
async function makeDebtor(page: Page): Promise<void> {
  await signUpNewBusiness(page)
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await page.getByRole('button', { name: 'Add the product' }).click()
  await expect(page.getByText('Product saved')).toBeVisible()
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await page.getByRole('button', { name: 'Save the price' }).click()
  await expect(page.getByText('Price saved')).toBeVisible()

  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill('Carla Cobrar')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expectPath(page, CUSTOMER)
  // The debt, through the session's own requests: five thousand pesos of roses owed.
  const customerId = await idAt(page, CUSTOMER)
  await seedSale(page, {
    customerId,
    lines: [{ product: 'Rosa', quantity: '5' }],
    payment: OWING,
  })
}

/** Whether the control that opens Record payment from `origin` is behind a slide: a phone's Customers row. */
const slides = (page: Page, origin: Origin): boolean => origin === 'customers' && (page.viewportSize()?.width ?? 0) < 900

/** Goes to the origin and taps the control that opens Record payment, sliding its row first where it is behind one. */
async function openFrom(page: Page, origin: Origin): Promise<void> {
  if (origin === 'card') {
    await page.goto(CUSTOMERS)
    await page.getByRole('link', { name: /Carla Cobrar/ }).first().click()
    await expectPath(page, CUSTOMER)
  } else {
    await page.goto(ORIGIN_PATH[origin])
  }
  if (slides(page, origin)) await slideAndCollect(page, 'Carla Cobrar')
  else await page.getByRole('link', { name: OPENER[origin] }).first().click()
  await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
}

for (const viewport of VIEWPORTS) {
  test.describe(`Record payment on a ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const origin of ORIGINS) {
      test(`opened from ${origin}: a modal dialog over that screen, which stays in the page`, async ({ page }) => {
        await makeDebtor(page)
        await openFrom(page, origin)

        const dialog = page.getByRole('dialog', { name: 'Record payment' })
        await expect(dialog).toHaveAttribute('aria-modal', 'true')
        await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
        // The origin is still mounted behind it, out of reach of a seller and a screen reader.
        await expect(page.getByRole('link', { name: OPENER[origin], includeHidden: true }).first()).toBeAttached()
        await expect(page.getByRole('link', { name: OPENER[origin] })).toHaveCount(0)
        if (viewport.name === 'phone') {
          await expect(page.getByRole('navigation')).toHaveCount(0)
          await expect(newSaleEntry(page)).toHaveCount(0)
          // A full-screen sheet (ADR-0062): it covers the screen it was opened from, with no peek,
          // and Save is within reach inside it.
          const box = await dialog.boundingBox()
          if (box === null) throw new Error('the dialog has no box')
          expect(Math.round(box.y)).toBeLessThanOrEqual(1)
          expect(Math.round(box.y + box.height)).toBeLessThanOrEqual(viewport.height)
          await expect(dialog.getByRole('button', { name: 'Save' })).toBeInViewport()
        } else {
          await expect(dialog.getByRole('button', { name: 'Save' })).toBeVisible()
        }
      })

      test(`opened from ${origin}: Close returns to that screen`, async ({ page }) => {
        await makeDebtor(page)
        await openFrom(page, origin)

        await page.getByRole('button', { name: 'Close' }).click()

        await expectPath(page, ORIGIN_PATH[origin])
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(page.getByRole('link', { name: OPENER[origin] }).first()).toBeVisible()
        if (slides(page, origin)) await expectRowClosed(page, 'Carla Cobrar')
      })

      test(`opened from ${origin}: a save returns to that screen with the balance lower`, async ({ page }) => {
        await makeDebtor(page)
        await openFrom(page, origin)

        await page.getByLabel('Amount', { exact: true }).fill('2000')
        await choosePaymentMethod(page, 'Cash')
        await page.getByRole('button', { name: 'Save' }).click()

        await expectPath(page, ORIGIN_PATH[origin])
        await expect(page.getByText('Payment saved · still owing $ 3.000')).toBeVisible()
        await expect(page.getByText(/^(Owes you )?\$ 3\.000/).first()).toBeVisible()
      })

      test(`opened from ${origin}: paying the whole debt with "All" saves and returns to that screen`, async ({ page }) => {
        await makeDebtor(page)
        await openFrom(page, origin)

        await page.getByRole('button', { name: 'All: $ 5.000' }).click()
        await choosePaymentMethod(page, 'Transfer')
        await page.getByRole('button', { name: 'Save' }).click()

        await expectPath(page, ORIGIN_PATH[origin])
        await expect(page.getByText('Payment saved', { exact: true })).toBeVisible()
        await expect(page.getByRole('dialog')).toHaveCount(0)
      })

      test(`opened from ${origin}: with something typed, Close asks before it leaves`, async ({ page }) => {
        await makeDebtor(page)
        await openFrom(page, origin)

        await choosePaymentMethod(page, 'Cash')
        await page.getByRole('button', { name: 'Close' }).click()
        await expect(page.getByText('Discard the payment?')).toBeVisible()
        await page.getByRole('button', { name: 'No, keep entering' }).click()
        await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()

        await page.getByRole('button', { name: 'Close' }).click()
        await page.getByRole('button', { name: 'Yes, discard it' }).click()
        await expectPath(page, ORIGIN_PATH[origin])
      })
    }
  })
}

// Back from Record payment the seller is at their place: the same scroll offset and focus on the
// control they used, or, when a full payment took the row away, the "Owed to you" block.

/** Gives the business `count` more customers, each owing for one unit of Rosa, through the session's own requests. */
async function owingCustomers(page: Page, count: number): Promise<void> {
  for (let index = 1; index <= count; index += 1) {
    const created = await page.request.post('/customers', {
      headers: FRONT_HEADER,
      data: { name: `Zeta ${String(index).padStart(2, '0')}`, phone: null, vip: false },
    })
    expect(created.ok()).toBe(true)
    const customer: { id: number } = await created.json()
    await seedSale(page, { customerId: customer.id, lines: [{ product: 'Rosa', quantity: '1' }], payment: OWING })
  }
}

/** Gives the business `count` more varieties, so Home's "What you have left" is long enough to scroll on a computer. */
async function moreVarieties(page: Page, count: number): Promise<void> {
  for (let index = 1; index <= count; index += 1) {
    const created = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: `Tulipan ${String(index).padStart(2, '0')}` } })
    expect(created.ok()).toBe(true)
  }
}

/** Gives Carla `count` more sales on credit, so her card is long enough to scroll on a computer. */
async function moreSalesFor(page: Page, name: string, count: number): Promise<void> {
  const found: { id: number; name: string }[] = await (
    await page.request.get(`/customers?q=${encodeURIComponent(name)}`)
  ).json()
  const customer = found.find((one) => one.name === name)
  if (customer === undefined) throw new Error(`${name} missing from GET /customers`)
  for (let index = 0; index < count; index += 1) {
    await seedSale(page, { customerId: customer.id, lines: [{ product: 'Rosa', quantity: '1' }], payment: OWING })
  }
}

const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

/** The control the seller taps on the origin; on Customers, the one in the "Owed to you" view the screen opens on. */
function openerOn(page: Page, origin: Origin) {
  return page.getByRole('link', { name: OPENER[origin] }).first()
}

/** Carla's row on Customers, the link that opens her card: where a return lands on a phone (payment-return.md). */
function customerRow(page: Page): Locator {
  return page.getByRole('link', { name: /^Carla Cobrar/ })
}

/** The colour `--fondo-foco` paints in the theme in force, as the browser computes it. */
function focusFill(page: Page): Promise<string> {
  return page.evaluate(() => {
    const swatch = document.createElement('div')
    swatch.style.backgroundColor = 'var(--fondo-foco)'
    document.body.append(swatch)
    const colour = getComputedStyle(swatch).backgroundColor
    swatch.remove()
    return colour
  })
}

/** The focused row paints the shared fill, and its name and debt read at 4.5:1 on it; answers the fill. */
async function expectReadableFill(page: Page): Promise<string> {
  const row = customerRow(page)
  const fill = await focusFill(page)
  await expect(row).toHaveCSS('background-color', fill)
  expect(parseColour(fill).a).toBe(1)
  for (const text of [row.getByText('Carla Cobrar', { exact: true }), row.getByText(/^\$\s*[\d.]+$/), row.getByText(/owes you since/)]) {
    const colour = await text.evaluate((element) => getComputedStyle(element).color)
    expect(contrastRatio(parseColour(colour), parseColour(fill))).toBeGreaterThanOrEqual(4.5)
  }
  return fill
}

/** The focused row on a phone, in both themes: a soft rounded fill, no visible outline, and the box it had without focus. */
async function expectFocusedRowLook(page: Page, unfocused: { width: number; height: number }): Promise<void> {
  const row = customerRow(page)
  const light = await expectReadableFill(page)
  await expect(row).not.toHaveCSS('border-radius', '0px')
  expect(parseColour(await row.evaluate((element) => getComputedStyle(element).outlineColor)).a).toBe(0)
  const box = await row.boundingBox()
  expect(box?.width).toBe(unfocused.width)
  expect(box?.height).toBe(unfocused.height)

  // Never reloaded: a reload would drop the focus.
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro')
  expect(await expectReadableFill(page)).not.toBe(light)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).not.toHaveAttribute('data-tema')
}

async function goToOrigin(page: Page, origin: Origin): Promise<void> {
  if (origin === 'card') {
    await page.goto(CUSTOMERS)
    await page.getByRole('link', { name: /Carla Cobrar/ }).first().click()
    await expectPath(page, CUSTOMER)
  } else {
    await page.goto(ORIGIN_PATH[origin])
  }
}

for (const viewport of VIEWPORTS) {
  test.describe(`Back from Record payment on a ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const origin of ORIGINS) {
      // One business per origin: Close, then a partial save, then the payment that settles Carla, each
      // from the page freshly loaded and scrolled (one setup serves the three, which keeps the suite short).
      const title =
        origin === 'card'
          ? 'Close returns to the same offset, a partial save and a full payment show the new row; focus returns'
          : 'Close, a partial save and a full payment return to the same offset and focus'
      test(`from ${origin}: ${title}`, async ({ page }) => {
        test.setTimeout(300_000)
        await makeDebtor(page)
        // Each page is made long enough to scroll, so the offset restored is a real one.
        if (origin === 'card') await moreSalesFor(page, 'Carla Cobrar', 8)
        else await owingCustomers(page, 12)
        if (origin === 'home') await moreVarieties(page, 12)
        let owed = origin === 'card' ? 13000 : 5000

        for (const how of ['close', 'partial', 'full'] as const) {
          await goToOrigin(page, origin)
          const opener = openerOn(page, origin)
          await expect(opener).toBeVisible()
          // On a phone, Customers keeps "Collect" behind a slide: the row is what stands on screen, and what a return focuses.
          const toRow = slides(page, origin)
          const placed = toRow ? customerRow(page) : opener
          // The origins keep the control near the top; scroll so it sits 100 px below it, or as far as the page goes.
          await placed.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 100))
          await expect(placed).toBeInViewport()
          // Only a save from the card leaves the place behind: it shows the Payment's row (GH-2080).
          const reveals = origin === 'card' && how !== 'close'
          const before = await scrollY(page)
          expect(before).toBeGreaterThan(50)
          // The row's box is measured while it has no focus.
          const unfocused = toRow && how === 'close' ? await customerRow(page).boundingBox() : null
          if (toRow) await slideAndCollect(page, 'Carla Cobrar')
          else await opener.click()
          await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
          const saved = reveals ? savedPaymentRow(page) : null

          if (how === 'close') {
            await page.getByRole('button', { name: 'Close' }).click()
          } else {
            const pays = how === 'partial' ? 2000 : owed
            await page.getByLabel('Amount', { exact: true }).fill(String(pays))
            await choosePaymentMethod(page, 'Cash')
            await page.getByRole('button', { name: 'Save' }).click()
            owed -= pays
          }
          await expectPath(page, ORIGIN_PATH[origin])
          await expect(page.getByRole('dialog')).toHaveCount(0)
          const row = await saved
          const expectPlace = async () => {
            if (row === null) await expect.poll(async () => Math.abs((await scrollY(page)) - before)).toBeLessThanOrEqual(2)
            else await expect.poll(() => rowProblems(page, row, { atOffset: true })).toEqual([])
          }

          await expectPlace()
          if (how !== 'full') {
            await expect(toRow ? customerRow(page) : openerOn(page, origin)).toBeFocused()
            if (toRow && how === 'close') {
              if (unfocused === null) throw new Error('the row has no box')
              await expectFocusedRowLook(page, unfocused)
            }
          } else if (origin === 'customers') {
            // Twelve more customers still owe, so the list stays and takes focus.
            await expect(page.locator(':focus')).toHaveAttribute('data-place', 'owed')
            await expect(page.getByRole('link', { name: OPENER.customers })).toHaveCount(0)
            await expect(page.getByRole('link', { name: /^Collect from Zeta/ })).toHaveCount(12)
          } else if (origin === 'home') {
            // Twelve customers still owe: the block stays, with its heading focused and Carla gone from it.
            await expect(page.locator(':focus')).toHaveText('Owed to you')
            await expect(page.getByRole('link', { name: OPENER.home })).toHaveCount(0)
          } else {
            await expect(page.locator(':focus')).toHaveText('Carla Cobrar')
          }
          // Moving through the page afterwards finds it where it was left.
          await expectPlace()
        }
      })
    }
  })
}

// "Close" from the keyboard leaves the keyboard's own focus ring to show: the row must answer with
// its fill and no outline, at both phone widths (payment-return.md).
test.describe('Record payment closed from the keyboard, on a phone', () => {
  for (const width of [320, 390]) {
    test(`at ${width} px the row it came from shows its fill with no outline, and every row is closed`, async ({ page }) => {
      test.setTimeout(300_000)
      await page.setViewportSize({ width, height: 844 })
      await makeDebtor(page)
      await owingCustomers(page, 1)
      await page.goto(CUSTOMERS)
      await expect(customerRow(page)).toBeVisible()
      const unfocused = await customerRow(page).boundingBox()
      if (unfocused === null) throw new Error('the row has no box')

      await slideAndCollect(page, 'Carla Cobrar')
      await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
      await page.getByRole('button', { name: 'Close' }).press('Enter')

      await expectPath(page, CUSTOMERS)
      await expect(customerRow(page)).toBeFocused()
      await expectFocusedRowLook(page, unfocused)
      for (const name of ['Carla Cobrar', 'Zeta 01']) await expectRowClosed(page, name)
    })
  }
})

// A long breakdown makes the phone's sheet taller than its max height: its body scrolls, so Save is
// still reachable and a payment that settles nine sales goes through.
test.describe('Record payment on a phone over a long breakdown', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('a full payment against a customer with nine sales owing is saved', async ({ page }) => {
    test.setTimeout(300_000)
    await makeDebtor(page)
    await moreSalesFor(page, 'Carla Cobrar', 8)
    await openFrom(page, 'card')

    await page.getByLabel('Amount', { exact: true }).fill('13000')
    await choosePaymentMethod(page, 'Cash')
    const save = page.getByRole('button', { name: 'Save' })
    await settleFocusScroll(page)
    await save.scrollIntoViewIfNeeded()
    await expect(save).toBeInViewport()
    await save.click()

    await expectPath(page, CUSTOMER)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText(/Payment saved/)).toBeVisible()
  })
})
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
// Imported down here, not at the top: the toast rule (`e2eToastRule.test.ts`) lists this spec's
// sites by line number, and a line above them would move every one.
import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { rowProblems, savedPaymentRow } from './helpers/accountRow.js'
import type { Locator } from '@playwright/test'
import { contrastRatio, parseColour } from '../src/test/contrast.js'
import { settleFocusScroll } from './helpers/focusScroll.js'
