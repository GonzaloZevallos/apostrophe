/**
 * The Edit product sheet on a phone (ADR-0062): its action sits at the bottom of the
 * sheet within the bottom inset, and the page behind stays locked while the sheet or its
 * leave confirmation is on screen, with the scroll position where it was. A direct address to
 * New product opens it over Varieties. Roles, names, text and URLs only.
 */

import type { Locator } from '@playwright/test'
import { SALES, SETTINGS_PRICES, STOCK_ENTRY_NEW, VARIETIES, VARIETY_NEW, VARIETY, pathTo } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './helpers/labels.js'
import { fillSaleLine, openNewSale, payInFull, saveSale } from './helpers/sale.js'
import { seedRecords, signUp } from './helpers/seed.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { pickStockVariety } from './helpers/stockVariety.js'
import { expectToast } from './helpers/toast.js'
import { pickGram } from './helpers/soldBy.js'

test.use({ viewport: { width: 390, height: 844 } })

test('a direct address to New product opens the sheet over Products, focus on the name', async ({ page }) => {
  await signUp(page, 'sheet-open')
  await page.goto(VARIETY_NEW)

  const dialog = page.getByRole('dialog', { name: 'New product' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: /^Name/ })).toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCount(1)
  await expect(page.locator('.behind-pane')).toHaveAttribute('inert', '')
})

test('the rename sheet keeps its action at the bottom, and the page stays locked until the sheet and its question are gone', async ({
  page,
}) => {
  await signUp(page, 'sheet-edit')
  const records = await seedRecords(page, 'Carla Cobrar')
  await page.goto(pathTo(VARIETY, { id: records.variety }))
  // A short window makes the page scroll; scroll it to the bottom first, so "where it was" is a
  // real, non-zero position. The opener is clicked without scrolling it into view.
  await expect(page.getByRole('button', { name: 'Edit product' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 480 })
  // Under load the page can still be filling in (its height shrinks when the placeholders give
  // way to the loaded rows, which clamps scrollY): scroll until the position holds still at the
  // bottom of the page, and only then take it as the starting point.
  await page.waitForLoadState('networkidle')
  await expect
    .poll(async () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        return Math.round(window.scrollY) === Math.round(document.documentElement.scrollHeight - window.innerHeight)
      }),
    )
    .toBe(true)
  const startedAt = await page.evaluate(() => window.scrollY)
  expect(startedAt).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Edit product' }).dispatchEvent('click')

  const dialog = page.getByRole('dialog', { name: 'Edit product' })
  await expect(dialog).toBeVisible()
  const save = dialog.getByRole('button', { name: 'Save', exact: true })
  await expect(save).toBeInViewport()
  // `.sheet__actions` ends at the sheet's bottom: its own padding (a spacing step plus
  // `--inset-abajo`) is all that lies between the action and that edge.
  const padding = await page
    .locator('.sheet__actions')
    .evaluate((element) => parseFloat(getComputedStyle(element).paddingBottom))
  const sheet = await page.locator('.sheet').boundingBox()
  const box = await save.boundingBox()
  if (sheet === null || box === null) throw new Error('no box')
  expect(Math.abs(sheet.y + sheet.height - (box.y + box.height) - padding)).toBeLessThanOrEqual(1)

  const locked = () => page.evaluate(() => getComputedStyle(document.documentElement).overflow === 'hidden')
  const scrollY = () => page.evaluate(() => window.scrollY)
  const before = await scrollY()
  expect(before).toBe(startedAt)
  expect(await locked()).toBe(true)

  // Something typed, then Close: the question is on screen over the sheet.
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Renamed')
  await dialog.getByRole('button', { name: 'Close' }).click()
  const question = page.getByRole('alertdialog', { name: 'Discard the change?' })
  await expect(question).toBeVisible()
  expect(await locked()).toBe(true)

  // The question goes first (keep typing): the sheet is still there and the page still locked.
  await question.getByRole('button', { name: 'No, keep typing' }).click()
  await expect(question).toBeHidden()
  await expect(dialog).toBeVisible()
  expect(await locked()).toBe(true)

  // Then both go (discard): only now the page is free, where it was.
  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('alertdialog', { name: 'Discard the change?' }).getByRole('button', { name: 'Yes, discard it' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(locked).toBe(false)
  expect(Math.abs((await scrollY()) - before)).toBeLessThanOrEqual(2)
})

test('Back closes the rename sheet first and leaves the product page where it was', async ({ page }) => {
  await signUp(page, 'sheet-back')
  const records = await seedRecords(page, 'Carla Cobrar')
  const address = pathTo(VARIETY, { id: records.variety })
  await page.goto(address)
  await page.getByRole('button', { name: 'Edit product' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit product' })
  await expect(dialog).toBeVisible()

  await page.goBack()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`${address}$`))
  await expect(page.getByRole('button', { name: 'Edit product' })).toBeVisible()
})

test('a product changed to "Unit" is priced, stocked and sold by the unit', async ({ page }) => {
  await signUp(page, 'sold-by')
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Maceta')
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Maceta/ }).click()

  await page.getByRole('button', { name: 'Edit product' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit product' })
  const options = dialog.getByRole('radiogroup', { name: 'Sold by' }).getByRole('radio')
  await expect(options).toHaveCount(7)
  for (const option of await options.all()) {
    const box = await option.boundingBox()
    if (box === null) throw new Error('no box')
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
  }
  await dialog.getByRole('radio', { name: 'Unit', exact: true }).click()
  await expectToast(page, 'Product saved', () => dialog.getByRole('button', { name: 'Save', exact: true }).click())
  await expect(page.getByText('Sold by: Unit')).toBeVisible()

  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(STOCK_ENTRY_NEW)
  await pickStockVariety(page, 'Maceta')
  await (await stockEntryQuantity(page, 'Maceta')).fill('10')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('5000')
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())

  await page.goto(VARIETIES)
  await openNewSale(page, 'bar')
  await fillSaleLine(page, 1, { variety: 'Maceta', grams: '3' })
  await payInFull(page, 'Cash')
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  await saveSale(page)
  await expect(page.getByText('Sale to No customer saved')).toBeVisible()

  await page.goto(SALES)
  await page.getByRole('link', { name: /Maceta/ }).first().click()
  await expect(page.getByRole('region', { name: 'Detail' }).getByRole('listitem').filter({ hasText: 'Maceta' })).toContainText('3 u')
})

