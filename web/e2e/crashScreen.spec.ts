/**
 * A crashed form in a real browser, at a phone and a computer width: "Record payment" shows the
 * crash card and no dead pane beside it, and Go to Home below the card leaves it for Home. `GET /api/payment-methods` answered 200 `{}` makes the
 * form throw (`paymentMethods.ts` calls `.map` on it) and leaves the customer card behind it
 * whole. jsdom lays nothing out, so only here are the panes really hidden and the card sized.
 *
 * No `watchConsole` here: React Router logs the caught error to the console, on purpose.
 */

import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import type { Page } from '@playwright/test'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMER_PAYMENT, HOME, VARIETIES, pathTo } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { OWING } from './helpers/paymentMethod.js'
import { idAt, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectPath } from './helpers/url.js'

const WIDTHS = {
  phone: { width: 390, height: 844 },
  computer: { width: 1280, height: 800 },
} as const

/** Signs up, sells "Carla Cobrar" a rose on credit and opens her "Record payment", crashing. */
async function openCrashedPayment(page: Page): Promise<void> {
  await signUpNewBusiness(page)
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill('Carla Cobrar')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const customerId = await idAt(page, CUSTOMER)
  await seedSale(page, { customerId, lines: [{ product: 'Rosa', quantity: '5' }], payment: OWING })

  await page.route('**/api/payment-methods', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
  )
  await page.goto(pathTo(CUSTOMER_PAYMENT, { id: customerId }))
}

async function expectTheCard(page: Page): Promise<void> {
  await expect(page.getByRole('alert')).toHaveText('Something went wrong.')
  await expect(page.getByRole('alert')).toHaveCount(1)
}

/** Every pane behind a form is `inert`, `BehindPane` included. */
const deadPanes = (page: Page) => page.locator('[inert]')

/** Takes the pane rule out of the page's stylesheets; answers how many rules went. */
function deletePaneRules(page: Page): Promise<number> {
  return page.evaluate(() => {
    function strip(owner: CSSStyleSheet | CSSGroupingRule): number {
      let deleted = 0
      for (let index = owner.cssRules.length - 1; index >= 0; index--) {
        const rule = owner.cssRules[index]
        if (rule instanceof CSSStyleRule && rule.selectorText.includes('.crash-screen') && rule.selectorText.includes(':has(')) {
          owner.deleteRule(index)
          deleted++
        } else if (rule instanceof CSSGroupingRule) {
          deleted += strip(rule)
        }
      }
      return deleted
    }
    return [...document.styleSheets].reduce((total, sheet) => total + strip(sheet), 0)
  })
}

for (const [width, viewport] of Object.entries(WIDTHS)) {
  test(`at a ${width} width, a crashed Record payment shows the card alone and Reload loads it again`, async ({ page }) => {
    // Listening before the crash: the report leaves as soon as the form throws.
    const reports: string[] = []
    page.on('request', (request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === '/error-reports') {
        reports.push(request.postData() ?? '')
      }
    })
    const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/error-reports')
    await openCrashedPayment(page)
    await page.setViewportSize(viewport)

    await expectTheCard(page)
    expect((await answered).status()).toBe(204)
    // One report for the crash, counted before Reload, which sends another.
    expect(reports).toHaveLength(1)
    const report = JSON.parse(reports[0] ?? '') as { route: string; frames: unknown[] }
    expect(report.route).toBe(CUSTOMER_PAYMENT)
    expect(report.frames.length).toBeGreaterThan(0)
    // The crash is a caught error; an `error` event shows the `window` hooks are installed too.
    await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new RangeError() })))
    await expect.poll(() => reports.length).toBe(2)
    expect(JSON.parse(reports[1] ?? '')).toMatchObject({ kind: 'RangeError' })
    // The panes are in the page, so none being visible is the rule's doing.
    await expect(deadPanes(page).first()).toBeAttached()
    await expect(deadPanes(page).filter({ visible: true })).toHaveCount(0)

    if (width === 'computer') {
      const card = await page.getByRole('main').filter({ has: page.getByRole('alert') }).boundingBox()
      // The panes' own container, `.cobro-paneles`, which holds the card too.
      const container = await deadPanes(page).first().locator('xpath=..').boundingBox()
      if (card === null || container === null) throw new Error('the card or its container has no box')
      expect(Math.abs(card.width - container.width)).toBeLessThanOrEqual(1)
    }

    // A full page load drops what was written on the document.
    await page.evaluate(() => {
      document.documentElement.dataset.beforeReload = 'true'
    })
    const loaded = page.waitForEvent('load')
    await page.getByRole('button', { name: 'Reload' }).click()
    await loaded
    await expect(page.locator('html')).not.toHaveAttribute('data-before-reload')
    await expectPath(page, CUSTOMER_PAYMENT)
    await expectTheCard(page)

    // The pane check can fail: without the rule a dead pane shows.
    await expect(deadPanes(page).filter({ visible: true })).toHaveCount(0)
    expect(await deletePaneRules(page)).toBeGreaterThan(0)
    await expect(deadPanes(page).filter({ visible: true }).first()).toBeVisible()
  })
}

for (const [width, viewport] of Object.entries(WIDTHS)) {
  test(`at a ${width} width, Go to Home sits below the crash card and loads Home anew`, async ({ page }) => {
    await openCrashedPayment(page)
    await page.setViewportSize(viewport)
    await expectTheCard(page)

    const link = page.getByRole('link', { name: 'Go to Home', exact: true })
    // The card is what holds the sentence and Reload: the alert's parent.
    const card = await page.getByRole('alert').locator('xpath=..').boundingBox()
    const action = await link.boundingBox()
    if (card === null || action === null) throw new Error('the card or Go to Home has no box')
    expect(action.y).toBeGreaterThanOrEqual(card.y + card.height)
    expect(Math.abs(action.x + action.width / 2 - (card.x + card.width / 2))).toBeLessThanOrEqual(1)
    expect(action.width).toBeLessThan(card.width)
    expect(action.width).toBeGreaterThanOrEqual(44)
    expect(action.height).toBeGreaterThanOrEqual(44)

    // A full page load drops what was written on the document.
    await page.evaluate(() => {
      document.documentElement.dataset.beforeReload = 'true'
    })
    const loaded = page.waitForEvent('load')
    await link.click()
    await loaded
    await expect(page.locator('html')).not.toHaveAttribute('data-before-reload')
    await expectPath(page, HOME)
    await expect(page.getByRole('heading', { level: 1, name: 'Home', exact: true })).toBeVisible()
  })
}
