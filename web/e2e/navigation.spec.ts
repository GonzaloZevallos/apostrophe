/**
 * Navigation against the real backend serving `web/dist` (PRD criteria 3 and 6): every path of
 * `screens.json` that is built opens the app on a browser navigation, never JSON or a 401;
 * signed out it lands on Entrar; a gone sale shows "That is gone."; an unknown address, a
 * retired one included, answers like any other and goes to Inicio. Paths come from `routes.ts` and `screens.json`, never written here.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  ANALYSIS,
  CATALOG,
  CUSTOMER,
  EXPENSE_NEW,
  EXPENSES,
  HOME,
  LOGIN,
  RESET,
  SALE,
  SETTINGS,
  SETTINGS_INTEGRATIONS,
  VARIETIES,
  VARIETY,
  WITHDRAWAL_NEW,
  pathTo,
} from '../src/routes.js'
import { openStockSegment } from './helpers/stockSegment.js'
import { expectPath } from './helpers/url.js'
import { expensesCard } from './helpers/openScreens.js'
import { expect, test, withToastRecorder } from './fixtures.js'
import type { Page } from '@playwright/test'
import { watchConsole } from './console.js'
import { seedRecords, signUp, type Records } from './helpers/seed.js'
import { expectOnlyTheThemeStored } from './helpers/storage.js'
import { NEW_SALE_BUTTON_COMPUTER, newSaleEntry } from './helpers/chrome.js'
import { changeCustomerButton, customerNewSaleLink } from './helpers/sale.js'
import { expectNoLine, expectTextLink } from './helpers/linkLine.js'

interface Entry {
  route: string | null
  path: string
  signed_out?: boolean
}

function hasScreens(value: unknown): value is { screens: Entry[] } {
  return typeof value === 'object' && value !== null && 'screens' in value && Array.isArray(value.screens)
}

function builtPaths(): string[] {
  const parsed: unknown = JSON.parse(readFileSync(resolve(process.cwd(), '..', 'scripts/design/screens.json'), 'utf-8'))
  if (!hasScreens(parsed)) throw new Error('screens.json has no screens')
  const paths = parsed.screens.filter((entry) => entry.route === entry.path && entry.signed_out !== true).map((entry) => entry.path)
  return [...new Set(paths)]
}

const GONE_ID = 999999

function filled(template: string, ids: Record<string, number>): string {
  return template.replace(/\{(\w+)\}/g, (_whole, name: string) => {
    const id = ids[name]
    if (id === undefined) throw new Error(`screens.json names {${name}}, which the spec has no id for`)
    return String(id)
  })
}

/** The one console message a gone or foreign record is allowed to leave: the API's own 404. */
const API_NOT_FOUND = /^error: Failed to load resource: the server responded with a status of 404/

