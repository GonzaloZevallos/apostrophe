/**
 * The Stock entry form's quantity field. It reads `product` for real: the Product has to be shown
 * on the form before the field is handed back, so no spec fills the quantity before the Product is
 * chosen. Today the field is labelled "Grams"; a later part of GH-1635 changes the label and the
 * form, and the change happens only here.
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
  return page.getByLabel('Grams', { exact: true })
}
