/**
 * The Bulk minimum is reached by the whole Sale, in the browser against the real backend: 5 g of
 * one Product and 5 g of another, each with a minimum of 10, both show the bulk price in the
 * routed New sale and the saved Sale's detail shows the same figures. The preview is read only
 * after the form stops being busy (`aria-busy`), never during a load.
 */

import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { SALE_NEW, SETTINGS_PRICES, VARIETIES } from '../src/routes.js'
import { expectToast } from './helpers/toast.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { fillSaleLine } from './helpers/sale.js'
import { uniqueTag } from './helpers/unique.js'
import type { Page } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 } })

async function addPricedVariety(page: Page, name: string): Promise<void> {
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(name)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: new RegExp(name) }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('14000')
  await page.getByLabel(/^Bulk price/).fill('13000')
  await page.getByLabel(/^Minimum in grams/).fill('10')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
}

test('5 g of one product and 5 g of another reach the bulk minimum together, shown and saved', async ({ page }) => {
  await signUpNewBusiness(page, {
    businessName: `Vivero Mayor ${uniqueTag()}`,
    email: `duena-mayor-${uniqueTag()}@example.com`,
  })

  await page.goto(SETTINGS_PRICES)
  await page.getByRole('switch', { name: 'Bulk price' }).click()
  await expectToast(page, 'Prices saved', () => page.getByRole('button', { name: 'Save the prices' }).click())

  await addPricedVariety(page, 'Jazmín')
  await addPricedVariety(page, 'Lirio')

  await page.goto(SALE_NEW)
  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '5' })
  await fillSaleLine(page, 2, { variety: 'Lirio', grams: '5' })
  await page.getByRole('radio', { name: 'Paid' }).check()
  await choosePaymentMethod(page, 'Cash')

  // The figures are read once nothing is loading.
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  const first = page.getByRole('button', { name: /^Line 1: Jazmín/ })
  await expect(first.getByText('$ 13.000 x g', { exact: true })).toBeVisible()
  await expect(first.getByText('bulk', { exact: true })).toBeVisible()
  await expect(page.getByText('$ 13.000 x g', { exact: true })).toHaveCount(2)
  await expect(page.getByText('bulk', { exact: true })).toHaveCount(2)
  await expect(page.getByText('$ 130.000', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Save sale' }).click()
  await expect(page.getByText('Sale saved')).toBeVisible()

  const detail = page.getByRole('region', { name: 'Detail' }).getByRole('listitem')
  for (const name of ['Jazmín', 'Lirio']) {
    const row = detail.filter({ hasText: name })
    await expect(row).toContainText('$ 13.000')
    await expect(row).toContainText('$ 65.000')
  }
  await expect(page.getByText('$ 130.000', { exact: true })).toBeVisible()
})
