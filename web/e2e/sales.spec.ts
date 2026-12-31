/**
 * The sales task's own end-to-end run (plan, "Order": `e2e-sales` lands last, after
 * every sales screen subtask). `flow.spec.ts` covers everything the front offered
 * before this task; this file is the seller's own journey through the three new
 * screens, against the real backend, through the built front alone — never a mock of
 * either side (PRD, M1: "no `curl` at any point").
 *
 * A phone viewport (`test.use` below), because PRD metric 1 is explicitly "from a
 * phone viewport", and because the bar's + and the tab bar only
 * show their phone shape (`Shell.tsx`'s phone bar and its +, `helpers/chrome.ts`) below
 * the design's own 900px breakpoint.
 *
 * One business proves the PRD's own metrics in sequence:
 * - The shell: the bar shows exactly Inicio, Ventas, Clientes and Variedades.
 * - "Caught before save" (3): a variety with no price that day says so and cannot be
 *   added, shown before any save is attempted. A sale with no customer that cannot be
 *   left owing is `src/screens/ventas/CollectSheet.test.tsx`'s.
 * - "Under a minute" (1): each of the three sales below — a new customer, an
 *   existing one, none — is recorded through to the toast "Sale to … saved". Its
 *   duration is not measured by any test (docs/adr/0038): the run proves the flow
 *   completes, `tapBudget.spec.ts` its tap budget.
 * - "One sale" (4) and "What I see is what I get" (2): a two-variety order with
 *   shipping charged once, where each line's price per gram shown before saving is
 *   the saved detail's, which also shows each line's total and the sale's own.
 * - "Undo leaves nothing" (5): voiding a saved sale from its detail removes it from
 *   every list. Undo on the save's toast is `src/routing/newSaleRouted.test.tsx`'s.
 * - The shell's "Nueva venta a <name>" (accounts.md) opens the form with that
 *   customer already chosen; a $0 sale (a gift line on an otherwise priced variety)
 *   needs no payment method.
 * - "Fixing" (8): assigning a customer to a sale that had none, then deleting a sale
 *   through its confirmation, naming the date and the amount.
 * - Ventas' periods (6, 7): Hoy, Semana, Mes and Fechas each sum to the sales they
 *   actually show, not just one sale's own figure, and the week runs Monday to
 *   Sunday, not "the last 7 days" — a sale dated the Monday of this week counts in
 *   Semana, one dated the Sunday right before it does not.
 * - The list answering in under 300 ms with a few hundred sales (metric 6) is not
 *   checked here: `tests/sales/test_list_cost.py` guards it by the query plan and
 *   the statement count of `GET /sales`, never by time (docs/adr/0038).
 * - Isolation (ADR-0004): a second business opening the first one's sale by its own
 *   id sees "That is gone.", never the sale itself.
 *
 * `consoleMessages` is asserted empty at the end bar one line, exactly like
 * `flow.spec.ts` (CODING_STANDARDS.md section 9: nothing personal or technical
 * belongs in the console) — the one allowed exception is spelled out where it is
 * asserted — and the browser's own storage is asserted empty too, since a sale
 * carries a customer's name, a note and an amount — exactly what section 9 forbids
 * there.
 */

