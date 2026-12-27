/**
 * Ventas and a sale's detail on the phone (GH-78, subtask "ventas-and-detail"), in a real
 * browser against the real front: layout cannot be read from jsdom. At 320 and 430 px and at
 * 130 % text (the same widths divided by 1.3, which is what the browser's text zoom does to the
 * CSS viewport), the period tabs sit in two or four equal columns (never three), are at least
 * 44 px tall and are not clipped; Fechas' date inputs are at least 16 px, 44 px tall and inside
 * the screen; the detail's "Void" and its dialog's buttons are at least 44 px tall; and
 * nothing overflows the page sideways. On a computer the tabs keep the plain list.
 */

import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { paidInCash } from './helpers/paymentMethod.js'
import { SALES, VARIETIES } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import type { Locator, Page } from '@playwright/test'
import { signUpNewBusiness } from './helpers/signup.js'
import { setPriceDate } from './helpers/priceDate.js'
import { uniqueTag } from './helpers/unique.js'

const TOUCH_TARGET = 44
const MIN_INPUT_FONT = 16

const PHONES = [
  { name: '320', width: 320, height: 700 },
  { name: '430', width: 430, height: 900 },
  { name: '320 at 130 %', width: 246, height: 700 },
  { name: '430 at 130 %', width: 331, height: 900 },
]

async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox()
  if (found === null) throw new Error('element has no box')
  return found
}

async function expectNoSidewaysOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

async function expectInsideTheScreen(page: Page, locator: Locator): Promise<void> {
  const found = await box(locator)
  const width = page.viewportSize()?.width ?? 0
  expect(found.x).toBeGreaterThanOrEqual(0)
  expect(found.x + found.width).toBeLessThanOrEqual(width)
}

test('Ventas and a sale detail fit, and are thumb-sized, at 320, 430 and 130 % on the phone', async ({
  page,
}) => {
  await signUpNewBusiness(page, { businessName: `Vivero Telefono ${uniqueTag()}`, email: `duena-telefono-${uniqueTag()}@example.com` })

  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Jazmín')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Jazmín/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await setPriceDate(page, '2000-01-01')
  await page.getByLabel(/^List price/).fill('500')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(SALES)
  // The backend's own business day, as the app shows it: the spec reads no clock.
  const me: { today: string } = await (await page.request.get('/auth/me')).json()
  const today = me.today
  const varieties: { id: number; name: string }[] = await (
    await page.request.get(`/api/products?on=${today}`)
  ).json()
  const jazmin = varieties.find((variety) => variety.name === 'Jazmín')
  if (jazmin === undefined) throw new Error('Jazmín missing from GET /api/products?on=')
  const saved = await page.request.post('/sales', {
    headers: FRONT_HEADER,
    data: {
      date: today,
      customer_id: null,
      shipping_charged: 0,
      note: null,
      payment: await paidInCash(page),
      lines: [{ product_id: jazmin.id, quantity: '10', gift: false, special_price: null }],
    },
  })
  expect(saved.ok()).toBe(true)

  for (const phone of PHONES) {
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await page.goto(SALES)
    const tabs = page.getByRole('group', { name: 'Period' })
    await expect(tabs.getByRole('button')).toHaveCount(4)

    const columns = await tabs
      .locator('.pestanas__celdas')
      .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length)
    expect([2, 4], `${phone.name}: tab columns`).toContain(columns)

    for (const tab of await tabs.getByRole('button').all()) {
      const found = await box(tab)
      expect(found.height, `${phone.name}: tab height`).toBeGreaterThanOrEqual(TOUCH_TARGET)
      const clipped = await tab.evaluate((element) => element.scrollWidth > element.clientWidth)
      expect(clipped, `${phone.name}: tab clipped`).toBe(false)
      await expectInsideTheScreen(page, tab)
    }
    await expectNoSidewaysOverflow(page)

    await tabs.getByRole('button', { name: 'Dates' }).click()
    for (const label of ['From', 'To']) {
      const input = page.getByLabel(label, { exact: true })
      const found = await box(input)
      expect(found.height, `${phone.name}: ${label} height`).toBeGreaterThanOrEqual(TOUCH_TARGET)
      const fontSize = await input.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
      expect(fontSize, `${phone.name}: ${label} font`).toBeGreaterThanOrEqual(MIN_INPUT_FONT)
      await expectInsideTheScreen(page, input)
    }
    await expectNoSidewaysOverflow(page)

    await tabs.getByRole('button', { name: 'Today' }).click()
    await page.locator('.sale-card').first().click()
    await expect(page.getByRole('button', { name: 'Void' })).toBeVisible()
    await expectNoSidewaysOverflow(page)
    const borrar = await box(page.getByRole('button', { name: 'Void' }))
    expect(borrar.height, `${phone.name}: Void`).toBeGreaterThanOrEqual(TOUCH_TARGET)

    await page.getByRole('button', { name: 'Void' }).click()
    for (const name of ['Yes, void', 'No, keep it']) {
      const found = await box(page.getByRole('button', { name }))
      expect(found.height, `${phone.name}: ${name}`).toBeGreaterThanOrEqual(TOUCH_TARGET)
    }
    await page.getByRole('button', { name: 'No, keep it' }).click()
  }

  // The computer keeps the plain tab list, never the phone's grid.
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(SALES)
  await expect(page.getByRole('group', { name: 'Period' }).getByRole('button')).toHaveCount(4)
  await expect(page.locator('.pestanas__celdas')).toHaveCount(0)
})