test('a product created sold by "Unit" is priced in units without opening "Edit product"', async ({ page }) => {
  await signUp(page, 'created-by-unit')
  await page.goto(SETTINGS_PRICES)
  await page.getByRole('switch', { name: 'Bulk price' }).click()
  await expectToast(page, 'Prices saved', () => page.getByRole('button', { name: 'Save the prices' }).click())
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()

  const soldBy = page.getByRole('dialog', { name: 'New product' }).getByRole('radiogroup', { name: 'Sold by' })
  await expect(soldBy.getByRole('radio', { name: 'Unit', exact: true })).toBeChecked()
  const options = soldBy.getByRole('radio')
  await expect(options).toHaveCount(7)
  for (const option of await options.all()) {
    const box = await option.boundingBox()
    if (box === null) throw new Error('no box')
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
  }
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Maceta')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Maceta/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()

  await expect(page.getByText('Per unit, in whole pesos')).toBeVisible()
  await expect(page.getByText('From how many units it applies')).toBeVisible()
  await page.getByLabel(/^List price/).fill('1000')
  await page.getByLabel(/^Bulk price/).fill('900')
  await page.getByLabel(/^Minimum in u/).fill('10')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
})

test('a refused Product description is in view between the sheet header and the pinned button', async ({ page }) => {
  await signUp(page, 'sheet-description')
  const records = await seedRecords(page, 'Carla Cobrar')
  await page.goto(pathTo(VARIETY, { id: records.variety }))
  const opener = page.getByRole('button', { name: 'Edit catalog' })
  await expect(opener).toBeVisible()
  // Before the form opens: a later resize could move the sheet on its own.
  await page.setViewportSize({ width: 390, height: 480 })
  await opener.click()

  // The dialog is the sheet's scrolling body.
  const dialog = page.getByRole('dialog', { name: 'In the catalog' })
  const description = dialog.getByRole('textbox', { name: 'Description' })
  await description.fill('a'.repeat(501))

  const save = dialog.getByRole('button', { name: 'Save the catalog' })
  // The pinned row holds the button; the sticky header holds "Close" in its own wrapper.
  const actions = save.locator('..')
  const header = dialog.getByRole('button', { name: 'Close' }).locator('../..')
  const top = (element: Element) => element.getBoundingClientRect().top
  const bottom = (element: Element) => element.getBoundingClientRect().bottom

  await dialog.evaluate((element) => {
    element.scrollTop = 0
  })
  // Without this the refusal could show up in view with nothing scrolled, and prove nothing.
  expect(await description.evaluate(bottom)).toBeGreaterThan(await actions.evaluate(top))
  await save.click()

  const refusal = dialog.getByRole('alert')
  await expect(refusal).toHaveText('The description is too long')
  await expect
    .poll(async () => (await refusal.evaluate(bottom)) - (await actions.evaluate(top)))
    .toBeLessThanOrEqual(1)
  await expect
    .poll(async () => (await refusal.evaluate(top)) - (await header.evaluate(bottom)))
    .toBeGreaterThanOrEqual(-1)
})

