/**
 * The end-to-end run (plan, "Shape"; PRD M1, "no `curl` at any point"): every step
 * a seller needs before the sales task lands, done through the built front alone,
 * against the real backend. One business, accepted from its invitation link, then
 * a customer, a variety and its price (added and deleted), a stock entry (recorded,
 * edited and deleted) and a low-stock threshold (set and turned off — GH-5 PRD,
 * "No curl (6)"), an expense (recorded, edited and deleted), an expense category
 * (added and removed), the business renamed, and a second user joining through a
 * fresh invitation link.
 *
 * `consoleMessages` is asserted empty at the end (plan, "Observability": "the e2e
 * run asserts zero console messages") — nothing personal or technical belongs in the
 * browser console (CODING_STANDARDS.md section 9, in the browser too).
 */

import { ANALYSIS, CUSTOMER, CUSTOMER_NEW, EXPENSES, EXPENSE_CATEGORIES, SETTINGS_BUSINESS, SETTINGS_USERS, STOCK, STOCK_ENTRY, STOCK_ENTRY_NEW, VARIETIES, VARIETY } from '../src/routes.js'
import { expectAnyPath, expectPath } from './helpers/url.js'
import { expectToast } from './helpers/toast.js'
import { expect, test, withToastRecorder } from './fixtures.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { openGastos } from './helpers/openScreens.js'
import { uniqueTag } from './helpers/unique.js'

const PASSWORD = 'correcthorsebattery'
const PHONE = '+5491155550001'

