/**
 * The tap budget (PRD criterion 1; metric "Taps"), measured from each phone tab root: the
 * expense form opens in two taps from Home (the Analysis segment, then "Record expense") and three
 * from Sales, Customers and Products, one from Gastos; Settings in one from each phone Tab root
 * (the avatar; phone Gastos is a detail screen with no avatar and no figure, owner's decision on
 * #724); a stock entry and a stock withdrawal in three on the phone (Products, Stock, then the action; two
 * from Products itself) and in two on a computer, which has no segment; Publish catalog in two (the Products tab, then the button, ending on the "Catalog published" toast). A
 * computer never takes more taps than the phone. Collecting from Customers on the phone is one slide and one tap, the slide
 * counted apart. A tap is a click this spec makes through `tap()`, or the touch tap after a slide, so the count is of what a seller
 * does, not of what the code calls. One expense is also recorded from the Expenses card on
 * Analysis, and the form's exit goes back by history to the screen that opened it.
 */

import { expectPath } from './helpers/url.js'
import { openStockSegment } from './helpers/stockSegment.js'
import { expensesCard } from './helpers/openScreens.js'
import { readyToPublish } from './helpers/readyToPublish.js'
import {
  ANALYSIS,
  CUSTOMER,
  CUSTOMERS,
  CUSTOMER_PAYMENT,
  EXPENSES,
  EXPENSE_NEW,
  HOME,
  SALES,
  SALE_NEW,
  SETTINGS,
  SETTINGS_INTEGRATIONS,
  SETTINGS_PAYMENT_METHODS,
  SETTINGS_PRICES,
  STOCK_ENTRY_NEW,
  VARIETIES,
  VARIETY,
  SCREENS,
  WITHDRAWAL_NEW,
  kindOf,
} from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import type { Locator, Page } from '@playwright/test'
import { signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { seedRecords, seedSale, signUp } from './helpers/seed.js'
import { slideAndCollect } from './helpers/slideRow.js'
import { paidInCash } from './helpers/paymentMethod.js'
import { uniqueTag } from './helpers/unique.js'
import { servedCountry } from './helpers/phoneCountries.js'
import { changeCustomerButton, collectButton, customerSearchSheet, expectNewSaleOpen, howTheyPayField, saveSaleButton } from './helpers/sale.js'
import { bottomBar, newSaleEntry, newSaleEntryComputer, railSettingsLink, settingsEntry } from './helpers/chrome.js'
import { settingsShortcut } from './helpers/settingsHome.js'


const PHONE = { width: 390, height: 844 }
const COMPUTER = { width: 1280, height: 920 }

/** Roots a seller can be standing on: the four tabs, Analysis (a root on both viewports, with its avatar) and
 * Gastos (a root on a computer only). */
const ROOTS = [HOME, SALES, CUSTOMERS, VARIETIES, ANALYSIS, EXPENSES] as const

/** Where the expense form's budget is measured: Analysis is left out, its Expenses card is the one-tap entry
 * the next test records through and a computer reaches it in two. */
const EXPENSE_ROOTS = ROOTS.filter((root) => root !== ANALYSIS)

test('every root the registry shows on the phone is measured by this spec', () => {
  const phoneRoots = SCREENS.filter((entry) => kindOf(entry, 'phone') === 'root').map((entry) => entry.path)
  expect(phoneRoots.length).toBeGreaterThan(1)
  for (const path of phoneRoots) expect(ROOTS, path).toContain(path)
})

interface Counter {
  taps: number
  slides?: number
}

async function tap(counter: Counter, target: Locator): Promise<void> {
  counter.taps += 1
  await target.click()
}

/** "Collect" on the debtor's row in Customers: a click on a computer, one slide and one tap on the phone. */
async function collectInCustomers(page: Page, counter: Counter, computer: boolean): Promise<void> {
  if (computer) return tap(counter, page.getByRole('link', { name: 'Collect from Carla Toques' }).first())
  counter.slides = (counter.slides ?? 0) + 1
  counter.taps += 1
  await slideAndCollect(page, 'Carla Toques')
}

/** The Home | Analysis segment's "Analysis" option. */
function analysisOption(page: Page): Locator {
  return page.getByRole('group', { name: 'Home view' }).getByRole('link', { name: 'Analysis' })
}

/** Opens the expense form from wherever the seller is, the way the viewport allows;
 * returns the taps it took. */
async function openExpenseForm(page: Page, computer: boolean): Promise<number> {
  const counter: Counter = { taps: 0 }
  const here = new URL(page.url()).pathname
  if (here === EXPENSES) {
    await tap(counter, page.getByRole('link', { name: 'Add expense' }))
  } else if (computer) {
    await tap(counter, page.locator('.riel-lateral').getByRole('link', { name: 'Expenses' }))
    await tap(counter, page.getByRole('link', { name: 'Add expense' }))
  } else {
    // The phone: Home's segment leads to Analysis, whose Expenses card holds "Record expense".
    if (here !== HOME) await viaTab(page, counter, false, 'Home')
    await tap(counter, analysisOption(page))
    await tap(counter, expensesCard(page).getByRole('link', { name: 'Record expense' }))
  }
  await expectPath(page, EXPENSE_NEW)
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible()
  return counter.taps
}

test('the expense form opens within the tap budget from every tab root, phone and computer', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  await signUpNewBusiness(page, { businessName: `Flores del Gasto ${uniqueTag()}`, email: `duena-gasto-${uniqueTag()}@example.com` })

  const taps: Record<'phone' | 'computer', Record<string, number>> = { phone: {}, computer: {} }
  for (const [device, size] of [
    ['phone', PHONE],
    ['computer', COMPUTER],
  ] as const) {
    await page.setViewportSize(size)
    for (const root of EXPENSE_ROOTS) {
      await page.goto(root)
      taps[device][root] = await openExpenseForm(page, device === 'computer')
    }
  }

  for (const root of EXPENSE_ROOTS) {
    const phone = taps.phone[root]
    const computer = taps.computer[root]
    expect(computer, `computer, from ${root}`).toBeLessThanOrEqual(phone ?? 0)
  }
  expect(taps.phone[HOME]).toBe(2)
  expect(taps.phone[SALES]).toBe(3)
  expect(taps.phone[CUSTOMERS]).toBe(3)
  expect(taps.phone[VARIETIES]).toBe(3)
  expect(taps.phone[EXPENSES]).toBe(1)
  expect(consoleMessages).toEqual([])
})

