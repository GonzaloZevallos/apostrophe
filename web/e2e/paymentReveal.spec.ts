/**
 * Payment reveal (docs/product/payment-reveal.md, ADR-0069) at a phone's width: a Payment or a Sale
 * saved from the Customer's card opens it with the row in view, whatever its date. The page's clock is
 * paused before the tap that saves and stepped by hand (`helpers/clock.ts`): nothing depends on how
 * long the toast or the ceiling take.
 */

import { stripVTControlCharacters } from 'node:util'
import type { Locator, Page } from '@playwright/test'
import { CUSTOMER, CUSTOMERS, CUSTOMER_NEW, VARIETIES } from '../src/routes.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { rowProblems, paymentRow, saleRow, type SavedRow } from './helpers/accountRow.js'
import { installPageClock, STEP_MS, type PageClock } from './helpers/clock.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { pausedSave } from './helpers/pausedSave.js'
import { setPriceDate } from './helpers/priceDate.js'
import { expectSaleReadyToSend, fillSaleLine, leaveOwing, openNewSale, saveSaleButton, setSaleDate } from './helpers/sale.js'
import { OWING, businessToday, idAt, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectToast } from './helpers/toast.js'
import { expectPath } from './helpers/url.js'

/** How long "Payment saved" stays, under the reveal's 5 s ceiling. */
const PAYMENT_TOAST_MS = 2500
/** How long the sale's toast stays (`SALE_SAVED_TOAST_MS`), as long as the reveal's ceiling. */
const SALE_TOAST_MS = 5000

const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

const daysBefore = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/**
 * A customer owing one sale of $ 1.000 per date of `saleDates` (sixteen of today unless given): a
 * history several screens long. The price is effective from `priceDate`, today unless given.
 */
