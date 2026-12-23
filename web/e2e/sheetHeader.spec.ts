/**
 * "Encabezado de una Sheet" (`docs/product/shared-controls.md`), measured in a real browser: Close
 * ends where the content below it ends, the title starts where that content starts, and Close keeps
 * its 44 px box inside the screen, clear of the title. Everything is found by role, accessible name
 * or visible text. Each test signs up its own business (ADR-0040).
 */

import type { Locator, Page } from '@playwright/test'
import {
  CUSTOMER,
  CUSTOMERS,
  CUSTOMER_NEW,
  HOME,
  SETTINGS_CUSTOMER_TYPES,
  SETTINGS_PAYMENT_METHODS,
  SETTINGS_WITHDRAWAL_REASONS,
  VARIETIES,
} from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { OWING } from './helpers/paymentMethod.js'
import {
  changeCustomerButton,
  chosenCustomerName,
  fillSaleLine,
  lineDetailSheet,
  newSaleClose,
  newSaleScreen,
  openNewSale,
  saleLineButton,
} from './helpers/sale.js'
import { idAt, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectToast } from './helpers/toast.js'
import { expectPath } from './helpers/url.js'

const PHONE = { width: 390, height: 844 }
const NARROW_PHONE = { width: 320, height: 700 }
const COMPUTER = { width: 1280, height: 800 }

/** One word, so only a rule that breaks inside a word keeps it in the header. */
const LONG_PRODUCT = 'Supercalifragilisticoespialidosoanticonstitucionalmente'

const TOUCH_TARGET = 44
const CLEARANCE = 8

async function createPricedProduct(page: Page, name: string): Promise<void> {
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(name)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: new RegExp(name) }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
}

async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number; right: number }> {
  await expect(locator).toBeVisible()
  const found = await locator.boundingBox()
  if (found === null) throw new Error('no box to measure')
  return { ...found, right: found.x + found.width }
}

function expectWithinOnePixel(actual: number, expected: number, what: string): void {
  expect.soft(Math.abs(actual - expected), `${what}: ${actual} against ${expected}`).toBeLessThanOrEqual(1)
}

/** `left` and `right` are the elements that draw the content's two edges (often one full-width element). */
async function expectHeader(
  page: Page,
  { title, close, left, right }: { title: Locator; close: Locator; left: Locator; right: Locator },
): Promise<void> {
  const titleBox = await box(title)
  const closeBox = await box(close)
  expectWithinOnePixel(closeBox.right, (await box(right)).right, "Close's right edge")
  expectWithinOnePixel(titleBox.x, (await box(left)).x, "the title's left edge")

  const viewport = page.viewportSize()
  if (viewport === null) throw new Error('no viewport')
  expect.soft(closeBox.x, 'Close starts on screen').toBeGreaterThanOrEqual(CLEARANCE)
  expect.soft(closeBox.right, 'Close ends on screen').toBeLessThanOrEqual(viewport.width - CLEARANCE)
  expect.soft(closeBox.y, 'Close is below the top edge').toBeGreaterThanOrEqual(CLEARANCE)
  expect.soft(closeBox.width, "Close's width").toBeGreaterThanOrEqual(TOUCH_TARGET)
  expect.soft(closeBox.height, "Close's height").toBeGreaterThanOrEqual(TOUCH_TARGET)
  expect.soft(closeBox.x - titleBox.right, 'the gap between the title and Close').toBeGreaterThanOrEqual(CLEARANCE)
}

/** Two elements that each fill the content's width agree on both edges, so either one stands for it. */
async function expectSameWidth(one: Locator, other: Locator): Promise<void> {
  const a = await box(one)
  const b = await box(other)
  expectWithinOnePixel(a.x, b.x, 'the content elements start together')
  expectWithinOnePixel(a.right, b.right, 'the content elements end together')
}

test.describe('New sale', () => {
  async function openSale(page: Page, from: 'bar' | 'sidebar'): Promise<void> {
    await signUpNewBusiness(page)
    await createPricedProduct(page, 'Rosa')
    // A product's page draws no New sale entry.
    await page.goto(HOME)
    await openNewSale(page, from)
  }

  test('phone', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openSale(page, 'bar')

    const sheet = newSaleScreen(page)
    const noCustomer = chosenCustomerName(page, 'No customer')
    const change = changeCustomerButton(page)
    // The customer line spans the sheet: its two ends sit the same distance inside it.
    const frame = await box(sheet)
    expectWithinOnePixel((await box(noCustomer)).x - frame.x, frame.right - (await box(change)).right, 'the side margins')

    await expectHeader(page, {
      title: sheet.getByText('New sale', { exact: true }),
      close: newSaleClose(page),
      left: noCustomer,
      right: change,
    })
  })

  test('computer: the register panel', async ({ page }) => {
    await page.setViewportSize(COMPUTER)
    await openSale(page, 'sidebar')

    const panel = newSaleScreen(page)
    const details = panel.getByRole('button', { name: /^Date, shipping and note/ })
    await expectSameWidth(details, panel.getByText('Products you add show up here.'))

    await expectHeader(page, {
      title: panel.getByRole('heading', { name: 'Sale', exact: true }),
      close: newSaleClose(page),
      left: details,
      right: details,
    })
  })
})

