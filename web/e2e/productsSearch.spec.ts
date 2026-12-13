/**
 * The Products search in a real phone browser: from /varieties the seller taps "Search products",
 * types three letters of a Product and taps its row, and that Product's page opens. No scrolling.
 * Roles, names, text and URLs only.
 */

import { VARIETIES, VARIETY, VARIETY_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { watchConsole } from './console.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { seedRecords, signUp } from './helpers/seed.js'
import { expectToast } from './helpers/toast.js'
import { expectPath } from './helpers/url.js'

test.use({ viewport: { width: 390, height: 844 } })

test('a seller finds a Product by three letters of its name and opens its page', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUp(page, 'Busqueda')
  await seedRecords(page, 'Carla Busqueda')
  await page.goto(VARIETY_NEW)
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Jazmín')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())

  await page.goto(VARIETIES)
  await expect(page.getByRole('link', { name: /Jazmín/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Rosa/ })).toBeVisible()

  await page.getByRole('searchbox', { name: 'Search products' }).click()
  await page.keyboard.type('ros')

  const row = page.getByRole('link', { name: /Rosa/ })
  await expect(page.getByRole('link', { name: /Jazmín/ })).toHaveCount(0)
  await expect(row).toHaveCount(1)
  await row.click()

  await expectPath(page, VARIETY)
  await expect(page.getByRole('heading', { level: 1, name: 'Rosa' })).toBeVisible()
  expect(consoleMessages).toEqual([])
})