test('a seller records an expense from the Expenses card and Close goes back to where the form was opened', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await page.setViewportSize(PHONE)

  await signUpNewBusiness(page, { businessName: `Flores de la Tarjeta ${uniqueTag()}`, email: `duena-tarjeta-${uniqueTag()}@example.com` })

  await analysisOption(page).click()
  await expensesCard(page).getByRole('link', { name: 'Record expense' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expectPath(page, ANALYSIS)

  await expensesCard(page).getByRole('link', { name: 'Record expense' }).click()
  await page.getByRole('button', { name: /^Category/ }).click()
  await page.getByRole('button', { name: 'Packaging', exact: true }).click()
  await page.getByLabel('Amount', { exact: true }).fill('3200')
  await page.getByLabel('Details (optional)', { exact: true }).fill('Cajas de cartón')
  await expectToast(page, 'Expense saved', async () => {
    await page.getByRole('button', { name: /^Save expense/ }).click()
    await expectPath(page, ANALYSIS)
  })

  await expensesCard(page).getByRole('link', { name: 'See expenses' }).click()
  await expectPath(page, EXPENSES)
  await expect(page.getByText('Cajas de cartón')).toBeVisible()
  expect(consoleMessages).toEqual([])
})

/** Goes to a tab through the bar or the sidebar, one tap, unless the seller is already there. */
async function viaTab(page: Page, counter: Counter, computer: boolean, label: string): Promise<void> {
  const nav = computer ? page.locator('.riel-lateral') : bottomBar(page)
  await tap(counter, nav.getByRole('link', { name: label, exact: true }))
}

/** On a computer Variedades selects its first variety on its own (no tap): wait for that to land, so
 * a tap on a link of the list is never overtaken by the automatic replace. */
async function settled(page: Page, computer: boolean): Promise<void> {
  if (computer) await expectPath(page, VARIETY)
}

/** The phone's Stock segment, one tap; a computer has no segment and takes none. */
async function viaStock(page: Page, counter: Counter, computer: boolean): Promise<void> {
  if (computer) return
  counter.taps += 1
  await openStockSegment(page)
}

/** The most taps a seller needs for each action on the phone; the computer's are never more. */
function phoneBudget(key: string): number {
  if (key.startsWith('sale') || key.startsWith('payment') || key.startsWith('settings')) return 1
  return key.startsWith('stock entry') || key.startsWith('withdrawal') ? 3 : 2
}

test('the sale form, Registrar cobro, Publish within 2 taps and a stock entry open within the tap budget', async ({ page }) => {
  test.setTimeout(180_000)
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUp(page, 'Toques')
  await seedRecords(page, 'Carla Toques')
  // Once, outside every counter: the Bot settings saved and tested, so the tap publishes.
  await readyToPublish(page)

  const taps: Record<string, Record<'phone' | 'computer', number>> = {}
  const measure = (key: string, device: 'phone' | 'computer', count: number): void => {
    taps[key] = { ...(taps[key] ?? { phone: 0, computer: 0 }), [device]: count }
  }
  /** The slides each collect took on the phone; a computer has none. */
  const slides: Record<string, number> = {}

  for (const [device, size] of [['phone', PHONE], ['computer', COMPUTER]] as const) {
    await page.setViewportSize(size)
    const computer = device === 'computer'
    for (const root of ROOTS) {
      const label = `${device} from ${root}`

      await page.goto(root)
      let counter: Counter = { taps: 0 }
      // On a computer Variedades lands on a variety's card, which keeps the rail's "New sale".
      await settled(page, computer && root === VARIETIES)
      // The phone's entry is the bar's + (shown on every screen with the bar, Gastos included);
      // the computer's is the rail's "New sale".
      await tap(counter, computer ? newSaleEntryComputer(page) : newSaleEntry(page))
      await expectPath(page, SALE_NEW)
      await expectNewSaleOpen(page)
      measure(`sale ${root}`, device, counter.taps)

      if (root === HOME || root === CUSTOMERS) {
        await page.goto(root)
        counter = { taps: 0 }
        if (root === CUSTOMERS) await collectInCustomers(page, counter, computer)
        else await tap(counter, page.getByRole('link', { name: 'Collect from Carla Toques' }).first())
        await expectPath(page, CUSTOMER_PAYMENT)
        await expect(page.getByRole('button', { name: 'Close' }), label).toBeVisible()
        measure(`payment ${root}`, device, counter.taps)
        if (!computer) slides[`payment ${root}`] = counter.slides ?? 0
      }

      // Collecting from any tab root: Clientes through its tab (none from Clientes itself),
      // then "Collect from <name>" on the debtor's row, behind a slide on the phone. Two taps at most, never more on a computer.
      await page.goto(root)
      counter = { taps: 0 }
      if (root !== CUSTOMERS) await viaTab(page, counter, computer, 'Customers')
      await expectPath(page, CUSTOMERS)
      await collectInCustomers(page, counter, computer)
      await expectPath(page, CUSTOMER_PAYMENT)
      await expect(page.getByRole('button', { name: 'Close' }), label).toBeVisible()
      await expect(page.locator('.cobro__cliente'), label).toContainText('Carla Toques')
      measure(`collect ${root}`, device, counter.taps)
      if (!computer) slides[`collect ${root}`] = counter.slides ?? 0

      await page.goto(root)
      counter = { taps: 0 }
      if (root !== VARIETIES) await viaTab(page, counter, computer, 'Products')
      await settled(page, computer)
      await expectToast(page, 'Catalog published', () => tap(counter, page.getByRole('button', { name: 'Publish catalog' })))
      measure(`publish ${root}`, device, counter.taps)

      await page.goto(root)
      counter = { taps: 0 }
      if (root !== VARIETIES) await viaTab(page, counter, computer, 'Products')
      await settled(page, computer)
      await viaStock(page, counter, computer)
      await tap(counter, page.getByRole('link', { name: '+ Stock entry' }))
      await expectPath(page, STOCK_ENTRY_NEW)
      measure(`stock entry ${root}`, device, counter.taps)

      // Settings: the avatar on the phone, the sidebar's gear on a computer. One tap.
      await page.goto(root)
      counter = { taps: 0 }
      await settled(page, computer && root === VARIETIES)
      if (!computer && root === EXPENSES) {
        // On the phone Gastos is a detail screen and carries no avatar: nothing to measure.
        await expect(page.getByRole('link', { name: 'Settings', exact: true }), label).toHaveCount(0)
      } else {
        await tap(
          counter,
          computer
            ? railSettingsLink(page)
            : page.getByRole('link', { name: 'Settings', exact: true }),
        )
        await expectPath(page, SETTINGS)
        measure(`settings ${root}`, device, counter.taps)
      }

      // Stock withdrawal: Products, then "Take from stock" next to "+ Stock entry". The list's
      // is the first in the page (a computer's selected variety carries its own beside it).
      await page.goto(root)
      counter = { taps: 0 }
      if (root !== VARIETIES) await viaTab(page, counter, computer, 'Products')
      await settled(page, computer)
      await viaStock(page, counter, computer)
      const takeFromStock = page.getByRole('link', { name: 'Take from stock' }).first()
      if (!computer) await expect(takeFromStock, label).toBeInViewport()
      await tap(counter, takeFromStock)
      await expectPath(page, WITHDRAWAL_NEW)
      measure(`withdrawal ${root}`, device, counter.taps)
    }
  }

  expect(Object.keys(taps).length).toBeGreaterThan(10)
  for (const [key, { phone, computer }] of Object.entries(taps)) {
    if (key === `settings ${EXPENSES}`) {
      // Phone-less on purpose (a card shows no Settings avatar): the computer's one tap stands alone.
      expect(phone, `phone: ${key}`).toBe(0)
      expect(computer, `computer: ${key}`).toBe(1)
      continue
    }
    expect(phone, `phone: ${key}`).toBeGreaterThan(0)
    expect(phone, `phone: ${key}`).toBeLessThanOrEqual(phoneBudget(key))
    // An unmeasured entry stays at 0, which would pass `computer <= phone`.
    expect(computer, `computer: ${key}`).toBeGreaterThan(0)
    expect(computer, `computer: ${key}`).toBeLessThanOrEqual(phone)
  }
  // Collecting on the phone: from Customers one slide and one tap, plus the tab's tap from another root. Home has no slide.
  for (const root of ROOTS) {
    expect(slides[`collect ${root}`], `phone slides: collect ${root}`).toBe(1)
    expect(taps[`collect ${root}`]?.phone, `phone: collect ${root}`).toBe(root === CUSTOMERS ? 1 : 2)
  }
  expect(slides[`payment ${CUSTOMERS}`]).toBe(1)
  expect(slides[`payment ${HOME}`]).toBe(0)
  // Stock entry and withdrawal: Products, Stock, the action from every other root; two from Products.
  for (const action of ['stock entry', 'withdrawal']) {
    for (const root of ROOTS) {
      const measured = taps[`${action} ${root}`]
      expect(measured?.phone, `phone: ${action} ${root}`).toBe(root === VARIETIES ? 2 : 3)
      expect(measured?.computer, `computer: ${action} ${root}`).toBeLessThanOrEqual(2)
    }
  }
  expect(consoleMessages).toEqual([])
})

/** What a seller taps to give a new customer a phone number in the country the device detected: the form's
 * own two buttons and nothing for the Phone country (customers.md, success criterion 5). */
const SHORTCUT_TAPS = 1

/** Settings home's three shortcuts, each opening its row's page: one tap from Settings, two from a Tab root. */
const SHORTCUTS = [
  ['Prices', SETTINGS_PRICES],
  ['Payment methods', SETTINGS_PAYMENT_METHODS],
  ['Telegram catalog', SETTINGS_INTEGRATIONS],
] as const

test('on the phone each Settings shortcut opens its page in one tap from Settings and two from a Tab root', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await page.setViewportSize(PHONE)
  await signUpNewBusiness(page, { businessName: `Flores de Atajos ${uniqueTag()}`, email: `duena-atajos-${uniqueTag()}@example.com` })

  for (const [label, path] of SHORTCUTS) {
    await page.goto(SETTINGS)
    const counter: Counter = { taps: 0 }
    await tap(counter, settingsShortcut(page, label))
    await expectPath(page, path)
    expect(counter.taps, `${label} from Settings`).toBeLessThanOrEqual(SHORTCUT_TAPS)

    await page.goto(HOME)
    const fromRoot: Counter = { taps: 0 }
    await tap(fromRoot, settingsEntry(page))
    await tap(fromRoot, settingsShortcut(page, label))
    await expectPath(page, path)
    expect(fromRoot.taps, `${label} from a Tab root`).toBeLessThanOrEqual(SHORTCUT_TAPS + 1)
  }
})

