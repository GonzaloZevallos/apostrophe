/**
 * The records the navigation specs need to reach a detail by its id: one priced variety, one
 * customer owing a sale, one stock entry and one stock withdrawal, all made through the built front, never through
 * the API. `signUp` opens a fresh business; `seedRecords` returns the ids it read from the
 * address bar after each save.
 */

import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './labels.js'
import {
  CUSTOMER,
  CUSTOMER_NEW,
  SALE,
  STOCK,
  STOCK_ENTRY,
  STOCK_ENTRY_NEW,
  VARIETIES,
  VARIETY,
  VARIETY_NEW,
  WITHDRAWAL,
  pathTo,
  withdrawalNewFor,
} from '../../src/routes.js'
import type { Page } from '@playwright/test'
import { newBusinessInvitationUrl } from '../backend.js'
import { expectPath } from './url.js'
import { expectToast } from './toast.js'
import { fillSaleLine } from './sale.js'
import { fillWithdrawalQuantity, pickStockVariety, pickWithdrawalReason } from './stockVariety.js'
import { stockEntryQuantity } from './stockEntryQuantity.js'
import { leaveOnboarding } from './signup.js'
import { uniqueTag } from './unique.js'

export const PASSWORD = 'correcthorsebattery'

export interface Records {
  variety: number
  customer: number
  sale: number
  entry: number
  withdrawal: number
  customerName: string
}

export async function signUp(page: Page, label: string): Promise<void> {
  await page.goto(newBusinessInvitationUrl())
  await page.getByLabel('Business name', { exact: true }).fill(`Flores de ${label} ${uniqueTag()}`)
  await page.getByLabel('Email address', { exact: true }).fill(`duena-${label}-${uniqueTag()}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create the business' }).click()
  // A new business lands in the Onboarding; this spec is about something else.
  await leaveOnboarding(page)
}

/** The id the address bar ends in, once it matches `template`. */
async function idAt(page: Page, template: string): Promise<number> {
  await expectPath(page, template)
  const found = /\/(\d+)(?:\/[a-z]+)?$/.exec(new URL(page.url()).pathname)
  if (found?.[1] === undefined) throw new Error(`no id in ${page.url()}`)
  return Number(found[1])
}

export async function seedRecords(page: Page, customerName: string): Promise<Records> {
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await expectPath(page, VARIETY_NEW)
  // The exact fill below is what waits for the form: an earlier screen's "Edit name" button is not a "Name" field.
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  const variety = await idAt(page, VARIETY)
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill(customerName)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const customer = await idAt(page, CUSTOMER)
  await page.getByRole('link', { name: `New sale to ${customerName}` }).click()
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '5' })
  await page.getByRole('radio', { name: 'Owing' }).check()
  await page.getByRole('button', { name: 'Save sale' }).click()
  const sale = await idAt(page, SALE)

  await page.goto(STOCK_ENTRY_NEW)
  await pickStockVariety(page, 'Rosa')
  await (await stockEntryQuantity(page, 'Rosa')).fill('50')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('45000')
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())
  await page.goto(STOCK)
  await page.getByRole('link', { name: 'Edit' }).click()
  const entry = await idAt(page, STOCK_ENTRY)

  await page.goto(withdrawalNewFor(variety))
  await fillWithdrawalQuantity(page, 1, '1')
  await pickWithdrawalReason(page, 'Marketing')
  await expectToast(page, 'Withdrawal saved', () => page.getByRole('button', { name: 'Save the withdrawal' }).click())
  await page.goto(pathTo(VARIETY, { id: variety }))
  await page.locator('.fila-entrada__enlace', { hasText: 'Marketing' }).click()
  const withdrawal = await idAt(page, WITHDRAWAL)

  return { variety, customer, sale, entry, withdrawal, customerName }
}
