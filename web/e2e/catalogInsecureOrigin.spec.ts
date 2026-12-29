/// <reference lib="dom" />
/**
 * Copiar on a genuinely insecure origin (review finding, carried from the clipboard
 * subtask: "the plain-http execCommand path is proven only in jsdom with stubbed
 * globals"; plan, "Clipboard over plain http" — the home network serves the app over
 * plain http, ADR-0002, and a phone browser there treats the page as insecure and
 * withholds `navigator.clipboard` entirely).
 *
 * `127.0.0.1` (every other e2e spec's base URL) is the one carve-out in the
 * platform's own secure-context rule, so it cannot prove this path; this spec runs
 * against `http://apostrophe.test` instead, a host that is not localhost and not
 * https, so `window.isSecureContext` reads `false` there exactly as it would on a
 * seller's home network.
 *
 * `apostrophe.test` needs no real DNS entry or `/etc/hosts` edit: `page.route`
 * intercepts every request *before* the browser would resolve or connect to it and
 * answers it itself, having fetched the real response from the real backend
 * (`route.fetch`/`route.fulfill`) — the interception happens in the browser's
 * network stack, so the renderer never actually attempts a connection to the fake
 * host. The backend sees ordinary requests to `127.0.0.1`; the page only ever
 * believes it is talking to `apostrophe.test`.
 *
 * Verification doesn't read the OS clipboard back: `navigator.clipboard` does not
 * exist at all on an insecure origin (its very existence is secure-context gated),
 * so there is nothing to call `readText()` on, and headless Chromium's OS-level
 * clipboard is not reliably available without a secure context either. Instead this
 * spies on `document.execCommand` itself (installed before any app code runs, via
 * `addInitScript`) and records the hidden textarea's value at the moment of the
 * `'copy'` call — proving the exact string `clipboard.ts`'s fallback handed the
 * browser, which is what the PRD's "the clipboard equals the API's text with its paired
 * `**` removed" asks for here just as directly as reading the clipboard back would.
 */

import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './helpers/labels.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { e2eBaseUrl } from './env.js'
import { newBusinessInvitationUrl } from './backend.js'
import { leaveOnboarding } from './helpers/signup.js'
import { CATALOG, STOCK_ENTRY_NEW, VARIETIES } from '../src/routes.js'
import { uniqueTag } from './helpers/unique.js'

const PASSWORD = 'correcthorsebattery'
const INSECURE_ORIGIN = 'http://apostrophe.test'

// The default header and footer are the seller's untouched ones and Rosa has a price and
// no other attribute: the server writes `**` around the header's word and Rosa's name, and
// the copy loses them with every line break kept. Written by hand.
const EXPECTED_PLAIN_TEXT =
  '🌿 CATALOG 🌿\n\n' +
  'Rosa\n• Price: $9.000/g\n\n' +
  '📩 Questions and orders by private message.'

interface ExecCommandSpy {
  __copiedViaExecCommand: string[]
}

test('Copiar still works through the execCommand fallback on a plain-http, non-localhost origin', async ({
  page,
}) => {
  await page.route('**/*', async (route) => {
    const requested = new URL(route.request().url())
    const target = new URL(requested.pathname + requested.search, e2eBaseUrl())
    const response = await route.fetch({ url: target.toString() })
    await route.fulfill({ response })
  })

  await page.addInitScript(() => {
    const copied: string[] = []
    ;(window as unknown as { __copiedViaExecCommand: string[] }).__copiedViaExecCommand = copied
    const original = document.execCommand.bind(document)
    document.execCommand = (commandId: string, showUi?: boolean, value?: string): boolean => {
      if (commandId === 'copy') {
        const active = document.activeElement
        if (active instanceof HTMLTextAreaElement) copied.push(active.value)
      }
      return original(commandId, showUi, value)
    }
  })

  const ownerEmail = `duena-insegura-${uniqueTag()}@example.com`
  const businessName = `Flores Inseguras ${uniqueTag()}`
  const inviteUrl = newBusinessInvitationUrl().replace(e2eBaseUrl(), INSECURE_ORIGIN)

  // Not `signUpNewBusiness`: this spec opens the invitation on `INSECURE_ORIGIN`, which
  // the helper (always the project's base URL) cannot do, and checks the origin first.
  await page.goto(inviteUrl)
  expect(page.url().startsWith(INSECURE_ORIGIN)).toBe(true)
  await page.getByLabel('Business name', { exact: true }).fill(businessName)
  await page.getByLabel('Email address', { exact: true }).fill(ownerEmail)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  const create = page.getByRole('button', { name: 'Create the business' })
  await expect(create).toBeEnabled()
  await create.click()
  await leaveOnboarding(page)
  await expect(page.locator('.encabezado__negocio')).toHaveText(businessName)

  expect(await page.evaluate(() => window.isSecureContext)).toBe(false)
  expect(await page.evaluate(() => typeof navigator.clipboard)).toBe('undefined')

  // A variety with a price and stock, so the catalog has something to copy.
  await page.goto(`${INSECURE_ORIGIN}${VARIETIES}`)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await pickGram(page)
  await page.getByRole('button', { name: 'Add the product' }).click()
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('9000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  await page.goto(`${INSECURE_ORIGIN}${STOCK_ENTRY_NEW}`)
  await pickStockVariety(page, 'Rosa')
  await (await stockEntryQuantity(page, 'Rosa')).fill('50')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('45000')
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())

  await page.goto(`${INSECURE_ORIGIN}${CATALOG}`)

  // Over plain http the share sheet is withheld (secure-context gated): only Copiar is offered.
  await expect(page.getByRole('button', { name: 'Copy' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Share' })).toHaveCount(0)

  await expectToast(page, 'Catalog copied', () => page.getByRole('button', { name: 'Copy' }).click())

  const copied = await page.evaluate(
    () => (window as unknown as ExecCommandSpy).__copiedViaExecCommand,
  )
  expect(copied).toEqual([EXPECTED_PLAIN_TEXT])

  // With an edit and the field focused, one tap hands `execCommand` the edited text.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'How it looks in Telegram' }).click()
  const field = page.getByRole('textbox', { name: 'How it looks in Telegram' })
  await field.fill('Hola Ana, **2x1** hoy')
  await expect(field).toBeFocused()
  await page.getByRole('button', { name: 'Copy' }).click()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as ExecCommandSpy).__copiedViaExecCommand.at(-1)))
    .toBe('Hola Ana, **2x1** hoy')
})

import { pickStockVariety } from './helpers/stockVariety.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { pickGram } from './helpers/soldBy.js'