test('the "In the catalog" form draws the accent line on what is focused and paper beside its pinned rows', async ({ page }) => {
  await signUp(page, 'sheet-focus')
  const records = await seedRecords(page, 'Carla Cobrar')
  await page.goto(pathTo(VARIETY, { id: records.variety }))
  await page.getByRole('button', { name: 'Edit catalog' }).click()

  const dialog = page.getByRole('dialog', { name: 'In the catalog' })
  const close = dialog.getByRole('button', { name: 'Close' })
  const save = dialog.getByRole('button', { name: 'Save the catalog' })
  const fields = ['Emoji', '% indica', 'Aroma/flavor', 'Description'].map((name) => dialog.getByRole('textbox', { name }))

  const colorOf = (token: string) =>
    page.evaluate((name) => {
      const probe = document.body.appendChild(document.createElement('div'))
      probe.style.color = `var(${name})`
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }, token)
  const accent = await colorOf('--acento')
  const line = `solid 2px ${accent}`
  const outlineOf = (control: Locator) =>
    control.evaluate((element) => {
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(element)
      return `${outlineStyle} ${outlineWidth} ${outlineColor}`
    })

  // Reached by Tab, as a button draws its line only for the keyboard: from "Close", one Tab per control.
  await close.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  for (const control of [close, dialog.getByRole('switch', { name: 'Show in the catalog' }), ...fields, save]) {
    await expect(control).toBeFocused()
    expect(await outlineOf(control)).toBe(line)
    await page.keyboard.press('Tab')
  }

  const paper = await colorOf('--papel')
  for (const row of [close.locator('../..'), save.locator('..')]) {
    const shadow = await row.evaluate((element) => getComputedStyle(element).boxShadow)
    expect(shadow.split(paper)).toHaveLength(3)
  }

  // The fields' line is not the phone's alone. On a computer the form is in the page, in no dialog.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(dialog).toBeHidden()
  for (const name of ['Emoji', '% indica', 'Aroma/flavor', 'Description']) {
    const field = page.getByRole('textbox', { name })
    await field.focus()
    expect(await outlineOf(field)).toBe(line)
  }
})

// On a computer the form is drawn near the top of the page, far above the icon that opens it.
test('on a computer the "In the catalog" form opens in view, and Close gives back the place', async ({ page }) => {
  await signUp(page, 'sheet-computer')
  const records = await seedRecords(page, 'Carla Cobrar')
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto(pathTo(VARIETY, { id: records.variety }))
  const opener = page.getByRole('button', { name: 'Edit catalog' })
  await expect(opener).toBeVisible()
  await page.waitForLoadState('networkidle')

  // The icon at the top of the window: the form's place is then wholly above it.
  await opener.evaluate((element) => element.scrollIntoView({ block: 'start' }))
  const place = await page.evaluate(() => window.scrollY)
  expect(place).toBeGreaterThan(0)
  await opener.click()

  const close = page.getByRole('button', { name: 'Close' })
  await expect(close).toBeInViewport({ ratio: 0.95 })
  await expect(page.getByRole('button', { name: 'Save the catalog' })).toBeInViewport({ ratio: 0.95 })

  await close.click()
  await expect(close).toBeHidden()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place)
  await expect(opener).toBeInViewport()

  // Leaving for another screen with the form open: that screen starts at its top. A short window
  // makes it long enough to show a page moved to the old place.
  await opener.click()
  await expect(close).toBeInViewport({ ratio: 0.95 })
  await page.setViewportSize({ width: 1024, height: 320 })
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(close).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThan(0)
  // Longer than the quiet period a requested move waits for.
  await page.waitForTimeout(800)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})