const NEW_CUSTOMER_TAPS = 2
const NEW_CUSTOMER_IN_SALE_TAPS = 3
/** Picking another country: the field, then the option. */
const COUNTRY_PICK_TAPS = 2

test('a new customer, alone or from the customer search, with a local number in the detected country adds no tap; another country adds the two of the Selector', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await page.setViewportSize(PHONE)
  await signUpNewBusiness(page, { businessName: `Flores del Pais ${uniqueTag()}`, email: `duena-pais-${uniqueTag()}@example.com` })

  const argentina = await servedCountry(page, 'AR', 'Argentina')
  const uruguay = await servedCountry(page, 'UY', 'Uruguay')
  const country = page.getByRole('button', { name: /^Phone country/ })
  const phone = page.getByLabel('Phone', { exact: true })
  /** The device is Argentine (the config's pins), so Argentina is the detected country. */
  const awaitDetected = async (): Promise<void> => {
    await expect(country).toContainText(argentina.label)
    await expect(country).not.toHaveAttribute('aria-busy', 'true')
  }
  const pickUruguay = async (counter: Counter): Promise<void> => {
    await tap(counter, country)
    await tap(counter, page.getByRole('dialog', { name: 'Phone country options' }).getByRole('button', { name: uruguay.label, exact: true }))
  }

  /** The same number twice is a duplicate customer: each form gets its own last digit. */
  const distinct = (example: string, digit: number): string => `${example.slice(0, -1)}${digit}`
  const measured: Record<string, number> = {}

  // From Customers: the link, then Save.
  for (const [key, other] of [['detected', false], ['other', true]] as const) {
    await page.goto(CUSTOMERS)
    const counter: Counter = { taps: 0 }
    await tap(counter, page.getByRole('link', { name: 'New customer' }))
    await page.getByLabel('Name', { exact: true }).fill(`Cliente ${key} ${uniqueTag()}`)
    await awaitDetected()
    if (other) await pickUruguay(counter)
    await phone.fill(distinct(other ? uruguay.example : argentina.example, other ? 2 : 1))
    await tap(counter, page.getByRole('button', { name: 'Save', exact: true }))
    await expectPath(page, CUSTOMER)
    measured[`customer ${key}`] = counter.taps
  }

  // From the sale: Change, Create customer, Save.
  for (const [key, other] of [['detected', false], ['other', true]] as const) {
    await page.goto(SALE_NEW)
    const counter: Counter = { taps: 0 }
    await tap(counter, changeCustomerButton(page))
    const typed = `Cliente venta ${key} ${uniqueTag()}`
    await customerSearchSheet(page).getByRole('searchbox', { name: 'Search customers', exact: true }).fill(typed)
    await tap(counter, page.getByRole('button', { name: `Create customer ${typed}`, exact: true }))
    await page.getByLabel('Name', { exact: true }).fill(typed)
    await awaitDetected()
    if (other) await pickUruguay(counter)
    await phone.fill(distinct(other ? uruguay.example : argentina.example, other ? 4 : 3))
    await tap(counter, page.getByRole('dialog', { name: 'New customer' }).getByRole('button', { name: 'Save', exact: true }))
    await expect(customerSearchSheet(page)).toHaveCount(0)
    measured[`sale ${key}`] = counter.taps
  }

  expect(measured).toEqual({
    'customer detected': NEW_CUSTOMER_TAPS,
    'customer other': NEW_CUSTOMER_TAPS + COUNTRY_PICK_TAPS,
    'sale detected': NEW_CUSTOMER_IN_SALE_TAPS,
    'sale other': NEW_CUSTOMER_IN_SALE_TAPS + COUNTRY_PICK_TAPS,
  })
  expect(consoleMessages).toEqual([])
})

