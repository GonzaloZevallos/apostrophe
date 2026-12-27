/**
 * The price line of the Products list in a real phone browser: the seller adds a Product on the
 * New product form without touching the Unit (it starts on "Unit"), prices it, and the list reads
 * that price per unit. The Product page is not asserted here. Roles, names, text and URLs only.
 */

import { VARIETIES, VARIETY, VARIETY_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { watchConsole } from './console.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { signUp } from './helpers/seed.js'
import { expectToast } from './helpers/toast.js'
import { expectPath } from './helpers/url.js'

test.use({ viewport: { width: 390, height: 844 } })

test('a seller reads the price of a Product sold by unit, per unit, in the Products list', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUp(page, 'Unidad')
  await page.goto(VARIETY_NEW)
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Alfajor')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())

  await page.goto(VARIETIES)
  const row = page.getByRole('link', { name: /Alfajor/ })
  await row.click()
  await expectPath(page, VARIETY)
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(VARIETIES)
  await expect(row.getByText('$ 1.000 x u', { exact: true })).toBeVisible()
  expect(consoleMessages).toEqual([])
})
