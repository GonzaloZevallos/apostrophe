/**
 * The browser's own Back on a dirty form asks the same question "Close" does, at the
 * phone viewport, against the real backend: a dirty Record payment asks "Discard the
 * payment?" and a dirty New sale asks "Discard the sale?". "No, keep entering" keeps
 * what was typed, and "Yes, discard it" leaves without asking again.
 */

import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMERS, SALE_NEW, VARIETIES } from '../src/routes.js'
import { expectPath } from './helpers/url.js'
import { slideAndCollect } from './helpers/slideRow.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { newBusinessInvitationUrl } from './backend.js'
import {
  closeNewSale,
  confirmDiscard,
  discardQuestion,
  discardSale,
  fillSaleLine, leaveOwing,
  openNewSale,
  saleQuantityField,
  saveSale,
} from './helpers/sale.js'
import { leaveOnboarding } from './helpers/signup.js'
import { uniqueTag } from './helpers/unique.js'

const PASSWORD = 'correcthorsebattery'

test.use({ viewport: { width: 390, height: 844 } })

test('Back on a dirty Record payment and on a dirty New sale asks, and "No" keeps what was typed', async ({
  page,
}) => {
  await page.goto(newBusinessInvitationUrl())
  await page.getByLabel('Business name', { exact: true }).fill(`Flores del Norte ${uniqueTag()}`)
  await page.getByLabel('Email address', { exact: true }).fill(`duena-volver-${uniqueTag()}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create the business' }).click()
  // A new business lands in the Onboarding; this spec is about something else.
  await leaveOnboarding(page)

  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill('Carla Volver')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expectPath(page, CUSTOMER)
  await openNewSale(page, { customer: 'Carla Volver' })
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '5' })
  await leaveOwing(page)
  await saveSale(page)
  // A save lands on the place it started from, the Customer's file, with the toast.
  await expect(page.getByText('Sale to Carla Volver saved')).toBeVisible()
  await expectPath(page, CUSTOMER)

  // A dirty Record payment, reached from Customers' "Collect from".
  await page.goto(CUSTOMERS)
  await slideAndCollect(page, 'Carla Volver')
  await choosePaymentMethod(page, 'Cash')
  // Back only once the form has taken the choice: a Back sent before it counts the form clean leaves unasked.
  await expect(page.getByRole('button', { name: /^Payment method/ })).toHaveText('Cash')
  await page.goBack()
  await expect(page.getByText('Discard the payment?')).toBeVisible()
  await page.getByRole('button', { name: 'No, keep entering' }).click()
  await expect(page.getByRole('button', { name: /^Payment method/ })).toHaveText('Cash')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Yes, discard it' }).click()
  await expectPath(page, CUSTOMERS)

  // A dirty New sale.
  await page.goto(CUSTOMERS)
  await page.getByRole('link', { name: 'Carla Volver' }).first().click()
  await openNewSale(page, { customer: 'Carla Volver' })
  await expectPath(page, SALE_NEW)
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '3' })
  await page.goBack()
  await expect(discardQuestion(page)).toBeVisible()
  await page.getByRole('button', { name: 'No, keep entering' }).click()
  await expectPath(page, SALE_NEW)
  await expect(saleQuantityField(page, 'Rosa')).toHaveValue('3')
  // Asked once: "Yes" after Back leaves for the Customer's file with no second question.
  await page.goBack()
  await confirmDiscard(page)
  await expectPath(page, CUSTOMER)
  await expect(discardQuestion(page)).toHaveCount(0)

  // The starting place survives a reload: Close and "Yes, discard it" go back to where New sale was
  // opened from (the Customer's file), never to Sales. A line makes the sale touched: the draft is not kept across the reload.
  await page.goto(CUSTOMERS)
  await page.getByRole('link', { name: 'Carla Volver' }).first().click()
  await expectPath(page, CUSTOMER)
  await openNewSale(page, { customer: 'Carla Volver' })
  await expectPath(page, SALE_NEW)
  await page.reload()
  await expectPath(page, SALE_NEW)
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
  await discardSale(page)
  await expectPath(page, CUSTOMER)

  // The same from the bar's +: after a reload on a clean form, Close lands on Customers.
  await page.goto(CUSTOMERS)
  await openNewSale(page, 'bar')
  await expectPath(page, SALE_NEW)
  await page.reload()
  await expectPath(page, SALE_NEW)
  await closeNewSale(page)
  await expectPath(page, CUSTOMERS)
})
