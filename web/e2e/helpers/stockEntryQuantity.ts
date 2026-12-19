/**
 * The Stock entry form's quantity field. It reads `product` for real: the Product has to be shown
 * on the form before the field is handed back, so no spec fills the quantity before the Product is
 * chosen. The field is named `Quantity of {product} in {unit plural}` only once its Product is chosen
 * and its Unit is known (D-69509906): the locator matches that name by its Product, and the "Grams"
 * label is never put back.
 */

import type { Locator, Page } from '@playwright/test'
import { expect } from '../fixtures.js'
import { PRODUCT_LABEL } from './labels.js'

export async function stockEntryQuantity(page: Page, product: string): Promise<Locator> {
  // The open and edit form draw the Product as a Selector; Onboarding's locked form draws a
  // read-only row. The form renders exactly one of them.
  const selector = page.getByRole('group', { name: PRODUCT_LABEL, exact: true }).getByRole('button')
  const lockedRow = page
    .locator('.campo', { has: page.locator('.campo__rotulo', { hasText: new RegExp(`^${PRODUCT_LABEL}$`) }) })
    .locator('.campo__valor')
  await expect(selector.or(lockedRow)).toContainText(product)
  const escaped = product.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return page.getByRole('textbox', { name: new RegExp(`^Quantity of ${escaped} `) })
}