async function expectAppScreen(page: Page): Promise<void> {
  await expect(page.locator('#root main').first()).toBeVisible()
  await expect(page.locator('body')).not.toHaveText(/^\s*[{[]/)
}

test.describe.serial('navigation', () => {
  let page: Page
  let records: Records
  const consoleMessages: string[] = []

  test.beforeAll(async ({ browser, workerServer }) => {
    test.setTimeout(180_000)
    page = await (await withToastRecorder(browser.newContext({ baseURL: workerServer.url, viewport: { width: 390, height: 844 } }))).newPage()
    watchConsole(page, consoleMessages)
    await signUp(page, 'Rutas')
    records = await seedRecords(page, 'Carla Rutas')
  })

  test.afterAll(async () => {
    await page.context().close()
  })

  test('every built path of screens.json opens the app on a navigation, at the phone and at the computer', async () => {
    const ids = {
      owing_sale: records.sale,
      debtor: records.customer,
      low: records.variety,
      sold_out: records.variety,
      entry: records.entry,
      withdrawal: records.withdrawal,
    }
    const paths = builtPaths()
    expect(paths.length).toBeGreaterThan(20)
    for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 920 }]) {
      await page.setViewportSize(size)
      for (const template of paths) {
        const path = filled(template, ids)
        const response = await page.goto(path)
        expect(response?.status(), path).toBe(200)
        expect(response?.headers()['content-type'], path).toContain('text/html')
        expect(new URL(page.url()).pathname, path).toBe(path)
        await expectAppScreen(page)
      }
    }
  })

  test('a link to a gone sale says "That is gone."', async () => {
    await page.goto(pathTo(SALE, { id: GONE_ID }))
    await expect(page.getByText('That is gone.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Sales' }).or(page.getByRole('button', { name: 'Back to Sales' }))).toBeVisible()
  })

  test('from the phone, each place the retired tab led to opens through the control that now holds it', async () => {
    await page.setViewportSize({ width: 390, height: 844 })

    // Settings: the avatar in the header, one tap from a tab root.
    await page.goto(HOME)
    await page.getByRole('link', { name: 'Settings', exact: true }).click()
    await expectPath(page, SETTINGS)

    // Analysis: Home's Home | Analysis segment.
    await page.goto(HOME)
    await page.getByRole('group', { name: 'Home view' }).getByRole('link', { name: 'Analysis' }).click()
    await expectPath(page, ANALYSIS)

    // Expenses and Record expense: the card on Analysis.
    await expensesCard(page).getByRole('link', { name: 'See expenses' }).click()
    await expectPath(page, EXPENSES)
    await page.goBack()
    await expectPath(page, ANALYSIS)
    await expensesCard(page).getByRole('link', { name: 'Record expense' }).click()
    await expectPath(page, EXPENSE_NEW)

    // Take from stock: Products, next to the entry action.
    await page.goto(VARIETIES)
    await openStockSegment(page)
    await page.getByRole('link', { name: 'Take from stock' }).click()
    await expectPath(page, WITHDRAWAL_NEW)
  })

  test('an unknown address goes to Inicio', async () => {
    await page.goto('/no-such-screen')
    await expect(page).toHaveURL(new RegExp(`${HOME}$`))
    await expect(page.locator('.encabezado__titulo')).toHaveText('Home')
    // A retired address answers like any unknown one (navigation.md, Direcciones retiradas): no
    // redirect from the server, and the front's `*` takes it to Inicio.
    const asANavigation = { maxRedirects: 0, headers: { accept: 'text/html' } }
    for (const [retired, raw] of [
      ['/ventas', await page.request.fetch('/ventas', asANavigation)],
      ['/clientes/7', await page.request.fetch('/clientes/7', asANavigation)],
    ] as const) {
      expect(Math.floor(raw.status() / 100), retired).not.toBe(3)
      expect(raw.headers().location, retired).toBeUndefined()
      await page.goto(retired)
      await expect(page).toHaveURL(new RegExp(`${HOME}$`))
    }
  })

  test('"New sale", in every form, is drawn as an action: no underline, no link box-shadow', async ({ browser, workerServer }) => {
    // The real stylesheet in a real browser (computed style is meaningless in jsdom).
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(HOME)
    await expectNoLine(newSaleEntry(page))

    await page.setViewportSize({ width: 1280, height: 920 })
    await page.goto(HOME)
    await expectNoLine(page.locator(NEW_SALE_BUTTON_COMPUTER))

    // The dark theme (`data-tema`, the attribute the Configuración switch sets) paints the
    // same action: the rail's on the computer, the bar's on the phone.
    await page.evaluate(() => document.documentElement.setAttribute('data-tema', 'oscuro'))
    await expectNoLine(page.locator(NEW_SALE_BUTTON_COMPUTER))
    await page.setViewportSize({ width: 390, height: 844 })
    await expectNoLine(newSaleEntry(page))
    await page.evaluate(() => document.documentElement.removeAttribute('data-tema'))

    for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 920 }]) {
      await page.setViewportSize(size)
      await page.goto(pathTo(CUSTOMER, { id: records.customer }))
      await expectNoLine(customerNewSaleLink(page, records.customerName))
    }

    // Inicio of a business with nothing in it yet.
    const context = await withToastRecorder(browser.newContext({ baseURL: workerServer.url, viewport: { width: 390, height: 844 } }))
    const fresh = await context.newPage()
    await signUp(fresh, 'PrimeraVez')
    await fresh.goto(HOME)
    await expectNoLine(newSaleEntry(fresh))
    await fresh.setViewportSize({ width: 1280, height: 920 })
    await expectNoLine(fresh.locator(NEW_SALE_BUTTON_COMPUTER))
    await context.close()
  })

  test('only a real link draws a line: "Change", "New product" and "‹ Analysis" have none', async ({ browser, workerServer }) => {
    const phone = { width: 390, height: 844 }
    const computer = { width: 1280, height: 920 }
    const main = page.getByRole('main')
    const back = main.getByRole('button', { name: /Analysis/ })
    const editCustomer = main.getByRole('link', { name: 'Edit', exact: true })
    const darkTheme = (): Promise<void> => page.evaluate(() => document.documentElement.setAttribute('data-tema', 'oscuro'))

    await page.setViewportSize(phone)
    await page.goto(CATALOG)
    await expectTextLink(main.getByRole('link', { name: 'Edit header and footer' }))

    await page.goto(pathTo(VARIETY, { id: records.variety }))
    const seeAll = main.getByRole('link', { name: 'See all' })
    await expect(seeAll).toHaveCount(2)
    for (const link of await seeAll.all()) await expectTextLink(link)

    await page.goto(SETTINGS_INTEGRATIONS)
    await expectTextLink(main.getByRole('link', { name: 'Go to the catalog' }))

    await page.goto(ANALYSIS)
    await expectTextLink(expensesCard(page).getByRole('link', { name: 'See expenses' }))

    await page.goto(pathTo(CUSTOMER, { id: records.customer }))
    await expectTextLink(editCustomer)
    await darkTheme()
    await expectTextLink(editCustomer)

    await page.goto(HOME)
    await newSaleEntry(page).click()
    await expectNoLine(changeCustomerButton(page))
    await darkTheme()
    await expectNoLine(changeCustomerButton(page))

    // The round back exists below 900 px only, and keeps its outline at every such width.
    for (const width of [320, 390, 800]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(EXPENSES)
      await expectNoLine(back)
      await expect(back).toHaveCSS('box-shadow', / 0px 0px 0px 1px inset$/)
    }
    await darkTheme()
    await expectNoLine(back)
    await expect(back).toHaveCSS('box-shadow', / 0px 0px 0px 1px inset$/)

    await page.setViewportSize(computer)
    await page.goto(EXPENSES)
    await expect(main.getByText(/Expenses/).first()).toBeVisible()
    await expect(back).toHaveCount(0)
    await page.goto(VARIETIES)
    await expectNoLine(main.getByRole('link', { name: 'New product' }))

    // A dead reset link, signed out in its own context: its 404 stays off the shared console.
    const context = await withToastRecorder(browser.newContext({ baseURL: workerServer.url, viewport: phone }))
    const anonymous = await context.newPage()
    await anonymous.goto(pathTo(RESET, { token: 'no-such-token' }))
    await expectTextLink(anonymous.getByRole('link', { name: 'Go to sign in' }))
    await context.close()
  })

  test('nothing but the theme is stored after the run, and the console stayed quiet', async () => {
    await expectOnlyTheThemeStored(page)
    expect(consoleMessages.filter((message) => !API_NOT_FOUND.test(message))).toEqual([])
  })

  test('signed out, every built path lands on Entrar', async ({ browser, workerServer }) => {
    const ids = {
      owing_sale: records.sale,
      debtor: records.customer,
      low: records.variety,
      sold_out: records.variety,
      entry: records.entry,
      withdrawal: records.withdrawal,
    }
    const context = await withToastRecorder(browser.newContext({ baseURL: workerServer.url }))
    const anonymous = await context.newPage()
    for (const template of builtPaths()) {
      await anonymous.goto(filled(template, ids))
      await expect(anonymous, template).toHaveURL(new RegExp(`${LOGIN}$`))
    }
    await context.close()
  })
})
