/**
 * The records the navigation specs need to reach a detail by its id: one priced variety, one
 * customer owing a sale, one stock entry and one stock withdrawal. The variety, customer, stock
 * entry and withdrawal are made through the built front; the sale is seeded through the session's
 * own requests (`seedSale`), as every spec whose subject is not New sale does. `signUp` opens a
 * fresh business; `seedRecords` returns the ids it read from the address bar after each save, and
 * the sale's from the response.
 */

import { FRONT_HEADER } from '../../src/api/frontHeader.js'
import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './labels.js'
import {
  CUSTOMER,
  CUSTOMER_NEW,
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
import { expect } from '../fixtures.js'
import { OWING, paidInCash } from './paymentMethod.js'
import type { Page } from '@playwright/test'
import { newBusinessInvitationUrl } from '../backend.js'
import { expectPath } from './url.js'
import { expectToast } from './toast.js'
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

export { OWING }

/** One line of a seeded sale: `quantity` is a decimal string in the product's Unit (`LineIn`). */
export interface SeededLine {
  product: string
  quantity: string
  gift?: boolean
  /** A money amount in currency units, as `LineIn.special_price`. */
  specialPrice?: string
}

export interface SeededSale {
  customerId: number | null
  /** ISO date; the business's own `today` when absent. */
  date?: string
  lines: SeededLine[]
  payment: typeof OWING | Awaited<ReturnType<typeof paidInCash>>
}

/** The business's own `today` (ISO), read from `GET /auth/me`. */
export async function businessToday(page: Page): Promise<string> {
  const me: { today: string } = await (await page.request.get('/auth/me')).json()
  return me.today
}

/** The id of the product named `name`, read from `GET /api/products` on the business's own today. */
export async function productIdByName(page: Page, name: string): Promise<number> {
  const today = await businessToday(page)
  const products: { id: number; name: string }[] = await (await page.request.get(`/api/products?on=${today}`)).json()
  const found = products.find((product) => product.name === name)
  if (found === undefined) throw new Error(`${name} missing from GET /api/products`)
  return found.id
}

// One seed at a time per page: two sales saved together can claim the same Sale number and one fails
// with a 500 (the race noted in `scrollSeed.ts`). Each call waits for the previous one on its page.
const seeding = new WeakMap<Page, Promise<unknown>>()

async function postSale(page: Page, sale: SeededSale): Promise<number> {
  const lines = []
  for (const line of sale.lines) {
    lines.push({
      product_id: await productIdByName(page, line.product),
      quantity: line.quantity,
      gift: line.gift ?? false,
      special_price: line.specialPrice === undefined ? null : Number(line.specialPrice),
    })
  }
  const response = await page.request.post('/sales', {
    headers: FRONT_HEADER,
    data: {
      date: sale.date ?? (await businessToday(page)),
      customer_id: sale.customerId,
      shipping_charged: 0,
      note: null,
      payment: sale.payment,
      lines,
    },
  })
  expect(response.ok(), await response.text()).toBe(true)
  const saved: { id: number } = await response.json()
  return saved.id
}

/** Seeds a sale through the session's own `POST /sales` and returns its id. */
export async function seedSale(page: Page, sale: SeededSale): Promise<number> {
  const previous = seeding.get(page) ?? Promise.resolve()
  const turn = previous.then(
    () => postSale(page, sale),
    () => postSale(page, sale),
  )
  seeding.set(page, turn)
  return turn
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
export async function idAt(page: Page, template: string): Promise<number> {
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
  const sale = await seedSale(page, { customerId: customer, lines: [{ product: 'Rosa', quantity: '5' }], payment: OWING })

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
