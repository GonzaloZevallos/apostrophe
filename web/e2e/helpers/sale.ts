/**
 * New sale, the one place an e2e spec locates it: the screen's own region, its entries and exits,
 * and a line's fields. A spec never spells a New sale control or line name; it calls a helper here,
 * so the flip of New sale rewrites this file and the specs whose behaviour changes (GH-496).
 * `mobile.spec.ts` and `mobile/**` are the mobile check's own and keep theirs.
 *
 * Everything is found by role and accessible name, never by class, `data-*` or a hidden element,
 * and Close, with the postcondition of every entry, is looked for inside New sale's own region,
 * never as a bare Close button (a sheet over the sale has its own).
 *
 * Today's form draws its title as a span, not a heading, so the region is the page's `main` that
 * holds the form's own Save sale button.
 *
 * `fillSaleLine` (plan, "new-sale": "Tests"): the one seam every e2e sale fills a
 * line through, since `NuevaVenta`'s line editor (plan, "Binding UX decision")
 * only ever shows one line's own fields at a time — a line's `aria-label`s
 * ("Line N product", "Line N grams", ...) exist only while it is open.
 *
 * Line `n` opens first, if it isn't already: clicking "Add another product"
 * when it doesn't exist yet, or tapping its own closed row (named "Line N: " plus
 * its variety, or "Sin variedad") when it does but isn't the one currently open.
 * Only then are its fields filled.
 */

import { expect } from '../fixtures.js'
import type { Locator, Page } from '@playwright/test'
import { newSaleEntry, newSaleEntryComputer } from './chrome.js'

export interface SaleLineInput {
  variety: string
  grams: string
  gift?: boolean
  specialPrice?: string
}

/** Where New sale is opened from: the bar's +, the computer sidebar's New sale, a Customer's page, Onboarding's Done. */
export type NewSaleOrigin = 'bar' | 'sidebar' | { customer: string } | 'onboardingDone'

/** A line's own fields; the product is a button that opens the Selector, the rest are inputs. */
export type SaleLineField = 'product' | 'grams' | 'gift' | 'special price'

export function saveSaleButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Save sale', exact: true })
}

/** New sale's own region: the `main` that holds the form's Save sale. */
export function newSaleScreen(page: Page): Locator {
  return page.getByRole('main').filter({ has: saveSaleButton(page) })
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
export function customerNewSaleLink(page: Page, customer: string): Locator {
  return page.getByRole('link', { name: `New sale to ${customer}` })
}

export async function openNewSale(page: Page, from: NewSaleOrigin): Promise<void> {
  if (from === 'bar') await newSaleEntry(page).click()
  else if (from === 'sidebar') await newSaleEntryComputer(page).click()
  else if (from === 'onboardingDone') await page.getByRole('button', { name: 'Add my first sale' }).click()
  else await customerNewSaleLink(page, from.customer).click()
  await expectNewSaleOpen(page)
}

/**
 * Picks an existing Customer from Pick a customer: the list is searched by the name first, so a
 * Customer the unfiltered list does not show is still found, and the row is the one whose name
 * starts with it (a row is named by the Customer's name, then its VIP badge and phone).
 */
export async function chooseCustomer(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Pick a customer' }).click()
  await page.getByLabel('Search', { exact: true }).fill(name)
  await page.getByRole('button', { name: new RegExp(`^${escapeForRegExp(name)}(?: |$)`) }).click()
  await expect(page.getByText('Pick a customer')).toHaveCount(0)
}

/** Registers a Customer from inside the sale (Pick a customer, New customer) and has it chosen. */
export async function createCustomerInSale(
  page: Page,
  { name, phone }: { name: string; phone?: string },
): Promise<void> {
  await page.getByRole('button', { name: 'Pick a customer' }).click()
  await page.getByRole('button', { name: 'New customer' }).click()
  if (phone !== undefined) await page.getByLabel('Phone', { exact: true }).fill(phone)
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByRole('button', { name: 'Create customer' }).click()
  await expect(page.getByText('Pick a customer')).toHaveCount(0)
}

export async function saveSale(page: Page): Promise<void> {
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

/** A line's field while the line is open: the product button, or an input by its label. */
export function saleLineField(page: Page, n: number, field: SaleLineField): Locator {
  if (field === 'product') return page.getByRole('button', { name: new RegExp(`^Line ${n} product`) })
  if (field === 'gift') return page.getByRole('switch', { name: `Line ${n} gift` })
  return page.getByLabel(`Line ${n} ${field}`, { exact: true })
}

/** A line once closed: its row, named "Line N: " plus its variety. */
export function closedSaleLine(page: Page, n: number): Locator {
  return page.getByRole('button', { name: new RegExp(`^Line ${n}:`) })
}

function escapeForRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function fillSaleLine(
  page: Page,
  n: number,
  { variety, grams, gift, specialPrice }: SaleLineInput,
): Promise<void> {
  const varietyField = saleLineField(page, n, 'product')
  // The lines render only once the varieties have arrived, and `count()` below does not
  // wait: read before that, it would see no line and add a second one. "Agregar otra
  // variedad" is on screen exactly when the lines are.
  await expect(page.getByRole('button', { name: 'Add another product' })).toBeVisible()
  if ((await varietyField.count()) === 0) {
    const closedRow = closedSaleLine(page, n)
    if ((await closedRow.count()) > 0) {
      await closedRow.click()
    } else {
      await page.getByRole('button', { name: 'Add another product' }).click()
    }
  }
  await expect(varietyField).toBeVisible()
  await varietyField.click()
  // The Selector's list is a dialog of buttons on a phone and a listbox of options on a computer.
  const listName = `Line ${n} product options`
  const list = page.getByRole('dialog', { name: listName }).or(page.getByRole('listbox', { name: listName }))
  await list.getByRole('button', { name: variety }).or(list.getByRole('option', { name: variety })).click()
  await saleLineField(page, n, 'grams').fill(grams)
  if (gift === true) await page.getByLabel(`Line ${n} gift`, { exact: true }).check()
  if (specialPrice !== undefined) {
    await saleLineField(page, n, 'special price').fill(specialPrice)
  }
}
