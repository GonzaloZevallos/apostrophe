/// <reference lib="dom" />
/**
 * The catalog task's own end-to-end run (plan, "Testing": the Playwright main flow
 * Productos → Catálogo → edit → Copiar). A seller adds a variety with a price and stock,
 * opens Catálogo, edits that variety's attributes and, in Configuración, the
 * business's header and footer, then copies and shares the result — all through the built front, against the real
 * backend (PRD, M1: "no `curl` at any point"; "No curl" metric: "the clipboard
 * and the share sheet get the API's text with its paired `**` removed and every line
 * break kept, and the preview shows the same text"). The server's own text keeps its
 * markers: this spec reads it too, and asserts they are still there.
 *
 * Runs on `127.0.0.1` (this config's default project base URL), which Chromium
 * treats as a secure context regardless of the plain-http scheme (the one carve-out
 * in the platform's own secure-context rule): `copyText` takes its
 * `navigator.clipboard.writeText` path here, not the `execCommand` fallback, which
 * `catalogInsecureOrigin.spec.ts` exercises on a genuinely insecure origin instead.
 */

import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './helpers/labels.js'
import { CATALOG, SETTINGS_CATALOG_MESSAGE, STOCK_ENTRY_NEW, VARIETIES } from '../src/routes.js'
import { expectPath } from './helpers/url.js'
import { expect, test } from './fixtures.js'
import type { Locator, Page } from '@playwright/test'
import { expectToast } from './helpers/toast.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { openCatalog } from './helpers/openScreens.js'
import { uniqueTag } from './helpers/unique.js'

// What Copiar and Compartir must hand out for the data below, written by hand: the header's
// pair and Rosa's name pair lose their `**`, every `\n` and blank line stays.
const EXPECTED_PLAIN_TEXT =
  '🌸 Catálogo de Flores 🌸\n\n' +
  '🌹 Rosa\n• 30% indica / 70% sativa\n• Aroma/flavor: floral, dulce\n• Price: $9.000/g\n\n' +
  'Pedidos por privado.'

test('a seller edits a variety, the header and footer, then copies and shares today\'s catalog', async ({
  page,
  context,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  // The share sheet is not driven by Playwright: a stub records what it is handed.
  await page.addInitScript(() => {
    const shared: string[] = []
    ;(window as unknown as { __shared: string[] }).__shared = shared
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (data: ShareData): Promise<void> => {
        shared.push(data.text ?? '')
        return Promise.resolve()
      },
    })
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])

  const ownerEmail = `duena-catalogo-${uniqueTag()}@example.com`
  const businessName = `Flores del Catálogo ${uniqueTag()}`

  await signUpNewBusiness(page, { businessName, email: ownerEmail })
  await expect(page.locator('.encabezado__negocio')).toHaveText(businessName)

  // A variety with a price and stock, so the catalog has something to show.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('9000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(STOCK_ENTRY_NEW)
  await pickStockVariety(page, 'Rosa')
  await (await stockEntryQuantity(page, 'Rosa')).fill('50')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('45000')
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())

  // Variedades → Mandar catálogo.
  await openCatalog(page)
  await expectPath(page, CATALOG)

  // Edit Rosa's catalog attributes on its own page, from "En el catálogo".
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('button', { name: 'Edit catalog' }).click()
  await page.getByLabel('Emoji', { exact: true }).fill('🌹')
  await page.getByLabel('% indica', { exact: true }).fill('30')
  await page.getByLabel('Aroma/flavor', { exact: true }).fill('floral, dulce')
  await expectToast(page, 'Catalog saved', () => page.getByRole('button', { name: 'Save the catalog' }).click())
  await expect(page.getByText('floral, dulce')).toBeVisible()
  await page.goto(CATALOG)

  // Edit the header and footer in Configuración → Mensaje del catálogo, then close back
  // to the catalog screen, which only links out to it and shows neither value.
  await page.getByRole('link', { name: 'Edit header and footer' }).click()
  await expectPath(page, SETTINGS_CATALOG_MESSAGE)
  await page.getByLabel('Header', { exact: true }).fill('🌸 Catálogo de **Flores** 🌸')
  await page.getByLabel('Footer', { exact: true }).fill('Pedidos por privado.')
  await expectToast(page, 'Catalog saved', () => page.getByRole('button', { name: 'Save the message' }).click())
  await page.getByRole('button', { name: 'Close' }).click()
  await expectPath(page, CATALOG)
  await expect(page.getByLabel('Footer', { exact: true })).toHaveCount(0)

  // The API's own text keeps its markers; the preview, the clipboard and the share sheet
  // show it without them.
  const apiText = await page.evaluate(() =>
    fetch('/catalog', { credentials: 'include' })
      .then((response) => response.json() as Promise<{ text: string | null }>)
      .then((body) => body.text),
  )
  expect(apiText).not.toBeNull()
  expect(apiText).toContain('**')
  expect(apiText).toBe(
    '🌸 Catálogo de **Flores** 🌸\n\n' +
      '🌹 **Rosa**\n• 30% indica / 70% sativa\n• Aroma/flavor: floral, dulce\n• Price: $9.000/g\n\n' +
      'Pedidos por privado.',
  )

  const preview = page.getByRole('button', { name: MESSAGE })
  await expect.poll(() => preview.textContent()).toBe(EXPECTED_PLAIN_TEXT)

  await expectToast(page, 'Catalog copied', () => page.getByRole('button', { name: 'Copy' }).click())
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboardText).toBe(EXPECTED_PLAIN_TEXT)

  await page.getByRole('button', { name: 'Share' }).click()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __shared: string[] }).__shared))
    .toEqual([EXPECTED_PLAIN_TEXT])

  await editOnThePhone(page)
  await tapAPriceAndOpenTheKeyboard(page)

  expect(consoleMessages).toEqual([])
})

