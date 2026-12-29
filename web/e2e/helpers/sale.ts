/**
 * New sale, the one place an e2e spec locates it: the screen's own region, its entries and exits,
 * and the lines, the customer and Collect it is filled through. A spec never spells a New sale
 * control or name; it calls a helper here, so a change of the screen rewrites this file (GH-496,
 * GH-1750). `mobile.spec.ts` and `mobile/**` are the mobile check's own and keep theirs.
 *
 * Everything is found by role and accessible name, never by class, `data-*` or a hidden element, and
 * Close is looked for inside New sale's own region, never as a bare Close button (a sheet over the
 * sale has its own).
 *
 * The screen is the Sheet below computer width and the register at it. Only `isComputerLayout` says
 * which one is up, and only to choose how a Product is added: its + in the Products list on the
 * phone, Add in the results table on the computer. Every other helper reads the same names on both,
 * with `.or` where the two screens name the same thing differently.
 *
 * A sale is saved from Collect: `payInFull` and `leaveOwing` open it and choose how they pay,
 * `saveSale` opens it when it is not up and taps its confirm.
 */

import { expect } from '../fixtures.js'
import type { Locator, Page } from '@playwright/test'
import { COMPUTER_QUERY } from '../../src/format/breakpoints.js'
import { newSaleEntry, newSaleEntryComputer } from './chrome.js'
import { choosePaymentMethod } from './paymentMethod.js'

export interface SaleLineInput {
  /** The Product's name: the line is the one added from its row. */
  variety: string
  grams: string
  gift?: boolean
  specialPrice?: string
}

/** Where New sale is opened from: the bar's +, the computer sidebar's New sale, a Customer's page, Onboarding's Done. */
export type NewSaleOrigin = 'bar' | 'sidebar' | { customer: string } | 'onboardingDone'

/** Whether the page shows the computer's layout: the one fact that decides how a Product is added. */
export async function isComputerLayout(page: Page): Promise<boolean> {
  return page.evaluate((query) => window.matchMedia(query).matches, COMPUTER_QUERY)
}

/** New sale's own region: the Sheet on the phone, the register's Sale in progress panel on the computer. */
export function newSaleScreen(page: Page): Locator {
  return page.getByRole('dialog', { name: 'New sale', exact: true }).or(page.getByRole('region', { name: 'Sale in progress', exact: true }))
}

/** New sale's own Close, never a bare Close (a sheet or the Expense over the sale has its own). */
export function newSaleClose(page: Page): Locator {
  return newSaleScreen(page).getByRole('button', { name: 'Close', exact: true })
}

/** The postcondition of every way in: the region is on screen with its own Close. */
export async function expectNewSaleOpen(page: Page): Promise<void> {
  await expect(newSaleScreen(page)).toBeVisible()
  await expect(newSaleClose(page)).toBeVisible()
}

/** The "New sale to <name>" link on a Customer's page (its pinned footer): the entry, and what a layout spec measures. */
export function customerNewSaleLink(page: Page, customer?: string): Locator {
  return page.getByRole('link', { name: customer === undefined ? /^New sale to / : `New sale to ${customer}` })
}

/** Opens New sale from `from`; a sale opens with no customer chosen. */
export async function openNewSale(page: Page, from: NewSaleOrigin): Promise<void> {
  if (from === 'bar') await newSaleEntry(page).click()
  else if (from === 'sidebar') await newSaleEntryComputer(page).click()
  else if (from === 'onboardingDone') await page.getByRole('button', { name: 'Add my first sale' }).click()
  else await customerNewSaleLink(page, from.customer).click()
  await expectNewSaleOpen(page)
}

function escapeForRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The customer search: the phone's Choose a customer Sheet, and the register's Customer combobox. */
function customerSearchField(page: Page): Locator {
  return page
    .getByRole('dialog', { name: 'Choose a customer' })
    .getByRole('searchbox', { name: 'Search customers', exact: true })
    .or(newSaleScreen(page).getByRole('combobox', { name: 'Customer' }))
}

/** Puts the customer search up: the phone's Change, or a click into the register's Customer field. */
async function openCustomerSearch(page: Page): Promise<void> {
  await newSaleScreen(page)
    .getByRole('button', { name: 'Change', exact: true })
    .or(newSaleScreen(page).getByRole('combobox', { name: 'Customer' }))
    .click()
}

/** Picks an existing Customer: the list is searched by the name first, so one the recent list does not show is still found. */
export async function chooseCustomer(page: Page, name: string): Promise<void> {
  await openCustomerSearch(page)
  await pickInCustomerSearch(page, name)
}