test('a seller does everything the backend offers today, from the front alone', async ({
  page,
  browser,
  workerServer,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  const ownerEmail = `duena-${uniqueTag()}@example.com`
  const businessName = `Flores del Centro ${uniqueTag()}`

  // Accept a new-business invitation.
  await signUpNewBusiness(page, { businessName, email: ownerEmail })
  await expect(page.locator('.encabezado__negocio')).toHaveText(businessName)

  // Add a customer.
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Phone', { exact: true }).fill(PHONE)
  await page.getByLabel('Name', { exact: true }).fill('Marisa Gómez')
  await expectToast(page, 'Customer saved', () => page.getByRole('button', { name: 'Save', exact: true }).click())
  await expectPath(page, CUSTOMER)
  await expect(page.getByText('Customer saved')).toBeVisible()

  // Add a product.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await expectPath(page, VARIETY)

  // Add a price. "Rige desde" already defaults to `me.today` — the business day
  // the backend's clock reports, read through `GET /auth/me` — so it is left as
  // is, never dated from the browser's own UTC clock (plan, "One clock").
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('9000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  await expect(page.getByText(/\$ 9\.000 x g/).first()).toBeVisible()

  // Delete the price entry (the only one): the variety is left with no price.
  await page.getByRole('button', { name: 'Delete this price' }).click();
  await expectToast(page, 'Price deleted', () => page.getByRole('button', { name: 'Yes, delete it' }).click())
  await expect(page.getByText('No price: cannot be sold').first()).toBeVisible()

  // Record a stock entry for Rosa from Variedades ("+ Entrada de stock"), then read it in
  // "All entries" (stock.md).
  await page.goto(STOCK)
  await expect(page.getByText('No stock entries')).toBeVisible()
  await page.goto(VARIETIES)
  await openStockSegment(page); await page.getByRole('link', { name: '+ Stock entry' }).click()
  await expectPath(page, STOCK_ENTRY_NEW)
  await pickStockVariety(page, 'Rosa')
  await (await stockEntryQuantity(page, 'Rosa')).fill('50')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('45000')
  await expect(page.getByText('It comes to $ 900 per gram')).toBeVisible()
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())
  await expectAnyPath(page, [VARIETIES, VARIETY])
  await page.goto(STOCK)
  await expect(page.getByText('Purchase · 50 g')).toBeVisible()

  // Edit it: editing confirms before saving (stock.md).
  await page.getByRole('link', { name: 'Edit' }).click()
  await expectPath(page, STOCK_ENTRY)
  await expect(await stockEntryQuantity(page, 'Rosa')).toHaveValue('50')
  await (await stockEntryQuantity(page, 'Rosa')).fill('60')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Save the changes?')).toBeVisible()
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Yes, save' }).click())
  await expectPath(page, STOCK)
  await expect(page.getByText('Purchase · 60 g')).toBeVisible()

  // Delete it: confirmed first, naming the date, product and grams ("Antes de borrar").
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('Before deleting')).toBeVisible()
  await expectToast(page, 'Entry deleted', () => page.getByRole('button', { name: 'Yes, delete it' }).click())
  await expectPath(page, STOCK)
  await expect(page.getByText('Purchase · 60 g')).toHaveCount(0)

  // Rosa's page: set the low-stock warning through its form (turning it on only opens the
  // form), then turn it off (saved at once).
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: /Rosa/ }).click()
  await expect(page.getByText('Warning off')).toBeVisible()
  await page.getByRole('switch', { name: 'Warn when running low' }).click()
  await page.getByLabel('Warn when below', { exact: true }).fill('15')
  await expectToast(page, 'Warning saved', () => page.getByRole('button', { name: 'Save the warning' }).click())
  await expect(page.getByText('Warn me below 15 g')).toBeVisible()
  await page.getByRole('switch', { name: 'Warn when running low' }).click()
  await expect(page.getByText('Warning off')).toBeVisible()

  // Record an expense, with a category created inline.
  await openGastos(page)
  await page.getByRole('link', { name: 'Add expense' }).click()
  await page.getByRole('button', { name: 'Create a new category' }).click()
  await page.getByLabel('New category name', { exact: true }).fill('Flete')
  await page.getByRole('button', { name: 'Create category' }).click()
  await page.getByLabel('Amount', { exact: true }).fill('4500')
  await page.getByLabel('Details (optional)', { exact: true }).fill('Flete al mercado')
  await expectToast(page, 'Expense saved', () => page.getByRole('button', { name: /^Save expense/ }).click())
  await expect(page.getByText('Flete al mercado')).toBeVisible()

  // Edit it.
  await page.getByText('Flete al mercado').click()
  await page.getByLabel('Details (optional)', { exact: true }).fill('Flete al mercado central')
  await page.getByRole('button', { name: /^Save expense/ }).click()
  // A second "Expense saved" on the same list, the first maybe still showing: not detectable, so the row is asserted.
  await expect(page.getByText('Flete al mercado central')).toBeVisible()

  // Delete it.
  await page.getByText('Flete al mercado central').click()
  await page.getByRole('button', { name: 'Delete expense' }).click()
  await expectToast(page, 'Expense deleted', () => page.getByRole('button', { name: 'Yes, delete it' }).click())
  await expect(page.getByText('Flete al mercado central')).toHaveCount(0)

  // Move between months: the month lives in the URL, one step back and one forward.
  await page.getByRole('button', { name: 'Previous month' }).click()
  await expectPath(page, EXPENSES, /\?month=\d{4}-\d{2}/)
  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page.getByText('You spent this month')).toBeVisible()

  await page.goto(`${EXPENSES}?month=2026-01`)
  await expectPath(page, EXPENSES, '?month=2026-01')
  await expect(page.getByText('You spent this month')).toBeVisible()
  await expect(page.getByText('January 2026', { exact: true })).toBeVisible()
  await page.reload()
  await expectPath(page, EXPENSES, '?month=2026-01')
  await expect(page.getByText('You spent this month')).toBeVisible()
  await expect(page.getByText('January 2026', { exact: true })).toBeVisible()
  await page.goto(ANALYSIS)
  await expectPath(page, ANALYSIS)
  await expect(
    page.getByText('There is nothing to analyze yet.'),
  ).toBeVisible()
  await page.reload()
  await expectPath(page, ANALYSIS)
  await expect(
    page.getByText('There is nothing to analyze yet.'),
  ).toBeVisible()

  // Add and remove an expense category. "Growing supplies", "Packaging",
  // "Shipping and transport" and "Other" are the four the business starts with
  // (`app/expenses/domain/category.py`'s `DEFAULT_CATEGORY_NAMES`), so this one
  // uses a name of its own.
  await page.goto(EXPENSE_CATEGORIES)
  await page.getByRole('button', { name: 'Category', exact: true }).click(); await page.getByLabel('New category', { exact: true }).fill('Delivery en bici')
  await page.getByRole('button', { name: '+ Category' }).click()
  await expect(page.getByText('Category saved')).toBeVisible()
  const newRow = page.locator('.fila', { hasText: 'Delivery en bici' })
  await newRow.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Yes, delete it' }).click()
  await expect(page.getByText('Category deleted')).toBeVisible()
  await expect(page.getByText('Delivery en bici')).toHaveCount(0)

  // Rename the business.
  await page.goto(SETTINGS_BUSINESS)
  const renamedTo = `${businessName} Renombrado`
  await page.getByLabel('Business name', { exact: true }).fill(renamedTo)
  await expectToast(page, 'Saved', () => page.getByRole('button', { name: 'Save' }).click())
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  // Create a join link and accept it as a second user, from a separate browser
  // context (its own cookie jar — a second device).
  await page.goto(SETTINGS_USERS)
  await page.getByRole('button', { name: 'Invite a partner' }).click()
  await expect(page.locator('.usuarios__link')).toHaveText(/^https?:\/\//)
  const inviteUrl = await page.locator('.usuarios__link').textContent()
  if (inviteUrl === null || inviteUrl === '') throw new Error('no invitation link shown')

  const partnerContext = await withToastRecorder(browser.newContext({ baseURL: workerServer.url }))
  const partnerPage = await partnerContext.newPage()
  watchConsole(partnerPage, consoleMessages)
  await partnerPage.goto(inviteUrl)
  await expect(partnerPage.locator('.invitacion__titulo')).toHaveText(renamedTo)
  await partnerPage.getByLabel('Email address', { exact: true }).fill(`socio-${uniqueTag()}@example.com`)
  await partnerPage.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await partnerPage.getByRole('button', { name: `Join ${renamedTo}` }).click()
  await expect(partnerPage.locator('.encabezado__negocio')).toHaveText(renamedTo)
  await partnerContext.close()

  expect(consoleMessages).toEqual([])
})

import { pickStockVariety } from './helpers/stockVariety.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { openStockSegment } from './helpers/stockSegment.js'
import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './helpers/labels.js'
import { pickGram } from './helpers/soldBy.js'
