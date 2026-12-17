/**
 * Picks an option of a Selector field (the Stock entry's Variety, Take from stock's Reason and
 * line Varieties): open the field, then take the row by its name. A phone draws the rows as
 * buttons in a sheet, a computer as options in a dropdown, so the row is looked for in both.
 */

import type { Page } from '@playwright/test'
import { expect } from '../fixtures.js'
import { PRODUCT_LABEL } from './labels.js'

export async function pickSelectorOption(page: Page, label: string, option: string): Promise<void> {
  const field = page.getByRole('group', { name: label, exact: true }).getByRole('button')
  await field.click()
  const row = page
    .getByRole('option', { name: option, exact: true })
    .or(page.getByRole('dialog', { name: `${label} options` }).getByRole('button', { name: option, exact: true }))
  await row.click()
  await expect(field).toContainText(option)
}

export async function pickStockVariety(page: Page, variety: string): Promise<void> {
  await pickSelectorOption(page, PRODUCT_LABEL, variety)
}

/** The first line's Variety and the Reason of the Take from stock form. */
export async function pickWithdrawalVariety(page: Page, variety: string): Promise<void> {
  await pickSelectorOption(page, PRODUCT_LABEL, variety)
}

export async function pickWithdrawalReason(page: Page, reason: string): Promise<void> {
  await pickSelectorOption(page, 'Reason', reason)
}

/**
 * Types the n-th line's quantity of the Take from stock form (1-based): the line's group is named
 * "Product and quantity…" and its input "Quantity of …". A line with no Product yet is read-only,
 * so the line's Product is picked first and the input is waited on until it is editable.
 */
export async function fillWithdrawalQuantity(page: Page, n: number, text: string): Promise<void> {
  const group = page.getByRole('group', { name: /^Product and quantity/ }).nth(n - 1)
  const input = group.getByRole('textbox', { name: /^Quantity of / })
  await expect(input).toBeEditable()
  await input.fill(text)
}