import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { OWING, businessToday, seedSale, signUp } from './helpers/seed.js'
import { pickGram } from './helpers/soldBy.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { paidInCash } from './helpers/paymentMethod.js'
import { CUSTOMER, CUSTOMERS, SALE, SALES, SALE_NEW, VARIETIES, VARIETY_NEW } from '../src/routes.js'
import { expectPath } from './helpers/url.js'
import { openAllCustomers } from './helpers/openScreens.js'
import { expectToast } from './helpers/toast.js'
import { expect, test, withToastRecorder } from './fixtures.js'
import type { Locator, Page } from '@playwright/test'
import { expectBusinessNameOnPhone, signUpNewBusiness } from './helpers/signup.js'
import { setPriceDate } from './helpers/priceDate.js'
import { watchConsole } from './console.js'
import {
  chosenCustomerName,
  collectButton,
  collectChooseCustomerLink,
  collectDialog,
  customerSearchSheet,
  createCustomerInSale,
  expectNewSaleOpen,
  fillSaleLine,
  howTheyPayField,
  leaveOwing,
  lineDetailSheet,
  newSaleScreen,
  openCollect,
  openNewSale,
  payInFull,
  pickInCustomerSearch,
  productSearch,
  saleBarStatus,
  saleLineButton,
  saleQuantityField,
  saveSale,
  saveSaleButton,
  setNote,
  setShipping,
} from './helpers/sale.js'
import { settleFocusScroll } from './helpers/focusScroll.js'
import { whilePressed } from './helpers/pressed.js'
import { expectOnlyTheThemeStored } from './helpers/storage.js'
import { NBSP } from './helpers/text.js'
import { uniqueTag } from './helpers/unique.js'
import { bottomBarItems } from './helpers/chrome.js'

test.use({ viewport: { width: 390, height: 844 } }) // a phone (PRD metric 1).

interface VarietyAnswer {
  id: number
  name: string
}

function shortDate(iso: string): string {
  const [, month, day] = iso.split('-')
  return `${day}/${month}`
}

/** This test script is not the front — only `web/src` is held to "never `Date`"
 * (plan, invariants: `format/dates.ts` alone computes periods from `me.today`).
 * Plain UTC day arithmetic on an API date's digits, for this file's own fixtures,
 * the same way `uniqueTag()` names this run's own business and emails. */
function parseIso(iso: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (match === null) throw new Error(`not an ISO date: ${iso}`)
  const [, year, month, day] = match
  return { year: Number(year ?? ''), month: Number(month ?? ''), day: Number(day ?? '') }
}

