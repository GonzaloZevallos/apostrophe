/// <reference lib="dom" />
/**
 * The Onboarding's own end-to-end runs (GH-86, "Metrics"), from a phone viewport, through the
 * built front and the real backend: a full run from accepting a new-business invitation to
 * Nueva venta opened from "Done" (its duration is not measured, docs/adr/0038); a resume by opening /onboarding; a
 * value saved in step 3 reading the same in Configuración; and, at the end of each, the
 * browser holding only the theme.
 */

import { expect, test } from './fixtures.js'
import { watchConsole } from './console.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectOnlyTheThemeStored } from './helpers/storage.js'
import { fillSaleLine, openNewSale, payInFull, saveSale } from './helpers/sale.js'
import { expectPath } from './helpers/url.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { HOME, ONBOARDING, ONBOARDING_STOCK, SALE_NEW, SETTINGS_CATALOG_MESSAGE } from '../src/routes.js'

test.use({ isMobile: true, hasTouch: true, viewport: { width: 375, height: 812 } })

async function priceAVariety(page: import('@playwright/test').Page, name: string): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Add your first product' })).toBeVisible()
  await page.getByLabel(/^Name/).fill(name)
  await page.getByLabel(/^List price/).fill('9000')
  await page.getByRole('button', { name: 'Save the product' }).click()
}

test('a new business goes from the invitation to Nueva venta from "Done"', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  await signUpNewBusiness(page, { stayInOnboarding: true })
  await expect(page).toHaveURL(/\/onboarding\/variety$/)
  await priceAVariety(page, 'Rosa')

  await expect(page.getByRole('heading', { name: 'Add what you have today' })).toBeVisible()
  await expect(page.getByText('Rosa', { exact: true })).toBeVisible()
  await (await stockEntryQuantity(page, 'Rosa')).fill('500')
  // The intro slot holds all seven Units' lines in one cell; only the Product's Unit is visible.
  await expect(page.getByText(/^Tell us how many .* you have right now\.$/).filter({ visible: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Save the entry' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: 'How your catalog looks' })).toBeVisible()
  await page.getByRole('button', { name: 'Leave as is' }).click()
  await expect(page.getByRole('heading', { name: 'Connect your Telegram bot' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Send the link to your partner' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Expense categories' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: 'Done' })).toBeVisible()
  await expect(page.getByText('Done · 1 product', { exact: true })).toHaveCount(1)
  await expect(page.getByText('Done · 1 entry', { exact: true })).toHaveCount(1)
  await openNewSale(page, 'onboardingDone')
  await expectPath(page, SALE_NEW)

  // The first sale lands on Home with the toast; Back does not return to Done.
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
  await payInFull(page, 'Cash')
  await saveSale(page)
  await expectPath(page, HOME)
  await expect(page.getByText('Sale to No customer saved')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Done' })).toHaveCount(0)
  await expectOnlyTheThemeStored(page)
  expect(consoleMessages).toEqual([])
})

test('leaving after step 1 keeps it, and opening /onboarding resumes at step 2', async ({ page }) => {
  await signUpNewBusiness(page, { stayInOnboarding: true })
  await priceAVariety(page, 'Lirio')
  await expect(page.getByRole('heading', { name: 'Add what you have today' })).toBeVisible()

  await page.getByRole('button', { name: 'Close' }).click()
  await expectPath(page, HOME)
  await page.goto(ONBOARDING)
  await expectPath(page, ONBOARDING_STOCK)
  await expect(page.getByRole('heading', { name: 'Add what you have today' })).toBeVisible()
  await expect(page.getByText('Step 2 of 6')).toBeVisible()
  await expectOnlyTheThemeStored(page)
})

test('the catalog message saved in step 3 reads the same in Configuración', async ({ page }) => {
  await signUpNewBusiness(page, { stayInOnboarding: true })
  await priceAVariety(page, 'Jazmín')
  await expect(page.getByRole('heading', { name: 'Add what you have today' })).toBeVisible()
  await expect(page.getByText('Jazmín', { exact: true })).toBeVisible()
  await (await stockEntryQuantity(page, 'Jazmín')).fill('300')
  await page.getByRole('button', { name: 'Save the entry' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: 'How your catalog looks' })).toBeVisible()
  await page.getByLabel('Header', { exact: true }).fill('🌸 Catálogo de Jazmín 🌸')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Connect your Telegram bot' })).toBeVisible()

  await page.goto(SETTINGS_CATALOG_MESSAGE)
  await expect(page.getByLabel('Header', { exact: true })).toHaveValue('🌸 Catálogo de Jazmín 🌸')
})