/** Picks `name` in the customer search that is already up, and waits for it to go. */
export async function pickInCustomerSearch(page: Page, name: string): Promise<void> {
  await customerSearchField(page).fill(name)
  const row = new RegExp(`^${escapeForRegExp(name)}(?: |$)`)
  await page.getByRole('option', { name: row }).or(page.getByRole('dialog', { name: 'Choose a customer' }).getByRole('button', { name: row })).click()
  await expect(page.getByRole('dialog', { name: 'Choose a customer' })).toHaveCount(0)
}

/** Registers a Customer from inside the sale (search, Create customer, then Save) and has it chosen. */
export async function createCustomerInSale(
  page: Page,
  { name, phone }: { name: string; phone?: string },
): Promise<void> {
  await openCustomerSearch(page)
  await customerSearchField(page).fill(name)
  await page
    .getByRole('button', { name: `Create customer ${name}`, exact: true })
    .or(page.getByRole('option', { name: `Create «${name}»` }))
    .click()
  if (phone !== undefined) await page.getByLabel('Phone', { exact: true }).fill(phone)
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByRole('dialog', { name: 'New customer' }).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Choose a customer' })).toHaveCount(0)
}

/** The phone Sheet's Change: the button that puts the customer search up. */
export function changeCustomerButton(page: Page): Locator {
  return newSaleScreen(page).getByRole('button', { name: 'Change', exact: true })
}

/** The customer search while it is up: the phone's Choose a customer Sheet. */
export function customerSearchSheet(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Choose a customer' })
}

/** The name of the Customer chosen for the sale, as the sale shows it. */
export function chosenCustomerName(page: Page, name: string): Locator {
  return newSaleScreen(page).getByText(name, { exact: true })
}

/** Collect's "Choose a customer", under the line that says owing needs a Customer. */
export function collectChooseCustomerLink(page: Page): Locator {
  return collectDialog(page).getByRole('button', { name: 'Choose a customer', exact: true })
}

/** Collect: the Sheet that takes the payment, named "The sale · N items". */
export function collectDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: /^The sale/ })
}

/** The bar's Collect, the button that puts Collect up. */
export function collectButton(page: Page): Locator {
  return newSaleScreen(page).getByRole('button', { name: 'Collect', exact: true })
}

/** Collect's confirm: the button that saves the sale, named "Collect" and the total. Without a total it is
 * `aria-disabled` and named "Getting total…" while waiting, or "Collect" when there is something to fix. */
export function saveSaleButton(page: Page): Locator {
  return collectDialog(page).getByRole('button', { name: /^Collect/ })
}

/**
 * Collect's submit button in any state. Found by its type, an exception to this file's rule of finding by
 * role and name: its name is what changes between states, and a test has to hold on to it across them.
 */
export function collectSubmit(page: Page): Locator {
  return collectDialog(page).locator('button[type="submit"]')
}

/**
 * Collect's confirm would save the sale: it is enabled and it names the figure, which is there
 * exactly when there is something to send. With no figure it is `aria-disabled` and named
 * "Getting total…" (waiting, a date's prices still coming) or "Collect" (something to fix).
 */
export async function expectSaleReadyToSend(page: Page): Promise<void> {
  await expect(saveSaleButton(page)).toBeEnabled()
  await expect(saveSaleButton(page)).toHaveAccessibleName(/^Collect \$/)
}

/** Puts Collect up, unless it already is. */
export async function openCollect(page: Page): Promise<void> {
  if ((await collectDialog(page).count()) > 0) return
  await collectButton(page).click()
  await expect(collectDialog(page)).toBeVisible()
}

/** Saves the sale: Collect's confirm (Collect is opened first when it is not up). */
export async function saveSale(page: Page): Promise<void> {
  await openCollect(page)
  await saveSaleButton(page).click()
}

/** The Close of New sale, on a sale that asks nothing (untouched), or to put the question up (touched). */
export async function closeNewSale(page: Page): Promise<void> {
  await newSaleClose(page).click()
}

/** "Discard the sale?", the question a touched sale asks on Close and on the browser's Back. */
export function discardQuestion(page: Page): Locator {
  return page.getByRole('alertdialog', { name: 'Discard the sale?' })
}

/** Leaves a touched sale: Close (or the browser's Back) asks, and "Yes, discard it" answers. */
export async function discardSale(page: Page, { via = 'close' }: { via?: 'close' | 'back' } = {}): Promise<void> {
  if (via === 'close') await closeNewSale(page)
  else await page.goBack()
  await confirmDiscard(page)
}

/** Answers "Discard the sale?" with "Yes, discard it", once the question is up. */
export async function confirmDiscard(page: Page): Promise<void> {
  await discardQuestion(page).getByRole('button', { name: 'Yes, discard it' }).click()
  await expect(discardQuestion(page)).toHaveCount(0)
}