function addDays(iso: string, delta: number): string {
  const { year, month, day } = parseIso(iso)
  const shifted = new Date(Date.UTC(year, month - 1, day) + delta * 86_400_000)
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`
}

function weekdayOf(iso: string): number {
  const { year, month, day } = parseIso(iso)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() // 0 = Sunday .. 6 = Saturday.
}

function lastDayOfMonth(iso: string): string {
  const { year, month } = parseIso(iso)
  const dt = new Date(Date.UTC(year, month, 0)) // day 0 of next month = last day of this one.
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

function pesos(amount: number): string {
  return `$ ${amount.toLocaleString('es-AR')}`
}

function countLabel(count: number): string {
  return `${count} ${count === 1 ? 'sale' : 'sales'}`
}

test('a seller records, undoes, fixes and isolates sales, from the front alone', async ({
  page,
  browser,
  workerServer,
}) => {
  // This test's own journey is long. Under load (backend suite looping beside it) it
  // ran past its former 90 s, so the ceiling is 240 s: raised, never lowered (GH-110).
  test.setTimeout(240_000)

  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  const ownerEmail = `duena-ventas-${uniqueTag()}@example.com`
  const businessName = `Vivero Jacarandá ${uniqueTag()}`

  // Accept a new-business invitation.
  await signUpNewBusiness(page, { businessName, email: ownerEmail })
  await expectBusinessNameOnPhone(page, businessName)

  // Two priced varieties and one with no price at all, for the "no price that day"
  // check below. Jazmín's own price is backdated well before this run's own week
  // and month (`effectiveFrom`), since it is the one variety the periods and
  // perf sections below seed sales for on dates before today — a default "Rige
  // desde" of today would leave those earlier dates with no price of their own.
  async function addVariety(name: string, listPrice?: string, effectiveFrom?: string): Promise<void> {
    await page.goto(VARIETIES)
    await page.getByRole('link', { name: 'New product' }).click()
    await expectPath(page, VARIETY_NEW)
    // The exact fill below is what waits for the form: an earlier screen's "Edit name" button is not a "Name" field.
    await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(name)
    await pickGram(page)
    await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
    if (listPrice === undefined) return
    await page.getByRole('link', { name: new RegExp(name) }).click()
    await page.getByRole('link', { name: 'New price' }).click()
    if (effectiveFrom !== undefined) await setPriceDate(page, effectiveFrom)
    await page.getByLabel(/^List price/).fill(listPrice)
    await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  }
  await addVariety('Jazmín', '500', '2000-01-01')
  await addVariety('Lirio', '300')
  await addVariety('Mimosa')

  await page.goto(SALES)

  // Shell metric: the bar shows exactly Inicio, Ventas, Clientes and Variedades, in that
  // order — the mobile bottom bar at this viewport (`Shell.tsx`'s phone bar, `bottomBar`;
  // the side rail, `.riel-lateral`, shares the same `aria-label` but is hidden here).
  await expect(bottomBarItems(page)).toHaveText([
    'Home',
    'Sales',
    'Customers',
    'Products',
  ])

  // --- Sale A: caught-before-save, a new customer, two varieties, one shipping. ---
  // The phone's entry, the bar's +: at this viewport the side rail's own "New sale" link is hidden.
  await openNewSale(page, 'bar')
  await expectPath(page, SALE_NEW)
  const todayIso = await businessToday(page)

  const varieties: VarietyAnswer[] = await (
    await page.request.get(`/api/products?on=${todayIso}`)
  ).json()
  const jazmin = varieties.find((variety) => variety.name === 'Jazmín')
  if (jazmin === undefined) throw new Error('Jazmín missing from GET /api/products?on=')
  const jazminId = jazmin.id

  // A variety with no price that day cannot be added: its row says so and offers no +.
  await productSearch(page).fill('Mimosa')
  await expect(newSaleScreen(page).getByText('No price', { exact: true })).toBeVisible()
  await expect(newSaleScreen(page).getByRole('button', { name: 'Add Mimosa', exact: true })).toHaveCount(0)
  await productSearch(page).fill('')

  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '10' })
  await fillSaleLine(page, 2, { variety: 'Lirio', grams: '20' })

  // A brand-new customer, created from inside the sheet, without leaving the sale.
  await createCustomerInSale(page, { name: 'Carla Pérez', phone: '+5491155550010' })
  await expect(chosenCustomerName(page, 'Carla Pérez')).toBeVisible()

  // The live preview, before saving: each line's price, and the bar's item count and total.
  await expect(saleLineButton(page, 'Jazmín')).toContainText('$ 500')
  await expect(saleLineButton(page, 'Lirio')).toContainText('$ 300')
  await expect(saleBarStatus(page)).toContainText('2 items')
  await expect(saleBarStatus(page)).toContainText('$ 11.000') // 5.000 + 6.000, before shipping.

  await setShipping(page, '1000')
  await setNote(page, 'Pedido para el grupo')
  await payInFull(page, 'Cash')
  await expect(collectDialog(page)).toContainText('$ 12.000') // 5.000 + 6.000 + 1.000 shipping.

  // A save lands on the place the sale started from (Sales, for the bar's +), with the toast.
  await saveSale(page)
  await expectPath(page, SALES)
  await expect(page.getByText('Sale to Carla Pérez saved')).toBeVisible()

  // The detail is one tap from the list; it shows what the API answered, line for line.
  await page.getByRole('link', { name: /Carla Pérez/ }).first().click()
  await expectPath(page, SALE)
  await expect(page.locator('.cifra-xl')).toHaveText('$ 12.000')
  const detailLines = page.getByRole('region', { name: 'Detail' }).getByRole('listitem')
  const detailJazmin = detailLines.filter({ hasText: 'Jazmín' })
  await expect(detailJazmin).toContainText('$ 500')
  await expect(detailJazmin).toContainText('$ 5.000')
  const detailLirio = detailLines.filter({ hasText: 'Lirio' })
  await expect(detailLirio).toContainText('$ 300')
  await expect(detailLirio).toContainText('$ 6.000')
  await expect(page.getByText('Shipping charged')).toBeVisible()
  await expect(page.getByText('$ 1.000')).toBeVisible()
  await expect(page.getByText('Pedido para el grupo')).toBeVisible()
  await expect(page.getByText('Carla Pérez')).toBeVisible()

  // Undo on the landing is the routed case's (e); here the sale is voided from its detail: nothing of it survives.
  await page.getByRole('button', { name: 'Void' }).click()
  await expectToast(page, 'Sale deleted', () => page.getByRole('button', { name: 'Yes, void' }).click())
  await expectPath(page, SALES)
  await expect(page.getByText('0 sales')).toBeVisible()
  await expect(page.getByText("You haven't recorded any sales in this period yet.")).toBeVisible()

  // --- Sale B: "Nueva venta a <name>", a gift line, no payment needed for $0. ---
  await page.goto(CUSTOMERS)
  await openAllCustomers(page)
  await page.getByRole('link', { name: 'Carla Pérez' }).first().click()
  await openNewSale(page, { customer: 'Carla Pérez' })
  await expectPath(page, SALE_NEW)
  // Already chosen, no picking needed: fetched by id (keys.saleFormCustomer), not
  // carried along in history state (plan, invariants).
  await expect(chosenCustomerName(page, 'Carla Pérez')).toBeVisible()

  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '4', gift: true })
  await saleLineButton(page, 'Jazmín').click()
  await expect(lineDetailSheet(page).getByLabel('Special price', { exact: true })).toBeDisabled()
  await lineDetailSheet(page).getByRole('button', { name: 'Done', exact: true }).click()

  // A $0 sale — a gift line marked by hand on a variety that does have a price
  // (Jazmín): saving is never blocked for a missing payment method when the total
  // is $0.
  await expect(saleBarStatus(page)).toContainText('$ 0')
  await openCollect(page)
  await expect(saveSaleButton(page)).toBeEnabled()
  await saveSale(page)
  // Started from the Customer's file, so that is where the save lands.
  await expectPath(page, CUSTOMER)
  await expect(page.getByText('Sale to Carla Pérez saved')).toBeVisible()
  await page.goto(SALES)
  await page.getByRole('link', { name: /Carla Pérez/ }).first().click()
  await expectPath(page, SALE)
  const saleBUrl = page.url()
  await expect(page.locator('.cifra-xl')).toHaveText('$ 0')
  await expect(page.getByRole('button', { name: 'Assign customer' })).toHaveCount(0) // already has one.

  // --- Sale C: no customer, assigned afterwards, then deleted. ---
  await page.goto(SALES)
  await openNewSale(page, 'bar')
  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '2' })
  await payInFull(page, 'Cash')
  await saveSale(page)
  await expectPath(page, SALES)
  await expect(page.getByText('Sale to No customer saved')).toBeVisible()
  await page.getByRole('link', { name: /No customer/ }).first().click()
  await expectPath(page, SALE)
  // The address moves before the detail is drawn: until its button shows, the list's "No customer" is still up.
  await expect(page.getByRole('button', { name: 'Assign customer' })).toBeVisible()
  await expect(page.getByText('No customer')).toBeVisible()

  // Assigning a customer: the sheet never offers "No customer" here.
  await page.getByRole('button', { name: 'Assign customer' }).click()
  await expect(page.getByRole('button', { name: 'No customer' })).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('Carla')
  await expectToast(page, 'Customer assigned', () => page.getByRole('button', { name: /Carla Pérez/ }).click())
  await expect(page.getByRole('button', { name: 'Assign customer' })).toHaveCount(0)

  // Void, confirmed with the date and the amount, then gone from the list.
  await page.getByRole('button', { name: 'Void' }).click()
  await expect(
    page.getByRole('alertdialog', {
      name: `Delete the sale of $ 1.000 from ${shortDate(todayIso)}? 2${NBSP}g go back to stock.`,
    }),
  ).toBeVisible()
  await expectToast(page, 'Sale deleted', () => page.getByRole('button', { name: 'Yes, void' }).click())
  await expectPath(page, SALES)

  // --- Ventas' periods: sums across several sales, and the Monday-to-Sunday week
  // edge. Only the $0 gift sale (Sale B, dated today) is left from the form so far;
  // two more are seeded directly through the API (no need to drive the whole form
  // again) to prove a period's total is an actual sum, not one sale's own figure,
  // and that the week is Monday-to-Sunday, never "the last 7 days". ---
  async function seedSale(date: string, grams: string): Promise<void> {
    const response = await page.request.post('/sales', {
      headers: FRONT_HEADER,
      data: {
        date,
        customer_id: null,
        shipping_charged: 0,
        note: null,
        payment: await paidInCash(page),
        lines: [{ product_id: jazminId, quantity: grams, gift: false, special_price: null }],
      },
    })
    expect(response.ok()).toBe(true)
  }

  const mondayOffset = weekdayOf(todayIso) === 0 ? -6 : 1 - weekdayOf(todayIso)
  const mondayIso = addDays(todayIso, mondayOffset)
  const sundayBeforeIso = addDays(mondayIso, -1)
  const sundayEndIso = addDays(mondayIso, 6)
  const monthStartIso = `${todayIso.slice(0, 7)}-01`
  const monthEndIso = lastDayOfMonth(todayIso)

  const activeSales: { date: string; total: number }[] = [{ date: todayIso, total: 0 }] // Sale B.
  async function seedAndTrack(date: string, grams: string, total: number): Promise<void> {
    await seedSale(date, grams)
    activeSales.push({ date, total })
  }
  await seedAndTrack(todayIso, '2', 1000) // today again: the period's total is a sum.
  await seedAndTrack(mondayIso, '6', 3000) // this week's own Monday: inside Semana.
  await seedAndTrack(sundayBeforeIso, '8', 4000) // the Sunday right before: outside it.

  function expectedFor(start: string, end: string): { count: number; total: number } {
    const included = activeSales.filter((sale) => sale.date >= start && sale.date <= end)
    return { count: included.length, total: included.reduce((sum, sale) => sum + sale.total, 0) }
  }

  // The Sales summary header names the view and carries the count in its level-2 heading ("Week ·
  // 3 sales"), and the period total sits in the same group; both are read by role and name.
  const summary = page.getByRole('group', { name: 'Sales summary' })
  async function expectHeader(view: string, figures: { count: number; total: number }) {
    await expect(page.getByRole('heading', { level: 2, name: `${view} · ${countLabel(figures.count)}` })).toBeVisible()
    await expect(summary.getByText(pesos(figures.total), { exact: true })).toBeVisible()
  }

  await page.goto(SALES)
  await expectHeader('Today', expectedFor(todayIso, todayIso))

  await page.getByRole('button', { name: 'Week' }).click()
  await expectHeader('Week', expectedFor(mondayIso, sundayEndIso))

  await page.getByRole('button', { name: 'Month' }).click()
  const mes = expectedFor(monthStartIso, monthEndIso)
  await expectHeader('Month', mes)

  await page.getByRole('button', { name: 'Dates' }).click()
  // Fechas opens on the current month's own range too (Ventas.tsx: its `custom`
  // state starts as `monthRange(me.today)`), so it answers exactly like Mes here.
  await expectHeader('Dates', mes)

  // --- Isolation: a second business can never reach the first one's sale. ---
  const otherContext = await withToastRecorder(browser.newContext({ baseURL: workerServer.url }))
  const otherPage = await otherContext.newPage()
  watchConsole(otherPage, consoleMessages)
  await signUpNewBusiness(otherPage, {
    businessName: `Otro negocio ${uniqueTag()}`,
    email: `otra-${uniqueTag()}@example.com`,
  })

  await otherPage.goto(saleBUrl)
  await expect(otherPage.getByText('That is gone.')).toBeVisible()
  await otherPage.getByRole('link', { name: 'Back to Sales' }).click()
  await expectPath(otherPage, SALES)
  await otherContext.close()

  // Nothing personal or technical reaches the console or the browser's own storage
  // (CODING_STANDARDS.md section 9, in the browser too).
  await expectOnlyTheThemeStored(page)

  // Every browser logs a generic "Failed to load resource: 404" line for any fetch
  // that comes back non-2xx, app code notwithstanding: the one unavoidable message
  // here is the isolation check just above (`GET /sales/<id>` from a business that
  // doesn't own it), which carries no id, name, note or amount — exactly what
  // ADR-0004's 404 is for. Anything else in the console still fails this assertion.
  //
  // `GET /customers/{id}/account` (`payments-front`) is wired by `payments-api` into
  // `app/main.py` on this branch (`payments-e2e`, after every payments subtask is
  // merged), so "Sale B"'s customer card above no longer 404s on its own account view.
  const RESOURCE_404 = 'error: Failed to load resource: the server responded with a status of 404 (Not Found)'
  expect(consoleMessages).toEqual([RESOURCE_404])
})

test('the Regalo switch is checked by a real tap, shows a press without flipping, and is inert when disabled', async ({
  page,
}) => {
  await signUpNewBusiness(page, {
    businessName: `Vivero del Regalo ${uniqueTag()}`,
    email: `duena-regalo-${uniqueTag()}@example.com`,
  })
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(SALE_NEW)
  await expectNewSaleOpen(page)
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })

  await saleLineButton(page, 'Rosa').click()
  const regalo = lineDetailSheet(page).getByLabel('Gift', { exact: true })
  const row = page.locator('.opcion-interruptor')
  await expect(row).toHaveCount(1)
  await expect(regalo).not.toBeChecked()

  // A real tap, never forced: once on the track, once on the end of the label's text.
  async function tapAt(selector: string, fromRight: number | null): Promise<void> {
    const box = await page.locator(selector).boundingBox()
    if (box === null) throw new Error(`${selector} has no box`)
    const x = fromRight === null ? box.x + box.width / 2 : box.x + box.width - fromRight
    await page.mouse.click(x, box.y + box.height / 2)
  }
  await tapAt('.opcion-interruptor__pista', null)
  await expect(regalo).toBeChecked()
  await tapAt('.opcion-interruptor__texto', 2)
  await expect(regalo).not.toBeChecked()

  // A press scrolls and then holds the pointer where the switch was, so a field's owed scroll goes first.
  await settleFocusScroll(page)
  const enabled = await whilePressed(page, '.opcion-interruptor')
  expect(enabled.resting.transform).toBe('none')
  expect(enabled.pressed.transform, 'the switch is not scaled while pressed').toBe('none')
  expect(
    enabled.pressed.fill !== enabled.resting.fill || enabled.pressed.boxShadow !== enabled.resting.boxShadow,
    'the switch changes its fill while pressed',
  ).toBe(true)
  await expect(regalo).not.toBeChecked()

  // A special price makes the gift inert: pressing it shows nothing and changes nothing.
  await lineDetailSheet(page).getByLabel('Special price', { exact: true }).fill('500')
  await expect(regalo).toBeDisabled()
  await settleFocusScroll(page)
  const inactive = await whilePressed(page, '.opcion-interruptor')
  expect(inactive.pressed.transform).toBe('none')
  expect(inactive.pressed.fill, 'a disabled switch keeps its fill').toBe(inactive.resting.fill)
  expect(inactive.pressed.boxShadow).toBe(inactive.resting.boxShadow)
  await expect(regalo).toBeDisabled()
  await expect(regalo).not.toBeChecked()
})

test('"Owes it" with no Customer: Collect leads to the search and comes back to save the debt', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Vivero del Fiado ${uniqueTag()}`,
    email: `duena-fiado-${uniqueTag()}@example.com`,
  })
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  const created = await page.request.post('/customers', { headers: FRONT_HEADER, data: { name: 'Ana Fiado', phone: null, vip: false } })
  expect(created.ok()).toBe(true)

  await page.goto(SALES)
  await openNewSale(page, 'bar')
  await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
  await leaveOwing(page)

  const link = collectChooseCustomerLink(page)
  await expect(link).toBeVisible()
  const box = await link.boundingBox()
  if (box === null) throw new Error('"Choose a customer" has no box')
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)
  await link.click()

  await expect(customerSearchSheet(page)).toBeVisible()
  await expect(collectDialog(page)).toHaveCount(0)
  await pickInCustomerSearch(page, 'Ana Fiado')

  // Collect is back by itself, still on "Owes it", naming the Customer.
  await expect(collectDialog(page)).toBeVisible()
  await expect(howTheyPayField(page)).toContainText('Owes it')
  await expect(collectDialog(page).getByText('Ana Fiado', { exact: true })).toBeVisible()
  await expect(link).toHaveCount(0)

  await saveSale(page)
  await expectPath(page, SALES)
  await expect(page.getByText('Sale to Ana Fiado saved')).toBeVisible()

  await page.goto(CUSTOMERS)
  await openAllCustomers(page)
  await page.getByRole('link', { name: 'Ana Fiado' }).first().click()
  await expectPath(page, CUSTOMER)
  await expect(page.getByText(/Owes you\s*\$ 2\.000/).first()).toBeVisible()
  await expectOnlyTheThemeStored(page)
  expect(consoleMessages).toEqual([])
})

