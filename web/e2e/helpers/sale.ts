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
import { choosePaymentMethod } from './paymentMethod.js'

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

/** Opens New sale from `from`; a sale opens with no customer chosen. */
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

/** The Paid radio of How it was paid. */
export function paidOption(page: Page): Locator {
  return page.getByRole('radio', { name: 'Paid' })
}

/** The Owing radio of How it was paid. */
export function owingOption(page: Page): Locator {
  return page.getByRole('radio', { name: 'Owing' })
}

/** Every payment radio of the sale, unnamed: a spec that walks them all. */
export function paymentOptions(page: Page): Locator {
  return page.getByRole('radio')
}

/** The sale's Shipping field. */
export function shippingField(page: Page): Locator {
  return page.getByLabel('Shipping', { exact: true })
}

/** The sale's Note field. */
export function noteField(page: Page): Locator {
  return page.getByLabel('Note', { exact: true })
}

/** The sale's Date field. */
export function saleDateField(page: Page): Locator {
  return page.getByLabel('Date', { exact: true })
}

/** The button that adds another product line to the sale. */
export function addLineButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Add another product' })
}

/** The button that opens the customer picker from the sale. */
export function pickCustomerButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Pick a customer' })
}

/** The customer picker's title, while the picker is up. */
export function customerPickerTitle(page: Page): Locator {
  return page.getByText('Pick a customer')
}

/** The sale's Expense button. */
export function saleExpenseButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Expense', exact: true })
}

/**
 * The figure of the sale's total. It finds the element by the old form's label and an xpath
 * sibling; the flip of New sale decides what it points to.
 */
export function saleTotal(page: Page): Locator {
  return page.getByText('Sale total', { exact: true }).locator('xpath=following-sibling::span[1]')
}

/**
 * The selector of the sale's lines area, for a spec that walks the page's DOM in `evaluate`, where
 * no Locator can go. It is an old-form class; the flip decides what it points to.
 */
export const SALE_LINES_SELECTOR = '.nueva-venta__lineas'

/** The sale's pinned footer. It finds the element by an old-form class; the flip decides what it points to. */
export function saleFooter(page: Page): Locator {
  return page.locator('.nueva-venta__pie')
}

/** The sale's header. It finds the element by an old-form class; the flip decides what it points to. */
export function saleHeader(page: Page): Locator {
  return page.locator('.nueva-venta__cabecera')
}

/** The sale's scrolling lines area. It finds the element by an old-form class; the flip decides what it points to. */
export function saleLinesScroller(page: Page): Locator {
  return page.locator('.nueva-venta__disposicion')
}

/**
 * The line that is open for editing; a caller filters it by the line's product. It finds the
 * element by an old-form class; the flip decides what it points to.
 */
export function openSaleLine(page: Page): Locator {
  return page.locator('.nueva-venta__linea--abierta')
}

/** A line's total. It finds the element by an old-form class; the flip decides what it points to. */
export function saleLineTotal(page: Page): Locator {
  return page.locator('.nueva-venta__linea-total')
}

/** The name of the customer chosen for the sale. It finds the element by an old-form class; the flip decides what it points to. */
export function chosenCustomerName(page: Page): Locator {
  return page.locator('.lista-clientes__nombre')
}

/**
 * The phone of the customer chosen for the sale, on the page or inside `scope` (the chosen chip).
 * It finds the element by an old-form class; the flip decides what it points to.
 */
export function chosenCustomerPhone(scope: Page | Locator): Locator {
  return scope.locator('.nueva-venta__cliente-telefono')
}

/** Marks the sale as paid in full with `method`. */
export async function payInFull(page: Page, method: 'Cash' | 'Transfer'): Promise<void> {
  await paidOption(page).check()
  await choosePaymentMethod(page, method)
}

/** Leaves the sale owing. */
export async function leaveOwing(page: Page): Promise<void> {
  await owingOption(page).check()
}

export async function setShipping(page: Page, amount: string): Promise<void> {
  await shippingField(page).fill(amount)
}

export async function setNote(page: Page, note: string): Promise<void> {
  await noteField(page).fill(note)
}

export async function setSaleDate(page: Page, isoDate: string): Promise<void> {
  await saleDateField(page).fill(isoDate)
}

/** Adds another product line. */
export async function addLine(page: Page): Promise<void> {
  await addLineButton(page).click()
}

/** Opens the Expense from the sale, once its dialog is up. */
export async function openSaleExpense(page: Page): Promise<void> {
  await saleExpenseButton(page).click()
  await expect(page.getByRole('dialog', { name: 'Add expense' })).toBeVisible()
}