/** A line's quantity field, named "Quantity of {product} in {unit plural}"; without `product`, every line's. */
export function saleQuantityField(page: Page, product?: string): Locator {
  const prefix = product === undefined ? '^Quantity of ' : `^Quantity of ${escapeForRegExp(product)} in `
  return newSaleScreen(page).getByRole('textbox', { name: new RegExp(prefix) })
}

/** The Products search, on the phone's Sheet and in the register's table. */
export function productSearch(page: Page): Locator {
  return newSaleScreen(page)
    .getByLabel('Search products', { exact: true })
    .or(page.getByRole('group', { name: 'Products', exact: true }).getByRole('combobox', { name: 'Search products' }))
}

/** A Product's add control: its + in the Products list on the phone, Add in the results table on the computer. */
async function addProduct(page: Page, product: string): Promise<void> {
  const name = `Add ${product}`
  if (await isComputerLayout(page)) {
    await page.getByRole('grid').getByRole('button', { name, exact: true }).click()
  } else {
    await newSaleScreen(page).getByRole('button', { name, exact: true }).click()
  }
}

/** A line's own button, the one that opens its detail Sheet: "Edit {product}". */
export function saleLineButton(page: Page, product: string): Locator {
  return newSaleScreen(page).getByRole('button', { name: `Edit ${product}`, exact: true })
}

/** The line detail Sheet, while it is up: it holds the line's Special price. */
export function lineDetailSheet(page: Page): Locator {
  return page.getByRole('dialog').filter({ has: page.getByLabel('Special price', { exact: true }) })
}

/**
 * Adds a line and fills it. Line `n` is the nth line of the sale: its Product is found by name
 * in the search and added the way the layout adds it. The quantity is typed into the line's own
 * "Quantity of" field, which both screens draw; only Gift and Special price go through the line
 * detail Sheet. A line the sale already has is filled again, never added twice; an `n` past the next
 * one is a spec error, counted on the lines' "Edit" buttons, which both screens draw once per line.
 */
export async function fillSaleLine(
  page: Page,
  n: number,
  { variety, grams, gift, specialPrice }: SaleLineInput,
): Promise<void> {
  await expectNewSaleOpen(page)
  const line = saleLineButton(page, variety)
  if ((await line.count()) === 0) {
    const lines = await newSaleScreen(page).getByRole('button', { name: /^Edit / }).count()
    if (lines !== n - 1) throw new Error(`fillSaleLine(${n}) needs ${n - 1} lines in the sale, found ${lines}`)
    await productSearch(page).fill(variety)
    await addProduct(page, variety)
    await productSearch(page).fill('')
  }
  await expect(line).toBeVisible()
  await saleQuantityField(page, variety).fill(grams)
  if (gift !== true && specialPrice === undefined) return
  await line.click()
  const sheet = lineDetailSheet(page)
  await expect(sheet).toBeVisible()
  if (gift === true) await sheet.getByLabel('Gift', { exact: true }).check()
  if (specialPrice !== undefined) await sheet.getByLabel('Special price', { exact: true }).fill(specialPrice)
  await sheet.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(sheet).toHaveCount(0)
}

/** The sale bar's status line: "N items · $ total", the figure a sale shows before Collect. */
export function saleBarStatus(page: Page): Locator {
  return newSaleScreen(page).getByRole('status').filter({ hasText: /item/ })
}

/** Collect's How they pay field. */
export function howTheyPayField(page: Page): Locator {
  return collectDialog(page).getByRole('button', { name: /^How they pay/ })
}

/** Marks the sale as paid in full with `method`: Collect is opened and How they pay set. */
export async function payInFull(page: Page, method: 'Cash' | 'Transfer'): Promise<void> {
  await openCollect(page)
  await choosePaymentMethod(page, method)
}

/** Leaves the sale owing: Collect is opened and How they pay set to Owes it. */
export async function leaveOwing(page: Page): Promise<void> {
  await openCollect(page)
  await choosePaymentMethod(page, 'Owes it')
}

/** Opens Collect's "Date, shipping and note" row, once. */
async function openMoreDetails(page: Page): Promise<void> {
  await openCollect(page)
  const row = collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ })
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click()
}

/** The sale's Shipping charged field, in Collect's more details. */
export function shippingField(page: Page): Locator {
  return collectDialog(page).getByLabel('Shipping charged', { exact: true })
}

export async function setShipping(page: Page, amount: string): Promise<void> {
  await openMoreDetails(page)
  await shippingField(page).fill(amount)
}

export async function setNote(page: Page, note: string): Promise<void> {
  await openMoreDetails(page)
  await collectDialog(page).getByLabel('Note', { exact: true }).fill(note)
}

export async function setSaleDate(page: Page, isoDate: string): Promise<void> {
  await openMoreDetails(page)
  await collectDialog(page).getByLabel('Date', { exact: true }).fill(isoDate)
}
