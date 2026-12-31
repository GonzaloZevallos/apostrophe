/**
 * Configuración end to end, from a phone viewport (PRD metric "Nothing lost, no curl";
 * criteria 3 and 4): one business, opened from Inicio's avatar, and every group done through
 * the screen alone against the real backend wired to `FakeTelegram` — rename the business,
 * create a join link, Probarlo and follow the link to the catalog screen, edit the header and
 * footer, add / rename / remove a category (a removal refused while it still has expenses),
 * switch Apariencia, change the password and log out by tapping "Sign out", then sign in
 * again with the new password. Browser storage holds only the theme choice at the end, and
 * the console holds nothing.
 */

import type { Page } from '@playwright/test'; import { CATALOG, HOME, LOGIN, SETTINGS, SETTINGS_BUSINESS, SETTINGS_CATALOG_MESSAGE, SETTINGS_CURRENCY, SETTINGS_INTEGRATIONS, SETTINGS_PRICES } from '../src/routes.js'
import { expectPath } from './helpers/url.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { expectBusinessNameOnPhone, signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { expectOnlyTheThemeStored } from './helpers/storage.js'
import { openGastos } from './helpers/openScreens.js'
import { settingsEntry } from './helpers/chrome.js'
import { settingsRow } from './helpers/settingsHome.js'
import { uniqueTag } from './helpers/unique.js'; import { expectEndsAboveRow, expectNoOverlap, expectPinnedAtBottom, expectReservesRow, openKeyboard, pinnedRow, scrollToEnd } from './helpers/pinnedActions.js'

const PASSWORD = 'correcthorsebattery'
const NEW_PASSWORD = 'unanuevaclave99'

test.use({ viewport: { width: 390, height: 844 } })