for (const [device, viewport] of [['phone', PHONE], ['computer', COMPUTER]] as const) {
  test(`Record payment, ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await signUpNewBusiness(page)
    await createPricedProduct(page, 'Rosa')
    await page.goto(CUSTOMER_NEW)
    await page.getByLabel('Name', { exact: true }).fill('Carla Cobrar')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const customerId = await idAt(page, CUSTOMER)
    await seedSale(page, { customerId, lines: [{ product: 'Rosa', quantity: '5' }], payment: OWING })
    await page.goto(CUSTOMERS)
    await page.getByRole('link', { name: /Carla Cobrar/ }).first().click()
    await expectPath(page, CUSTOMER)
    await page.getByRole('link', { name: 'Record payment' }).click()

    const dialog = page.getByRole('dialog', { name: 'Record payment' })
    const amount = dialog.getByRole('textbox', { name: 'Amount' })
    await expectSameWidth(amount, dialog.getByRole('button', { name: 'Save', exact: true }))

    await expectHeader(page, {
      title: dialog.getByText('Record payment', { exact: true }),
      close: dialog.getByRole('button', { name: 'Close', exact: true }),
      left: amount,
      right: amount,
    })
  })

  test(`Payment method sheet, ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await signUpNewBusiness(page)
    await page.goto(SETTINGS_PAYMENT_METHODS)
    await page.getByRole('button', { name: 'Add method' }).click()

    const form = page.getByRole('form', { name: 'New payment method' })
    const name = form.getByRole('textbox', { name: 'Name' })
    await expectSameWidth(name, form)

    await expectHeader(page, {
      title: form.getByText('New payment method', { exact: true }),
      close: form.getByRole('button', { name: 'Close', exact: true }),
      left: name,
      right: name,
    })
  })

  test(`Customer type sheet, ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await signUpNewBusiness(page)
    await page.goto(SETTINGS_CUSTOMER_TYPES)
    await page.getByRole('button', { name: '+ Customer type' }).click()

    const form = page.getByRole('form', { name: 'New customer type' })
    const name = form.getByRole('textbox', { name: 'Name' })
    await expectSameWidth(name, form)

    await expectHeader(page, {
      title: form.getByText('New customer type', { exact: true }),
      close: form.getByRole('button', { name: 'Close', exact: true }),
      left: name,
      right: name,
    })
  })

  // Opened by its address: on a computer a group opened from a Settings row has no Close.
  test(`Withdrawal reasons page and its Rename sheet, ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await signUpNewBusiness(page)
    await page.goto(SETTINGS_WITHDRAWAL_REASONS)

    const main = page.getByRole('main')
    const add = main.getByRole('button', { name: 'Add reason' })
    await expectSameWidth(add, main.getByRole('list').filter({ has: page.getByRole('button', { name: 'Rename' }) }))
    await expectHeader(page, {
      title: main.getByText('Withdrawal reasons', { exact: true }),
      close: main.getByRole('button', { name: 'Close', exact: true }),
      left: add,
      right: add,
    })

    await page.getByRole('button', { name: 'Rename' }).first().click()
    const name = page.getByRole('textbox', { name: 'Name' })
    await expectSameWidth(name, page.getByRole('button', { name: 'Save', exact: true }))
    await expectHeader(page, {
      title: page.getByText('Rename reason', { exact: true }),
      // The sheet is drawn after the group, so its Close is the last one.
      close: page.getByRole('button', { name: 'Close', exact: true }).last(),
      left: name,
      right: name,
    })
  })
}

for (const [device, viewport] of [['320 px', NARROW_PHONE], ['computer', COMPUTER]] as const) {
  test(`line detail with a long unbroken Product name, ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await signUpNewBusiness(page)
    await createPricedProduct(page, LONG_PRODUCT)
    await page.goto(HOME)
    await openNewSale(page, viewport === COMPUTER ? 'sidebar' : 'bar')
    await fillSaleLine(page, 1, { variety: LONG_PRODUCT, grams: '5' })
    await saleLineButton(page, LONG_PRODUCT).click()

    const sheet = lineDetailSheet(page)
    const quantity = sheet.getByRole('textbox', { name: 'Quantity', exact: true })
    await expectSameWidth(quantity, sheet.getByRole('button', { name: 'Done', exact: true }))

    await expectHeader(page, {
      title: sheet.getByText(LONG_PRODUCT, { exact: true }),
      close: sheet.getByRole('button', { name: 'Close', exact: true }),
      left: quantity,
      right: quantity,
    })
  })
}