test('a seller chooses the Catalog language, finds it saved and switches it back', async ({ page }) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Flores del Idioma ${uniqueTag()}`,
    email: `duena-idioma-${uniqueTag()}@example.com`,
  })
  const option = (name: 'English' | 'Spanish') =>
    page.getByRole('radiogroup', { name: 'Catalog language' }).getByRole('radio', { name })
  const save = () => page.getByRole('button', { name: 'Save the message' }).click()

  await page.goto(SETTINGS_CATALOG_MESSAGE)
  await expect(option('English')).toBeChecked()
  await option('Spanish').click()
  await expectToast(page, 'Catalog saved', save)

  await page.reload()
  await expect(option('Spanish')).toBeChecked()
  await option('English').click()
  await expectToast(page, 'Catalog saved', save)

  await page.reload()
  await expect(option('English')).toBeChecked()

  expect(consoleMessages).toEqual([])
})

test('the Catalog message fits a narrow computer pane and marks a keyboard-focused option', async ({
  page,
}) => {
  await signUpNewBusiness(page, {
    businessName: `Flores Angostas ${uniqueTag()}`,
    email: `duena-angosta-${uniqueTag()}@example.com`,
  })
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto(SETTINGS_CATALOG_MESSAGE)
  const english = page
    .getByRole('radiogroup', { name: 'Catalog language' })
    .getByRole('radio', { name: 'English' })
  await expect(english).toBeChecked()

  const pane = page
    .getByRole('main')
    .filter({ has: page.getByRole('button', { name: 'Save the message' }) })
  expect.soft(await pane.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
  // The card clips what overflows it, which the pane's width cannot show: each control is whole.
  for (const control of [
    page.getByRole('radiogroup', { name: 'Catalog language' }),
    english,
    page.getByRole('radio', { name: 'Spanish' }),
    page.getByRole('textbox', { name: 'Header' }),
    page.getByRole('textbox', { name: 'Footer' }),
    page.getByRole('button', { name: 'Save the message' }),
  ]) {
    await expect.soft(control).toBeInViewport({ ratio: 0.99 })
  }

  await expect(async () => {
    await page.keyboard.press('Tab')
    await expect(english).toBeFocused({ timeout: 100 })
  }).toPass()
  await expect(english).toHaveCSS('outline-style', 'solid')
  await expect(english).toHaveCSS('outline-width', '2px')
})

const MESSAGE = 'How it looks in Telegram'
const EDITED = 'Hola Ana\n**2x1** hoy'

/** The words of `label` that the browser drew over more than one line. */
function splitWords(label: Locator): Promise<string[]> {
  return label.evaluate((element) => {
    const node = element.firstChild as Text
    return [...node.data.matchAll(/\S+/g)].flatMap((word) => {
      const range = document.createRange()
      range.setStart(node, word.index)
      range.setEnd(node, word.index + word[0].length)
      return range.getClientRects().length > 1 ? [word[0]] : []
    })
  })
}

/** The message edited at a phone's size (`edited-message.md`): every send is one tap with the field focused. */
async function editOnThePhone(page: Page): Promise<void> {
  await page.setViewportSize({ width: 390, height: 844 })
  const preview = page.getByRole('button', { name: MESSAGE })
  const field = page.getByRole('textbox', { name: MESSAGE })
  const copy = page.getByRole('button', { name: 'Copy' })
  const share = page.getByRole('button', { name: 'Share' })
  const back = page.getByRole('button', { name: 'Back to the original' })
  const copied = () => page.evaluate(() => navigator.clipboard.readText())
  const lastShared = () => page.evaluate(() => (window as unknown as { __shared: string[] }).__shared.at(-1))
  const fits = () => field.evaluate((element) => element.scrollHeight <= element.clientHeight)

  // Untouched: opening and closing does not move Copy.
  await expect(preview).toBeEnabled()
  const before = await copy.boundingBox()
  await preview.click()
  await expect(field).toBeFocused()
  expect(await copy.boundingBox()).toEqual(before)
  await field.blur()
  await expect(preview).toBeVisible()
  expect(await copy.boundingBox()).toEqual(before)

  await page.evaluate(() => navigator.clipboard.writeText(''))
  await preview.click()
  await copy.click()
  await expect.poll(copied).toBe(EXPECTED_PLAIN_TEXT)
  await page.evaluate(() => (window as unknown as { __shared: string[] }).__shared.splice(0))
  await preview.click()
  await expect(field).toBeFocused()
  await share.click()
  await expect.poll(lastShared).toBe(EXPECTED_PLAIN_TEXT)

  await preview.click()
  await field.fill(EDITED)
  await copy.click()
  await expect.poll(copied).toBe(EDITED)
  await field.focus()
  await share.click()
  await expect.poll(lastShared).toBe(EDITED)

  // The field grows with its text and never scrolls, after a final line break and when blank.
  await field.focus()
  await field.press('Control+End')
  await field.press('Enter')
  await expect(field).toHaveValue(`${EDITED}\n`)
  expect(await fits()).toBe(true)
  await field.fill('')
  expect(await fits()).toBe(true)
  expect((await field.boundingBox())?.height).toBeGreaterThanOrEqual(44)

  // At the narrowest width the label and the button's place wrap between words, never inside one.
  await page.setViewportSize({ width: 246, height: 600 })
  expect(await splitWords(page.getByText(MESSAGE, { exact: true }))).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await page.setViewportSize({ width: 390, height: 844 })

  await field.focus()
  await back.click()
  await expect(preview).toBeFocused()
  await expect.poll(() => preview.textContent()).toBe(EXPECTED_PLAIN_TEXT)
  await expect(back).toHaveCount(0)
}

/**
 * A tap on a price low on the screen opens the field with the caret on that line, and the line comes
 * to the middle of what is left when the viewport shrinks, as with a phone's keyboard. Chromium
 * brings a focused field into view by itself, so the test asks for the middle, not only for in view.
 */
async function tapAPriceAndOpenTheKeyboard(page: Page): Promise<void> {
  const target = '• Price: $9.000/g'
  const lineHeight = 26
  const reduced = 500

  // Short lines, which wrap the same in bold and plain, and enough below the price to scroll past it.
  const lines = (word: string) => Array.from({ length: 20 }, (_, index) => `${word} ${index + 1}`).join('\n')
  await page.getByRole('link', { name: 'Edit header and footer' }).click()
  await page.getByLabel('Header', { exact: true }).fill(`**Ofertas**\n${lines('Aviso')}`)
  await page.getByLabel('Footer', { exact: true }).fill(lines('Nota'))
  await expectToast(page, 'Catalog saved', () => page.getByRole('button', { name: 'Save the message' }).click())
  await page.getByRole('button', { name: 'Close' }).click()
  await expectPath(page, CATALOG)

  const preview = page.getByRole('button', { name: MESSAGE })
  const field = page.getByRole('textbox', { name: MESSAGE })
  await expect(preview).toBeEnabled()
  await expect(preview).toContainText('Ofertas')

  // The line in the lower half of the screen, and how far under the message's top it is tapped.
  const spot = await preview.evaluate((button, text) => {
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
    let node = walker.nextNode() as Text
    while (!node.data.includes(text)) node = walker.nextNode() as Text
    const range = document.createRange()
    range.setStart(node, node.data.indexOf(text))
    range.setEnd(node, node.data.indexOf(text) + text.length)
    const middle = () => {
      const rect = range.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    }
    window.scrollBy({ top: middle().y - 620, behavior: 'instant' })
    const { x, y } = middle()
    const message = button.parentElement as HTMLElement
    const below = y - message.getBoundingClientRect().top
    // Nothing over the point: not the bottom bar.
    const uncovered = button.contains(document.elementFromPoint(x, y))
    return { x, y, below, uncovered, scrolled: window.scrollY }
  }, target)
  expect(spot.y).toBeGreaterThanOrEqual(560)
  expect(spot.uncovered).toBe(true)

  // The mouse, at the point: a locator's click may scroll first.
  await page.mouse.click(spot.x, spot.y)
  await expect(field).toBeFocused()
  const value = await field.inputValue()
  const caret = await field.evaluate((element) => (element as HTMLTextAreaElement).selectionStart)
  expect(caret).toBeGreaterThan(value.indexOf(target))
  expect(caret).toBeLessThan(value.indexOf(target) + target.length)
  expect(await page.evaluate(() => window.scrollY)).toBe(spot.scrolled)

  await page.setViewportSize({ width: 390, height: reduced })
  expect(spot.y).toBeGreaterThan(reduced)
  const tapped = async () => ((await field.boundingBox())?.y ?? 0) + spot.below
  await expect.poll(async () => Math.abs((await tapped()) - reduced / 2)).toBeLessThanOrEqual(lineHeight)
  // Inside the viewport and under no bar: the field is what shows at that point.
  const y = await tapped()
  expect(await field.evaluate((element, at) => document.elementFromPoint(at.x, at.y) === element, { x: spot.x, y })).toBe(true)
}

import { pickStockVariety } from './helpers/stockVariety.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { pickGram } from './helpers/soldBy.js'