test('a seller goes through every Configuración group from the phone, with no curl', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  const ownerEmail = `duena-config-${uniqueTag()}@example.com`
  const businessName = `Flores de Ajustes ${uniqueTag()}`

  await signUpNewBusiness(page, { businessName, email: ownerEmail })
  await expectBusinessNameOnPhone(page, businessName)

  // A category with an expense in it, so its removal is refused later.
  await openGastos(page)
  await page.getByRole('link', { name: 'Add expense' }).click()
  await page.getByRole('button', { name: 'Create a new category' }).click()
  await page.getByLabel('New category name', { exact: true }).fill('Flete')
  await page.getByRole('button', { name: 'Create category' }).click()
  await page.getByLabel('Amount', { exact: true }).fill('4500')
  await page.getByLabel('Details (optional)', { exact: true }).fill('Flete al mercado')
  await expectToast(page, 'Expense saved', () => page.getByRole('button', { name: /^Save expense/ }).click())

  // One tap from Inicio's avatar: Settings home, then a row's page in one tap, then "Close" back.
  const openRow = async (group: string, label: string): Promise<void> => {
    await settingsRow(page, group, label).click()
  }
  const close = async (): Promise<void> => {
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  }
  await page.goto(HOME)
  await settingsEntry(page).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()

  // Negocio.
  const renamedTo = `${businessName} Renombrado`
  await openRow('Business', 'Business name')
  await page.getByLabel('Business name', { exact: true }).fill(renamedTo)
  await expectToast(page, 'Saved', () => page.getByRole('button', { name: 'Save' }).click())
  await close()

  // Usuarios: a fresh join link.
  await openRow('Team and app', 'Users and Invitations')
  await page.getByRole('button', { name: 'Invite a partner' }).click()
  await expect(page.locator('.usuarios__link')).not.toHaveText('')
  await close()

  // Integraciones: Probarlo, then the link to the catalog screen.
  await openRow('Channels', 'Integrations')
  await page.getByLabel('Bot token', { exact: true }).fill('123456:fake-token-for-e2e')
  await page.getByLabel('Your chat', { exact: true }).fill('111111')
  await expectToast(page, 'Test sent', () => page.getByRole('button', { name: 'Test it' }).click())
  await page.getByRole('link', { name: 'Go to the catalog' }).click()
  await expectPath(page, CATALOG)
  await page.goBack()
  await close()

  // Mensaje del catálogo.
  await openRow('Channels', 'Catalog message')
  await page.getByLabel('Header', { exact: true }).fill('🌿 Catálogo de la semana')
  await page.getByLabel('Footer', { exact: true }).fill('Consultas por privado.')
  await expectToast(page, 'Catalog saved', () => page.getByRole('button', { name: 'Save the message' }).click())
  await close()

  await openRow('Payments and stock', 'Expense categories')
  await page.getByRole('button', { name: 'Category', exact: true }).click(); await page.getByLabel('New category', { exact: true }).fill('Delivery en bici')
  await page.getByRole('button', { name: '+ Category' }).click()
  await expect(page.getByText('Category saved')).toBeVisible()
  const delivery = page.locator('.fila', { hasText: 'Delivery en bici' })
  await delivery.getByRole('button', { name: 'Rename' }).click()
  await page.getByLabel('Name of Delivery en bici', { exact: true }).fill('Mensajería')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.fila', { hasText: 'Mensajería' })).toBeVisible()
  await page.locator('.fila', { hasText: 'Flete' }).getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Yes, delete it' }).click()
  await expect(
    page.getByText("It can't be deleted: it still has expenses. You can rename it."),
  ).toBeVisible()
  await page.locator('.fila', { hasText: 'Mensajería' }).getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Yes, delete it' }).click()
  await expect(page.getByText('Category deleted')).toBeVisible()
  await expect(page.getByText('Mensajería')).toHaveCount(0)
  // Expense categories is a row of Settings home: its Close goes back there.
  await close()
  await expectPath(page, SETTINGS)

  // Apariencia: Oscuro applies at once, Claro removes it.
  await openRow('Team and app', 'Theme')
  await page.getByRole('radio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro')
  await page.getByRole('radio', { name: 'Light' }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-tema', /.*/)
  await close()

  // Tu cuenta: change the password, then log out by tapping "Sign out".
  await openRow('Team and app', 'Your account')
  await page.getByRole('button', { name: 'Change password' }).click()
  const sheet = page.locator('.capa')
  await sheet.getByLabel('Current password', { exact: true }).fill(PASSWORD)
  await sheet.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD)
  await expectToast(page, 'Password changed · we signed out your other sessions', () => sheet.getByRole('button', { name: 'Save' }).click())
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expectPath(page, LOGIN)

  await page.getByLabel('Email address', { exact: true }).fill(ownerEmail)
  await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  // Signed back in with the new password: the business is the renamed one, read where the phone shows it.
  await expectBusinessNameOnPhone(page, renamedTo)

  await expectOnlyTheThemeStored(page)
  // The refused removal answers 409, and Chromium logs every failed resource load by itself;
  // that one line carries no data, so it is excluded by exact text.
  const REFUSED_REMOVAL_NETWORK_LOG =
    'error: Failed to load resource: the server responded with a status of 409 (Conflict)'
  expect(consoleMessages.filter((message) => message !== REFUSED_REMOVAL_NETWORK_LOG)).toEqual([])
})

test('on a computer the Settings list stays in view beside the open page, its row marked', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  await page.setViewportSize({ width: 1280, height: 920 })
  await signUpNewBusiness(page, {
    businessName: `Flores de Columna ${uniqueTag()}`,
    email: `duena-columna-${uniqueTag()}@example.com`,
  })

  await page.goto(SETTINGS_PRICES)
  const prices = settingsRow(page, 'Catalog', 'Prices')
  await expect(prices).toHaveAttribute('aria-current', 'page')

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))

  await expect(prices).toBeInViewport()
  expect(consoleMessages).toEqual([])
})

/** The toast on screen, only to measure where it floats: `expectToast` is what says it was shown. */
const toastOf = (page: Page) => page.locator('.aviso-exito')

/** Business on the phone, with its Save and name field. */
async function openBusiness(page: Page) {
  await signUpNewBusiness(page, {
    businessName: `Flores Fijas ${uniqueTag()}`,
    email: `duena-fija-${uniqueTag()}@example.com`,
  })
  await page.goto(SETTINGS_BUSINESS)
  const name = page.getByRole('textbox', { name: 'Business name' })
  await expect(name).toBeVisible()
  return { name, save: page.getByRole('button', { name: 'Save' }) }
}

