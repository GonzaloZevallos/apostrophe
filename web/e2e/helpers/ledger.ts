/**
 * `seedLedger`: a customer whose card carries `sales` sales left owing (GH-278, the card's pinned
 * footer needs a ledger long enough to scroll). It opens its own priced variety and the customer
 * through the built front, then seeds `sales` owing sales of that variety one after another through
 * the session's own requests (`seedSale`), of 1, 2, ... units. It ends on the card. The caller
 * signs a business up first and picks the customer's name with `uniqueTag`. It returns the name of
 * the variety it priced, for a spec that sells it again.
 */

import { VARIETY_NAME_LABEL } from './labels.js'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMERS, VARIETIES, VARIETY_NEW, pathTo } from '../../src/routes.js'
import { expect } from '../fixtures.js'
import type { Page } from '@playwright/test'
import { expectPath } from './url.js'
import { expectToast } from './toast.js'
import { OWING } from './paymentMethod.js'
import { seedSale } from './seed.js'
import { uniqueTag } from './unique.js'

export async function seedLedger(page: Page, customerName: string, sales: number): Promise<string> {
  const variety = `Rosa ${uniqueTag()}`
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await expectPath(page, VARIETY_NEW)
  // The exact fill below is what waits for the form: an earlier screen's "Edit name" button is not a "Name" field.
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(variety)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: new RegExp(variety) }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill(customerName)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expectPath(page, CUSTOMER)
  const card = new URL(page.url()).pathname
  const id = /\/(\d+)$/.exec(card)?.[1]
  if (id === undefined) throw new Error(`no customer id in ${page.url()}`)

  for (let sale = 1; sale <= sales; sale += 1) {
    await seedSale(page, { customerId: Number(id), lines: [{ product: variety, quantity: String(sale) }], payment: OWING })
  }

  // The card still carries the "Customer saved" notice a reload keeps; it was the form's own
  // navigation that used to clear it. Leave the card, then come back to it.
  await page.goto(CUSTOMERS)
  await page.goto(pathTo(CUSTOMER, { id }))
  await expect(page.locator('.cuenta-cliente__fila')).toHaveCount(sales)
  return variety
}