const LONG_NAME = 'Larguísimo'.repeat(6)

test('a 60-character Product name wraps in full on the Sales card, never cut, at 320 and 130 % text', async ({
  page,
}) => {
  await signUpNewBusiness(page, { businessName: `Vivero Largo ${uniqueTag()}`, email: `duena-largo-${uniqueTag()}@example.com` })

  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(LONG_NAME)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: new RegExp(LONG_NAME) }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await setPriceDate(page, '2000-01-01')
  await page.getByLabel(/^List price/).fill('500')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  const me: { today: string } = await (await page.request.get('/auth/me')).json()
  const products: { id: number; name: string }[] = await (await page.request.get(`/api/products?on=${me.today}`)).json()
  const product = products.find((candidate) => candidate.name === LONG_NAME)
  if (product === undefined) throw new Error('the long-named Product is missing from GET /api/products?on=')
  const saved = await page.request.post('/sales', {
    headers: FRONT_HEADER,
    data: {
      date: me.today,
      customer_id: null,
      shipping_charged: 0,
      note: null,
      payment: await paidInCash(page),
      lines: [{ product_id: product.id, quantity: '1', gift: false, special_price: null }],
    },
  })
  expect(saved.ok()).toBe(true)

  for (const phone of [
    { name: '320', width: 320, height: 700 },
    { name: '320 at 130 %', width: 246, height: 700 },
  ]) {
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await page.goto(SALES)
    const card = page.locator('.sale-card', { hasText: LONG_NAME })
    const items = card.locator('.sale-card__items')
    const name = card.locator('.sale-card__item-name')
    await expect(name).toBeVisible()

    const style = await name.evaluate((element) => {
      const computed = getComputedStyle(element)
      return { textOverflow: computed.textOverflow, overflowX: computed.overflowX }
    })
    expect(style.textOverflow, `${phone.name}: no ellipsis`).not.toBe('ellipsis')
    expect(style.overflowX, `${phone.name}: no hidden overflow`).not.toBe('hidden')

    const inside = await name.evaluate((element) => {
      const holder = element.closest('.sale-card__items')?.getBoundingClientRect()
      if (holder === undefined) return false
      return Array.from(element.getClientRects()).every(
        (rect) => rect.left >= holder.left - 1 && rect.right <= holder.right + 1,
      )
    })
    expect(inside, `${phone.name}: every line of the name is inside the items box`).toBe(true)

    const clipped = await items.evaluate((element) => element.scrollWidth > element.clientWidth)
    expect(clipped, `${phone.name}: items box clipped`).toBe(false)
    expect((await name.textContent())?.length, `${phone.name}: the whole name`).toBe(60)

    // One rect per text node, so the piece is whole when every rect sits on the same line.
    const lines = await card
      .locator('.sale-card__item-quantity')
      .evaluate((element) => new Set(Array.from(element.getClientRects(), (rect) => Math.round(rect.top))).size)
    expect(lines, `${phone.name}: the quantity is one piece on one line`).toBe(1)
    await expectNoSidewaysOverflow(page)
  }
})