test('on the phone Business keeps Save fixed at the bottom, clear of the name and of the toast', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  const { name, save } = await openBusiness(page)

  await expectPinnedAtBottom(page, save)
  await expectReservesRow(page, save)
  await scrollToEnd(page)
  await expectPinnedAtBottom(page, save)
  await expectEndsAboveRow(name, save)

  await expectToast(page, 'Saved', () => save.click())
  await expectNoOverlap(toastOf(page), pinnedRow(save))
  expect(consoleMessages).toEqual([])
})

test('on a short phone with the language control Save stays fixed and the last content is seen whole', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await page.route('**/business', async (route) => {
    if (route.request().method() !== 'GET' || route.request().resourceType() === 'document') {
      await route.fallback()
      return
    }
    const response = await route.fetch()
    const business: object = await response.json()
    await route.fulfill({ response, json: { ...business, selectable_languages: ['en', 'de'] } })
  })
  const { save } = await openBusiness(page)
  await page.setViewportSize({ width: 390, height: 300 })
  const languages = page.getByRole('radiogroup', { name: 'Language' })

  await expectPinnedAtBottom(page, save)
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  await scrollToEnd(page)
  await expectPinnedAtBottom(page, save)
  await expectEndsAboveRow(languages, save)
  expect(consoleMessages).toEqual([])
})

test('on the phone with the keyboard open Save is unpinned, one tap saves once, and toasts stay off it', async ({
  page,
}) => {
  const { name, save } = await openBusiness(page)
  let saves = 0
  page.on('request', (request) => {
    if (request.method() === 'PATCH') saves += 1
  })
  const toast = toastOf(page)
  const half = (page.viewportSize()?.height ?? 0) / 2

  await openKeyboard(page, name, save)
  await save.scrollIntoViewIfNeeded()
  await expect(save).toBeInViewport({ ratio: 1 })
  await expectToast(page, 'Saved', () => save.click())
  expect(saves).toBe(1)

  // With focus still in the field, a toast goes to the top.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await openKeyboard(page, name, save)
  await expectToast(page, 'Saved', () => name.press('Enter'))
  expect((await toast.boundingBox())?.y).toBeLessThan(half / 2)
  await expectNoOverlap(toast, save)

  await page.context().setOffline(true)
  const offline = page.getByRole('status').filter({ hasText: "You're offline" })
  await expect(offline).toBeVisible()
  await expect(name).toBeFocused()
  expect((await offline.boundingBox())?.y).toBeLessThan(half / 2)
  await expectNoOverlap(offline, save)
  await expectNoOverlap(offline, name)
  await page.context().setOffline(false)
})

test('on a short phone Currency keeps Save and a rescale refusal fixed, clear of the Example', async ({ page }) => {
  await signUpNewBusiness(page, {
    businessName: `Flores de Moneda ${uniqueTag()}`,
    email: `duena-moneda-${uniqueTag()}@example.com`,
  })
  await page.route('**/api/money-format', async (route) => {
    if (route.request().method() !== 'PUT') {
      await route.fallback()
      return
    }
    await route.fulfill({ status: 503, json: { code: 'money_format.busy' } })
  })
  await page.setViewportSize({ width: 320, height: 400 })
  await page.goto(SETTINGS_CURRENCY)
  const save = page.getByRole('button', { name: 'Save' })

  await save.click()
  await expect(pinnedRow(save).getByRole('alert')).toContainText('The app is busy right now.')

  await expectReservesRow(page, save)
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)
  await scrollToEnd(page)
  await expectPinnedAtBottom(page, save)
  await expectEndsAboveRow(page.getByRole('status').filter({ hasText: '11.000' }), save)
})