/** The most taps a seller needs to record a sale on the phone once an earlier one is paid: the bar's +, the Product, Collect,
 * How they pay and its method, then the confirm. The Product is in the Most-sold list because the earlier sale sold it. */
const SALE_TAP_BUDGET = 7

test(`a sale of a Product sold before is recorded in at most ${SALE_TAP_BUDGET} taps from the bar's +`, async ({ page }) => {
  await signUp(page, 'toques-venta')
  await seedRecords(page, 'Carla Venta')
  await seedSale(page, { customerId: null, lines: [{ product: 'Rosa', quantity: '1' }], payment: await paidInCash(page) })
  await page.setViewportSize(PHONE)
  await page.goto(HOME)

  const counter: Counter = { taps: 0 }
  await tap(counter, newSaleEntry(page))
  await expectNewSaleOpen(page)
  await tap(counter, page.getByRole('button', { name: 'Add Rosa', exact: true }))
  await tap(counter, collectButton(page))
  await tap(counter, howTheyPayField(page))
  await tap(counter, page.getByRole('button', { name: 'Cash', exact: true }))
  await expectToast(page, 'Sale to No customer saved', () => tap(counter, saveSaleButton(page)))
  expect(counter.taps).toBeLessThanOrEqual(SALE_TAP_BUDGET)
})