async function makeLongHistory(
  page: Page,
  { saleDates = Array<undefined>(16).fill(undefined), priceDate }: { saleDates?: (string | undefined)[]; priceDate?: string } = {},
): Promise<void> {
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  if (priceDate !== undefined) await setPriceDate(page, priceDate)
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill('Carla Cobrar')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const customerId = await idAt(page, CUSTOMER)
  for (const date of saleDates) {
    const dated = date === undefined ? {} : { date }
    await seedSale(page, { customerId, ...dated, lines: [{ product: 'Rosa', quantity: '1' }], payment: OWING })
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

/**
 * Steps the paused clock inside a poll, never as far as the toast's own time. The count starts at one
 * step: the one in which the save's answer was seen.
 */
function steppedClock(clock: PageClock, toastMs: number) {
  let advanced = STEP_MS
  return async function until(read: () => Promise<unknown>, expected: unknown): Promise<void> {
    await expect
      .poll(
        async () => {
          advanced += STEP_MS
          if (advanced >= toastMs) throw new Error(`the page needed over ${toastMs} ms of its own time: the toast would be gone`)
          await clock.step(STEP_MS)
          return read()
        },
        { intervals: [STEP_MS], timeout: 15_000 },
      )
      .toEqual(expected)
  }
}

/** What differs between the saves: the tap, the row it records and the toast it raises. */
interface Save {
  toast: string
  /** Whether the toast floats over the page. */
  floats: boolean
  toastMs: number
  saved: SavedRow
  /** Asserts that the tap would send the save, before the clock is paused. */
  ready: () => Promise<void>
  tap: () => Promise<void>
}

const paymentSave = (page: Page, toast: string): Save => ({
  toast,
  floats: false,
  toastMs: PAYMENT_TOAST_MS,
  saved: paymentRow,
  ready: () => expect(page.getByRole('button', { name: 'Save' })).toBeEnabled(),
  tap: () => page.getByRole('button', { name: 'Save' }).click(),
})

const saleSave = (page: Page): Save => ({
  toast: 'Sale to Carla Cobrar saved',
  floats: true,
  toastMs: SALE_TOAST_MS,
  saved: saleRow,
  ready: () => expectSaleReadyToSend(page),
  tap: () => saveSaleButton(page).click(),
})

/** Saves with the clock paused and checks the row with the toast and after it; `beforeReveal` follows the answer. */
async function saveAndExpectRow(
  page: Page,
  clock: PageClock,
  { toast, floats, toastMs, saved, ready, tap }: Save,
  beforeReveal?: (row: Locator, until: ReturnType<typeof steppedClock>) => Promise<void>,
): Promise<Locator> {
  await ready()
  await clock.pause()
  const seen: { row?: Locator } = {}
  await expectToast(page, toast, async () => {
    const response = await pausedSave(page, clock, saved.isSave, tap)
    const row = (seen.row = await saved.rowOf(page, response))
    const until = steppedClock(clock, toastMs)
    await beforeReveal?.(row, until)
    await until(() => rowProblems(page, row, { toast, floats, atOffset: true }), [])
  })
  const { row } = seen
  if (row === undefined) throw new Error('saveAndExpectRow: the save gave no row')
  await clock.step(toastMs)
  await clock.resume()
  await expect(page.getByText(toast, { exact: true })).toHaveCount(0)
  await expect.poll(() => rowProblems(page, row)).toEqual([])
  return row
}

test.use({ viewport: { width: 390, height: 844 } })

test('a payment saved from the card opens it with the new row in view; closing keeps the place', async ({ page }) => {
  test.setTimeout(300_000)
  await signUpNewBusiness(page)
  const today = () => businessToday(page)
  await makeLongHistory(page)
  const clock = await installPageClock(page)
  await page.goto(CUSTOMERS)
  await page.getByRole('link', { name: /Carla Cobrar/ }).first().click()
  await expectPath(page, CUSTOMER)

  await fillPayment(page, { amount: '1000' })
  await saveAndExpectRow(page, clock, paymentSave(page, 'Payment saved · still owing $ 15.000'))

  await fillPayment(page, { amount: '1000', date: daysBefore(await today(), 10) })
  const earlier = await saveAndExpectRow(page, clock, paymentSave(page, 'Payment saved · still owing $ 14.000'))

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
  await saveAndExpectRow(page, clock, paymentSave(page, 'Payment saved'), async (held, until) => {
    await until(() => held.count(), 1)
    await expect(page.locator('[data-account-settled]')).toHaveCount(0)
    expect(await scrollY(page)).toBe(0)
    release()
  })
})

test('a sale saved from the card opens it with the new row in view, also when dated earlier', async ({ page }) => {
  test.setTimeout(300_000)
  await signUpNewBusiness(page)
  const today = await businessToday(page)
  // No seeded sale is of today, so today's and the one of ten days back each have a place of their own:
  // one at an end of the account, the other between the two groups, whichever way it is listed.
  const twelve = (days: number) => Array<string>(12).fill(daysBefore(today, days))
  await makeLongHistory(page, { saleDates: [...twelve(20), ...twelve(5)], priceDate: daysBefore(today, 30) })
  const clock = await installPageClock(page)
  await page.goto(CUSTOMERS)
  await page.getByRole('link', { name: /Carla Cobrar/ }).first().click()
  await expectPath(page, CUSTOMER)

  const cases = [
    { from: 'middle', date: undefined },
    { from: 'bottom', date: daysBefore(today, 10) },
  ] as const
  for (const { from, date } of cases) {
    await expect(page.locator('[data-account-settled]')).toHaveCount(1)
    await page.evaluate((share) => {
      const end = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo({ top: end * share, behavior: 'instant' })
    }, from === 'middle' ? 0.5 : 1)
    const before = await scrollY(page)
    expect(before).toBeGreaterThan(50)
    await openNewSale(page, { customer: 'Carla Cobrar' })
    await fillSaleLine(page, 1, { variety: 'Rosa', grams: '1' })
    await leaveOwing(page)
    if (date !== undefined) await setSaleDate(page, date)
    const row = await saveAndExpectRow(page, clock, saleSave(page))

    // Where the page would have been restored without the note, the row is not to be seen.
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), before)
    expect(await rowProblems(page, row)).toContainEqual(expect.stringMatching(/outside the viewport|is under /))
  }
})

test('the page clock refuses a test that could outlast its pause', async ({ page }) => {
  test.setTimeout(300_001)
  await expect(installPageClock(page)).rejects.toThrow("installPageClock: the test's timeout is 300001 ms; it must be from 1 to 300000 ms")
})

test('a save that is not sent or not answered says which', async ({ page }) => {
  // A page of its own, with one button that saves nothing and one whose save is never answered.
  await page.route('http://paused-save.test/**', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          contentType: 'text/html',
          body: `<button>Idle</button><button onclick="fetch('/held', { method: 'POST' })">Send</button>`,
        })
      : undefined,
  )
  await page.goto('http://paused-save.test/')
  const clock = await installPageClock(page)
  await clock.pause()
  const stopsAt = (button: string, path: string) =>
    pausedSave(page, clock, (request) => request.url().endsWith(path), () => page.getByRole('button', { name: button }).click())

  const failureOf = (save: Promise<unknown>): Promise<string> =>
    save.then(
      () => 'answered',
      (error: unknown) => stripVTControlCharacters(String(error)),
    )

  const [idle, held] = await Promise.all([failureOf(stopsAt('Idle', '/never')), failureOf(stopsAt('Send', '/held'))])
  expect(idle).toContain('Received: "tapped, request not sent"')
  expect(held).toContain('Received: "sent, no answer"')
})