test('on the phone Prices keeps "Save the prices" fixed at the bottom, clear of the text and of the toast', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Flores de Precios ${uniqueTag()}`,
    email: `duena-precios-${uniqueTag()}@example.com`,
  })
  await page.goto(SETTINGS_PRICES)
  const save = page.getByRole('button', { name: 'Save the prices' })

  await expectPinnedAtBottom(page, save)
  await scrollToEnd(page)
  await expectEndsAboveRow(page.getByText('Sales already made keep the price'), save)

  await expectToast(page, 'Prices saved', () => save.click())
  await expectNoOverlap(toastOf(page), pinnedRow(save))
  expect(consoleMessages).toEqual([])
})

/** A new business on `path`, 320 px wide from before any field takes focus. */
async function openNarrow(page: Page, path: string, height: number): Promise<void> {
  await signUpNewBusiness(page, {
    businessName: `Flores Angostas ${uniqueTag()}`,
    email: `duena-angosta-${uniqueTag()}@example.com`,
  })
  await page.setViewportSize({ width: 320, height })
  await page.goto(path)
}

test('at 320 px Integrations keeps Test it fixed, with the notice above it and the toast off the row', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  // The test itself is real; only the answer says an older pinned message was left.
  await page.route('**/pinned-catalog/test', async (route) => {
    const response = await route.fetch()
    const result: object = await response.json()
    await route.fulfill({ response, json: { ...result, previous_pin_left: true } })
  })
  await openNarrow(page, SETTINGS_INTEGRATIONS, 568)
  const testIt = page.getByRole('button', { name: 'Test it' })

  await expectPinnedAtBottom(page, testIt)
  await scrollToEnd(page)
  await expectPinnedAtBottom(page, testIt)
  await expectEndsAboveRow(page.getByRole('link', { name: 'Go to the catalog' }), testIt)

  await page.getByLabel('Bot token', { exact: true }).fill('123456:fake-token-for-e2e')
  await page.getByLabel('Your chat', { exact: true }).fill('111111')
  await expectToast(page, 'Test sent', () => testIt.click())
  // Measured first: the toast leaves after 3 s.
  await expectNoOverlap(toastOf(page), pinnedRow(testIt))

  const notice = page.getByText('The previous pinned message stays as it is')
  await expect(notice).toBeInViewport({ ratio: 1 })
  await expect(testIt).toBeInViewport({ ratio: 1 })
  await expectPinnedAtBottom(page, testIt)
  await expectNoOverlap(notice, testIt)
  expect(consoleMessages).toEqual([])
})

test('at 320 px a header and then a footer refusal of the Catalog message end above the pinned row', async ({ page }) => {
  await openNarrow(page, SETTINGS_CATALOG_MESSAGE, 300)
  const header = page.getByLabel('Header', { exact: true })
  const footer = page.getByLabel('Footer', { exact: true })
  const save = page.getByRole('button', { name: 'Save the message' })

  // The refused field is out of view when the answer arrives: below it first, then above it.
  await header.fill('x'.repeat(501))
  await settleFocusScroll(page)
  await scrollToEnd(page)
  await expect(header).not.toBeInViewport({ ratio: 1 })
  await save.click()
  await expect(() => expectEndsAboveRow(page.getByText('The header is too long'), save)).toPass()

  await header.fill('Hola')
  await footer.fill('x'.repeat(501))
  await settleFocusScroll(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  // The refusal is drawn under this field, so it too starts out of view.
  await expect(footer).not.toBeInViewport({ ratio: 1 })
  await save.click()
  await expect(() => expectEndsAboveRow(page.getByText('The footer is too long'), save)).toPass()
})

test('with the keyboard open on a Catalog message field, Save the message is unpinned and saves once', async ({ page }) => {
  await openNarrow(page, SETTINGS_CATALOG_MESSAGE, 844)
  const footer = page.getByLabel('Footer', { exact: true })
  const save = page.getByRole('button', { name: 'Save the message' })
  let saves = 0
  page.on('request', (request) => {
    if (request.method() === 'PUT' && request.url().endsWith('/catalog/header-footer')) saves += 1
  })

  await footer.fill('Consultas por privado.')
  await openKeyboard(page, footer, save)
  await save.scrollIntoViewIfNeeded()
  await expect(save).toBeInViewport({ ratio: 1 })
  await expectToast(page, 'Catalog saved', () => save.click())
  expect(saves).toBe(1)
})
// Down here so the lines the toast rule (`e2eToastRule.test.ts`) pins do not move.
import { settleFocusScroll } from './helpers/focusScroll.js'