test.describe('the computer register at 1280x600', () => {
  test.use({ viewport: { width: 1280, height: 600 } })

  const LONG_NAME = 'Lirio oriental de tallo largo en maceta de barro'

  async function addProduct(page: Page, name: string, price: number): Promise<void> {
    const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name } })
    expect(registered.ok(), await registered.text()).toBe(true)
    const product: { id: number } = await registered.json()
    const priced = await page.request.post(`/api/products/${product.id}/prices`, {
      headers: FRONT_HEADER,
      data: { effective_from: await businessToday(page), list_price: price },
    })
    expect(priced.ok(), await priced.text()).toBe(true)
  }

  async function boxOf(locator: Locator): Promise<{ x: number; y: number; right: number; bottom: number }> {
    const box = await locator.boundingBox()
    if (box === null) throw new Error('no box')
    return { x: box.x, y: box.y, right: box.x + box.width, bottom: box.y + box.height }
  }

  /** The room a control keeps from an edge or divider (`--espacio-sm`), less sub-pixel rounding. */
  const ROOM = 8 - 0.5

  test('three lines show their quantity and total, the bar stays in view and no control touches a divider', async ({ page }) => {
    await signUp(page, 'registro')
    await addProduct(page, 'Rosa', 1000)
    await addProduct(page, 'Jazmín', 500)
    await addProduct(page, LONG_NAME, 300)
    await page.goto(SALE_NEW)
    await expectNewSaleOpen(page)
    const lines: [string, string, number][] = [
      ['Rosa', '5', 5000],
      ['Jazmín', '12', 6000],
      [LONG_NAME, '2', 600],
    ]
    for (const [index, [name, quantity]] of lines.entries()) {
      await fillSaleLine(page, index + 1, { variety: name, grams: quantity })
    }
    const panel = newSaleScreen(page)
    const items = panel.getByRole('listitem')
    await expect(items).toHaveCount(lines.length)
    for (const [name, quantity, total] of lines) {
      const line = items.filter({ has: page.getByRole('button', { name: `Edit ${name}`, exact: true }) })
      await expect(saleQuantityField(page, name)).toHaveValue(quantity)
      await expect(line.getByText(pesos(total), { exact: true })).toHaveCount(1)
    }

    await expect(collectButton(page)).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)).toBeLessThanOrEqual(0)

    const edges = await boxOf(panel)
    for (const control of await panel.getByRole('button').or(panel.getByRole('textbox')).or(panel.getByRole('combobox')).all()) {
      const box = await boxOf(control)
      expect(box.x - edges.x, 'from the panel edge at the left').toBeGreaterThanOrEqual(ROOM)
      expect(edges.right - box.right, 'from the panel edge at the right').toBeGreaterThanOrEqual(ROOM)
    }
    // Each line ends in a divider and starts under the previous one's. A line and its controls are read in one
    // go: the focused field is scrolled into place after a delay, which would move the panel between two reads.
    for (const item of await items.all()) {
      const rooms = await item.evaluate((element) => {
        const line = element.getBoundingClientRect()
        return Array.from(element.querySelectorAll('button, input'), (control) => {
          const box = control.getBoundingClientRect()
          return { above: box.top - line.top, below: line.bottom - 1 - box.bottom }
        })
      })
      expect(rooms, 'the name, −, the field and +').toHaveLength(4)
      for (const { above, below } of rooms) {
        expect(above, 'from the divider above').toBeGreaterThanOrEqual(ROOM)
        expect(below, 'from the divider below').toBeGreaterThanOrEqual(ROOM)
      }
    }
    // The bar's divider is the top border of the panel's last child: Collect sits under it, and the scroll area's
    // last control above it once scrolled to the very end (merely in view, it would sit flush, with more to scroll).
    const details = panel.getByRole('button', { name: /^Date, shipping and note/ })
    const room = await details.evaluate((button) => {
      for (let el: Element | null = button; el; el = el.parentElement) el.scrollTop = el.scrollHeight
      const bar = button.closest('section')?.lastElementChild
      if (!bar) throw new Error('no bar')
      return bar.getBoundingClientRect().top - button.getBoundingClientRect().bottom
    })
    expect(room, 'from the bar divider').toBeGreaterThanOrEqual(ROOM)
  })

  test('on an empty sale the Customer popup is whole and the focused field leaves its label clear', async ({ page }) => {
    await signUp(page, 'popup')
    await addProduct(page, 'Rosa', 1000)
    const today = await businessToday(page)
    for (const name of ['Ana', 'Bruno', 'Carla', 'Delia', 'Ema']) {
      const created = await page.request.post('/customers', { headers: FRONT_HEADER, data: { name, phone: null, vip: false } })
      expect(created.ok(), await created.text()).toBe(true)
      const customer: { id: number } = await created.json()
      await seedSale(page, { customerId: customer.id, date: today, lines: [{ product: 'Rosa', quantity: '1' }], payment: OWING })
    }
    await page.goto(SALE_NEW)
    await expectNewSaleOpen(page)

    const panel = newSaleScreen(page)
    const field = panel.getByRole('combobox', { name: 'Customer' })
    await field.click()
    const list = panel.getByRole('listbox')
    await expect(list.getByRole('option')).not.toHaveCount(0)
    await expect(list).toBeVisible()

    const label = panel.getByText('Customer', { exact: true })
    const labelBox = await boxOf(label)
    expect((await boxOf(field)).y, 'the field starts under its label').toBeGreaterThanOrEqual(labelBox.bottom)
    // The label is what is painted where it is: neither covered nor scrolled away.
    expect(
      await label.evaluate((element) => {
        const box = element.getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        return hit === element || element.contains(hit)
      }),
      'the label is uncovered',
    ).toBe(true)

    // A clipped popup still counts as visible, so what is painted at its own corners is asked.
    expect(
      await list.evaluate((element) => {
        const popup = element.parentElement as HTMLElement
        const box = popup.getBoundingClientRect()
        const painted = (x: number, y: number) => popup.contains(document.elementFromPoint(x, y))
        return painted(box.x + box.width / 2, box.y + 2) && painted(box.x + box.width / 2, box.bottom - 2)
      }),
      'the popup is whole',
    ).toBe(true)
  })
})
