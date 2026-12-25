/**
 * Payment reveal (docs/product/payment-reveal.md, ADR-0069) at a phone's width: a Payment saved from
 * the Customer's card opens it with the row in view, whatever its date. The page's clock is paused
 * from Save and stepped by hand: nothing depends on how long the toast or the ceiling take.
 */

import type { Locator, Page } from '@playwright/test'
import { CUSTOMER, CUSTOMERS, CUSTOMER_NEW, VARIETIES } from '../src/routes.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { rowProblems, savedPaymentRow } from './helpers/accountRow.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { OWING, businessToday, idAt, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectToast } from './helpers/toast.js'
import { expectPath } from './helpers/url.js'

const PAGE_CLOCK_START = new Date('2030-01-01T12:00:00Z')
const STEP_MS = 50
/** The toast's own time, which is under the reveal's 5 s ceiling. */
const TOAST_MS = 2500

const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

const daysBefore = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/** A customer owing sixteen sales of $ 1.000: a history several screens long. */
async function makeLongHistory(page: Page): Promise<void> {
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill('Carla Cobrar')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const customerId = await idAt(page, CUSTOMER)
  for (let index = 0; index < 16; index += 1) {
    await seedSale(page, { customerId, lines: [{ product: 'Rosa', quantity: '1' }], payment: OWING })
  }
}

/** Opens Record payment from the card and fills everything but the tap on Save. */
async function fillPayment(page: Page, { amount, date }: { amount: string | 'all'; date?: string }): Promise<void> {
  await page.getByRole('link', { name: 'Record payment' }).click()
  const dialog = page.getByRole('dialog', { name: 'Record payment' })
  await expect(dialog).toBeVisible()
  if (date !== undefined) await dialog.getByLabel('Date', { exact: true }).fill(date)
  if (amount === 'all') await dialog.getByRole('button', { name: /^All: / }).click()
  else await dialog.getByLabel('Amount', { exact: true }).fill(amount)
  await choosePaymentMethod(page, 'Cash')
}

/** Steps the paused clock inside a poll, never as far as the toast's own time. */
function steppedClock(page: Page) {
  let advanced = 0
  return async function until(read: () => Promise<unknown>, expected: unknown): Promise<void> {
    await expect
      .poll(
        async () => {
          advanced += STEP_MS
          if (advanced >= TOAST_MS) throw new Error(`the page needed over ${TOAST_MS} ms of its own time: the toast would be gone`)
          await page.clock.runFor(STEP_MS)
          return read()
        },
        { intervals: [STEP_MS], timeout: 15_000 },
      )
      .toEqual(expected)
  }
}

/** Saves with the clock paused and checks the row with the toast and after it; `beforeReveal` follows the tap. */
async function saveAndExpectRow(
  page: Page,
  toast: string,
  beforeReveal?: (row: Promise<Locator>, until: ReturnType<typeof steppedClock>) => Promise<void>,
): Promise<Locator> {
  const elapsed = await page.evaluate(() => performance.now()) // the page's fake ms since the clock's install
  await page.clock.pauseAt(new Date(PAGE_CLOCK_START.getTime() + elapsed + STEP_MS))
  const until = steppedClock(page)
  const saved = savedPaymentRow(page)
  await expectToast(page, toast, async () => {
    await page.getByRole('button', { name: 'Save' }).click()
    await beforeReveal?.(saved, until)
    const row = await saved
    await until(() => rowProblems(page, row, { toast, atOffset: true }), [])
  })
  await page.clock.runFor(TOAST_MS)
  await page.clock.resume()
  await expect(page.getByText(toast, { exact: true })).toHaveCount(0)
  const row = await saved
  await expect.poll(() => rowProblems(page, row)).toEqual([])
  return row
}

test.use({ viewport: { width: 390, height: 844 } })

test('a payment saved from the card opens it with the new row in view; closing keeps the place', async ({ page }) => {
  test.setTimeout(300_000)
  await signUpNewBusiness(page)
  const today = () => businessToday(page)
  await makeLongHistory(page)
  await page.clock.install({ time: PAGE_CLOCK_START })
  await page.goto(CUSTOMERS)
  await page.getByRole('link', { name: /Carla Cobrar/ }).first().click()
  await expectPath(page, CUSTOMER)

  await fillPayment(page, { amount: '1000' })
  await saveAndExpectRow(page, 'Payment saved · still owing $ 15.000')

  await fillPayment(page, { amount: '1000', date: daysBefore(await today(), 10) })
  const earlier = await saveAndExpectRow(page, 'Payment saved · still owing $ 14.000')

  // From the end of the page farther from the row, the helper reports it out of view.
  await earlier.evaluate((element) => {
    const { scrollHeight } = document.documentElement
    const lower = element.getBoundingClientRect().top + window.scrollY > scrollHeight / 2
    window.scrollTo(0, lower ? 0 : scrollHeight)
  })
  expect(await rowProblems(page, earlier, { atOffset: true })).toContainEqual(expect.stringContaining('outside the viewport'))

  // Closing without saving keeps the place.
  const opener = page.getByRole('link', { name: 'Record payment' })
  await opener.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 100))
  const place = await scrollY(page)
  expect(place).toBeGreaterThan(50)
  await fillPayment(page, { amount: 'all', date: daysBefore(await today(), 20) })
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Yes, discard it' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(async () => Math.abs((await scrollY(page)) - place)).toBeLessThanOrEqual(2)

  // The payment that clears the debt, with the customer's read held until the row is there.
  await fillPayment(page, { amount: 'all', date: daysBefore(await today(), 20) })
  let release: () => void = () => undefined
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/customers\/\d+$/, async (route) => {
    if (route.request().method() === 'GET' && route.request().resourceType() === 'fetch') await released
    await route.continue()
  })
  await saveAndExpectRow(page, 'Payment saved', async (row, until) => {
    const held = await row
    await until(() => held.count(), 1)
    await expect(page.locator('[data-account-settled]')).toHaveCount(0)
    expect(await scrollY(page)).toBe(0)
    release()
  })
})
