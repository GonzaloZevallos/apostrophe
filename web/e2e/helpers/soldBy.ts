/**
 * "Sold by" on New product, which starts on "Unit": a spec that needs a Product in grams picks
 * "Gram" here before it adds the Product (`docs/product/product-unit.md`).
 */

import type { Page } from '@playwright/test'

export async function pickGram(page: Page): Promise<void> {
  await page.getByRole('radiogroup', { name: 'Sold by' }).getByRole('radio', { name: 'Gram', exact: true }).click()
}
