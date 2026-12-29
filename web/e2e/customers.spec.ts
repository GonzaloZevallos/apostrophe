/**
 * GH-54's own end-to-end run (plan, "Subtasks: front"): a customer without a phone
 * number is a normal customer, proven against the real backend, through the built
 * front alone — never a mock of either side.
 *
 * Depends on `customers-backend`: this branch is rebased onto it (plan, "Order":
 * "Merge only after `customers-backend` is approved: rebase onto it, with the
 * end-to-end spec below green against the real backend"), so this spec runs
 * against the real optional-phone domain, API and migration. What proves it
 * green is `web-e2e`'s own run, not a claim in this comment.
 *
 * Covers the PRD's own lifecycle for a customer with no number: registered, edited,
 * found by name, chosen for a sale left owing, paid through Registrar cobro, and
 * shown in Te deben — plus a new no-number customer created from the sale customer search
 * and sold to (its duration is not measured, docs/adr/0038), and that nothing personal reaches the console or the browser's own storage.
 */

import { CUSTOMER, CUSTOMERS, CUSTOMER_NEW, SALE, SALES, SALE_NEW, VARIETIES } from '../src/routes.js'
import type { Locator, Page } from '@playwright/test'
import { expectPath } from './helpers/url.js'
import { openAllCustomers } from './helpers/openScreens.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { expectToast, floatingBoxOf } from './helpers/toast.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { chosenCustomerName, createCustomerInSale, customerNewSaleLink, expectNewSaleOpen, expectSaleReadyToSend, fillSaleLine, leaveOwing, openNewSale, saveSale, saveSaleButton } from './helpers/sale.js'
import { expectOnlyTheThemeStored } from './helpers/storage.js'
import { uniqueTag } from './helpers/unique.js'
import { seedLedger } from './helpers/ledger.js'
import { bottomBar, bottomChromeTop } from './helpers/chrome.js'

/** The customer's card, never the list beside it on a computer (the list holds the search box):
 * its "Te debe" and "Credit" are what these specs read. */
function cardOf(page: Page) {
  return page.locator('main').filter({ hasNot: page.getByLabel('Search customer', { exact: true }) })
}

test('a customer with no phone number is registered, edited, sold to, paid and shown in Te deben', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  const ownerEmail = `duena-sin-telefono-${uniqueTag()}@example.com`
  const businessName = `Flores Sin Telefono ${uniqueTag()}`

  await signUpNewBusiness(page, { businessName, email: ownerEmail })
  await expect(page.locator('.encabezado__negocio')).toHaveText(businessName)

  // One priced variety, $1.000 a unit — round figures for every assertion below.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Jazmín')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Jazmín/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  // Registered with no phone number at all.
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill('Noe Sinnumero')
  await expectToast(page, 'Customer saved', () => page.getByRole('button', { name: 'Save', exact: true }).click())
  await expectPath(page, CUSTOMER)
  await expect(page.getByText('Customer saved')).toBeVisible()

  await page.goto(CUSTOMERS)
  // Nobody owes yet: she is on the full list.
  await openAllCustomers(page)
  // Found by name, in the list: no phone line, no dash, no placeholder.
  const row = page.getByRole('link', { name: /Noe Sinnumero/ })
  await expect(row).toBeVisible()
  await expect(row.locator('.lista-clientes__telefono')).toHaveCount(0)
  await expect(row).not.toContainText('-')
  await expect(row).not.toContainText('Sin teléfono')

  // The card's header shows no phone line either: no label, no dash, no 'No phone'.
  await row.click()
  await expectPath(page, CUSTOMER)
  await expectNoPhoneLine(page)

  // Edited: still no phone number, and the edit form shows no required marker on
  // the phone field while it stays usable.
  await page.getByRole('link', { name: 'Edit' }).click()
  await expect(page.getByLabel('Phone', { exact: true })).toHaveValue('')
  await expectToast(page, 'Customer saved', () => page.getByRole('button', { name: 'Save', exact: true }).click())
  await expect(page.getByText('Customer saved')).toBeVisible()
  await expectNoPhoneLine(page)

  // Chosen for a sale, left owing — $4.000.
  await openNewSale(page, { customer: 'Noe Sinnumero' })
  await expectPath(page, SALE_NEW)
  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '4' })
  await leaveOwing(page)
  await saveSale(page)
  // The save lands on the Customer's file it started from, with the toast.
  await expectPath(page, CUSTOMER)
  await expect(page.getByText('Sale to Noe Sinnumero saved')).toBeVisible()

  await page.goto(CUSTOMERS)
  await page.getByRole('link', { name: 'Noe Sinnumero' }).first().click()
  await expect(page.locator('.ficha-deuda', { hasText: /Owes you\s*\$ 4\.000/ })).toBeVisible()

  // The block is a small label over a large figure: the figure is set in `cifra-l` (38px on a
  // 1.05 line, tracked at -0.04em), and larger than its label.
  const type = await page.locator('.ficha-deuda').evaluate((block) => {
    const read = (selector: string): CSSStyleDeclaration => {
      const node = block.querySelector(selector)
      if (node === null) throw new Error(`no ${selector}`)
      return getComputedStyle(node)
    }
    const figure = read('.monto-deuda')
    return {
      label: parseFloat(read('.ficha-deuda__rotulo').fontSize),
      fontSize: parseFloat(figure.fontSize),
      lineHeight: parseFloat(figure.lineHeight),
      letterSpacing: parseFloat(figure.letterSpacing),
    }
  })
  expect(Math.abs(type.fontSize - 38)).toBeLessThan(0.01)
  expect(Math.abs(type.lineHeight - 39.9)).toBeLessThan(0.01)
  expect(Math.abs(type.letterSpacing - -1.52)).toBeLessThan(0.01)
  expect(type.fontSize).toBeGreaterThan(type.label)

  // Paid in full through Registrar cobro.
  await page.getByRole('link', { name: 'Record payment' }).click()
  await page.getByRole('button', { name: 'All: $ 4.000' }).click()
  await choosePaymentMethod(page, 'Cash')
  await expectToast(page, 'Payment saved', () => page.getByRole('button', { name: 'Save' }).click())
  await expect(cardOf(page).getByText('Owes you', { exact: false })).toHaveCount(0)

  // A second customer, also without a phone number, created straight from Elegir
  // cliente inside a new sale, chosen and sold to in one run.
  await page.goto(SALE_NEW)
  await expectNewSaleOpen(page)
  await createCustomerInSale(page, { name: 'Sol Sinnumero' })
  await expect(chosenCustomerName(page, 'Sol Sinnumero')).toBeVisible()
  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '2' })
  await leaveOwing(page)
  await saveSale(page)
  // A typed address has no starting place: the save lands on Sales, with the toast.
  await expectPath(page, SALES)
  await expect(page.getByText('Sale to Sol Sinnumero saved')).toBeVisible()

  // Te deben lists the second, no-number customer's own fresh debt — the first
  // customer's debt is already settled, so she never named here.
  await page.goto(CUSTOMERS)
  const debtorRow = page.getByRole('region', { name: 'Owed to you' }).getByRole('link', { name: /^Sol Sinnumero/ })
  await expect(debtorRow).toBeVisible()
  await expect(debtorRow).toContainText('$ 2.000')
  await expect(page.getByRole('region', { name: 'Owed to you' }).getByRole('link', { name: 'Noe Sinnumero' })).toHaveCount(0)

  // Nothing personal or technical reaches the console or the browser's own storage.
  await expectOnlyTheThemeStored(page)
  expect(consoleMessages).toEqual([])
})

/**
 * The card's pinned footer ("New sale to <name>", GH-278): against the viewport, the ledger's
 * last row and the bottom bar, read only as bounding boxes relative to each other.
 */
interface Rect {
  x: number
  y: number
  width: number
  height: number
}

async function rectOf(locator: Locator): Promise<Rect> {
  const found = await locator.boundingBox()
  if (found === null) throw new Error('element has no box')
  return found
}

// Sub-pixel rounding only: the footer's bottom edge is the viewport's, less the (zero here) inset.
const SUBPIXEL = 1
// The + 's `--papel` ring (`--plus-ring`): drawn outside its box, kept clear by `--bottom-chrome-height`.
const PLUS_RING = 4
// What `--bottom-chrome-height` reserves over the bar's top: the + 's lift (10) and its ring (4).
const PLUS_OVERHANG = 14

async function viewportHeight(page: Page): Promise<number> {
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  return size.height
}

async function scrollTo(page: Page, fraction: number): Promise<void> {
  await page.evaluate((at) => {
    window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * at)
  }, fraction)
}

async function expectTheDocumentScrolls(page: Page): Promise<void> {
  const scrolls = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)
  expect(scrolls).toBe(true)
}

/**
 * The footer rests on the viewport's bottom, or, when `aboveBar`, above the bar's + and its 4 px ring
 * (the highest bottom chrome edge) and no higher than the bottom token reserves over the bar's top.
 */
async function expectPinnedInView(page: Page, footer: Locator, aboveBar = false): Promise<void> {
  const height = await viewportHeight(page)
  const box = await rectOf(footer)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(height + SUBPIXEL)
  if (aboveBar) {
    expect(box.y + box.height).toBeLessThanOrEqual((await bottomChromeTop(page)) - PLUS_RING + SUBPIXEL)
    expect((await rectOf(bottomBar(page))).y - (box.y + box.height)).toBeLessThanOrEqual(PLUS_OVERHANG + SUBPIXEL)
  } else {
    expect(Math.abs(height - (box.y + box.height))).toBeLessThanOrEqual(SUBPIXEL)
  }
}

/**
 * What is wrong with how a floating notice stands over the card's button, one line each. The boxes
 * are the proof: a floating notice takes no pointer events, so the hit test passes under one too.
 */
async function noticeProblems(told: Locator, button: Locator): Promise<string[]> {
  const notice = await floatingBoxOf(told)
  const target = await rectOf(button)
  const problems: string[] = []
  if (notice.y < 0) problems.push(`the notice starts above the viewport, at ${notice.y}`)
  if (notice.y + notice.height > target.y) {
    problems.push(`the notice ends at ${notice.y + notice.height}, below the button's top at ${target.y}`)
  }
  const reached = await button.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    const hit = document.elementFromPoint(left + width / 2, top + height / 2)
    return hit !== null && element.contains(hit)
  })
  if (!reached) problems.push('the point at the button\'s centre does not hit it')
  return problems
}

async function expectAboveTheButton(page: Page, told: Locator, button: Locator): Promise<void> {
  for (const at of [0, 1]) {
    await scrollTo(page, at)
    expect(await noticeProblems(told, button), `at scroll ${at}`).toEqual([])
  }
}

test.describe('the card\'s pinned New sale footer on a phone', () => {
  test.use({ viewport: { width: 390, height: 700 } })

  test('a long ledger keeps it in view at load and mid-scroll, and at the end it clears the last row and the bar', async ({
    page,
  }) => {
    await signUpNewBusiness(page)
    const name = `Larga ${uniqueTag()}`
    await seedLedger(page, name, 9)
    const footer = page.locator('.ficha-cliente__pie')
    await expect(footer).toBeVisible()
    await expectTheDocumentScrolls(page)

    await scrollTo(page, 0)
    await expectPinnedInView(page, footer, true)
    await scrollTo(page, 0.5)
    await expectPinnedInView(page, footer, true)

    await scrollTo(page, 1)
    const end = await rectOf(footer)
    const last = await rectOf(page.locator('.cuenta-cliente__fila').last())
    const bar = await rectOf(bottomBar(page))
    expect(end.y).toBeGreaterThanOrEqual(last.y + last.height - SUBPIXEL)
    expect(end.y + end.height).toBeLessThanOrEqual(bar.y + SUBPIXEL)
  })

  test('a short card has it after the ledger, in view, above the bar and over nothing', async ({ page }) => {
    await signUpNewBusiness(page)
    const name = `Corta ${uniqueTag()}`
    await seedLedger(page, name, 1)
    const footer = page.locator('.ficha-cliente__pie')
    await expect(footer).toBeVisible()

    const height = await viewportHeight(page)
    const box = await rectOf(footer)
    const last = await rectOf(page.locator('.cuenta-cliente__fila').last())
    const bar = await rectOf(bottomBar(page))
    expect(box.y).toBeGreaterThanOrEqual(last.y + last.height - SUBPIXEL)
    expect(box.y + box.height).toBeLessThanOrEqual(height + SUBPIXEL)
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y + SUBPIXEL)
  })

  for (const [length, sales] of [['short', 1], ['long', 9]] as const) {
    test(`on a ${length} card the offline banner and the saved-Sale toast stand above New sale`, async ({ page }) => {
      await signUpNewBusiness(page)
      const name = `Aviso ${uniqueTag()}`
      const variety = await seedLedger(page, name, sales)
      const card = page.url()
      const button = customerNewSaleLink(page, name)
      await expect(button).toBeVisible()

      await page.context().setOffline(true)
      const banner = page.getByRole('status').filter({ hasText: OFFLINE_SENTENCE })
      await expect(banner).toBeVisible()
      await expectAboveTheButton(page, banner, button)
      await page.context().setOffline(false)
      await expect(banner).toHaveCount(0)

      // The toast lasts 5 s: the clock is paused before the tap that saves and stepped by hand.
      const clock = await installPageClock(page)
      await page.goto(card)
      await openNewSale(page, { customer: name })
      await fillSaleLine(page, 1, { variety, grams: '1' })
      await leaveOwing(page)
      await expectSaleReadyToSend(page)
      await clock.pause()
      const response = await pausedSave(page, clock, saleRow.isSave, () => saveSaleButton(page).click())
      const row = await saleRow.rowOf(page, response)
      const saved = `Sale to ${name} saved`
      // Until the reveal has placed the page, so it does not move what is scrolled below.
      await expect
        .poll(async () => {
          await clock.step(STEP_MS)
          return rowProblems(page, row, { toast: saved, floats: true, atOffset: true })
        }, { intervals: [STEP_MS] })
        .toEqual([])
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
      await expectAboveTheButton(page, page.getByText(saved, { exact: true }), button)
    })
  }

  test('the measurement rejects a notice that covers the button, which a hit test does not see', async ({ page }) => {
    await signUpNewBusiness(page)
    const name = `Tapada ${uniqueTag()}`
    await seedLedger(page, name, 1)
    const button = customerNewSaleLink(page, name)
    await page.context().setOffline(true)
    const banner = page.getByRole('status').filter({ hasText: OFFLINE_SENTENCE })
    await expect(banner).toBeVisible()

    const target = await rectOf(button)
    // The layer is moved so that its bottom edge is halfway down the button.
    await banner.evaluate((element, bottom) => {
      let layer: HTMLElement | null = element as HTMLElement
      while (layer !== null && getComputedStyle(layer).position !== 'fixed') layer = layer.parentElement
      if (layer !== null) layer.style.bottom = `${bottom}px`
    }, (await viewportHeight(page)) - (target.y + target.height / 2))

    expect(await noticeProblems(banner, button)).toEqual([
      expect.stringMatching(/^the notice ends at [\d.]+, below the button's top at [\d.]+$/),
    ])
  })
})

test.describe('the card\'s pinned New sale footer on a computer', () => {
  test.use({ viewport: { width: 1280, height: 600 } })

  test('a long ledger keeps it in view inside the right pane, and at the end it clears the last row', async ({
    page,
  }) => {
    await signUpNewBusiness(page)
    const name = `Larga ${uniqueTag()}`
    await seedLedger(page, name, 9)
    const footer = page.locator('.ficha-cliente__pie')
    await expect(footer).toBeVisible()
    await expectTheDocumentScrolls(page)

    const pane = await rectOf(page.locator('.clientes-paneles__detalle'))
    for (const at of [0, 0.5]) {
      await scrollTo(page, at)
      await expectPinnedInView(page, footer)
      const box = await rectOf(footer)
      expect(box.x).toBeGreaterThanOrEqual(pane.x - SUBPIXEL)
      expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width + SUBPIXEL)
    }

    await scrollTo(page, 1)
    const end = await rectOf(footer)
    const last = await rectOf(page.locator('.cuenta-cliente__fila').last())
    expect(end.y).toBeGreaterThanOrEqual(last.y + last.height - SUBPIXEL)
    expect(end.x).toBeGreaterThanOrEqual(pane.x - SUBPIXEL)
    expect(end.x + end.width).toBeLessThanOrEqual(pane.x + pane.width + SUBPIXEL)
  })
})
/**
 * The card after a failed re-read (GH-2043): the message sits on the Account heading line, and
 * nothing under it moves. The card's own two reads are failed, never the connection, so the
 * app-wide offline notice stays out of the way; `visibilitychange` is what reads them again.
 */
const LONG_SENTENCE = 'Something went wrong. Try again.'
const SHORT_SENTENCE = 'Something went wrong.'
const OFFLINE_SENTENCE = "You're offline"
/** The computer width. */
const COMPUTER = 1280
type Failure = 'dropped' | '500'

/** The Customer read and the account read of the card on screen. */
function cardReadsOf(page: Page): (url: URL) => boolean {
  const card = new URL(page.url()).pathname
  return (url) => url.pathname === card || url.pathname === `${card}/account`
}

/** Makes the card's reads fail, and returns the way back to answering them. */
async function failTheCardReads(page: Page, failure: Failure): Promise<() => Promise<void>> {
  const reads = cardReadsOf(page)
  await page.route(reads, (route) => {
    // The card's own address is also the Customer read's: only the reads fail.
    if (route.request().resourceType() !== 'fetch') return route.continue()
    return failure === 'dropped' ? route.abort() : route.fulfill({ status: 500, json: {} })
  })
  return () => page.unroute(reads)
}

/** Holds the card's next reads in flight until released, so the recovery can be measured. */
async function holdTheCardReads(page: Page): Promise<{ held: () => number; release: () => void; stop: () => Promise<void> }> {
  const reads = cardReadsOf(page)
  let held = 0
  let release: () => void = () => undefined
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(reads, async (route) => {
    if (route.request().resourceType() !== 'fetch') return route.continue()
    held += 1
    await released
    return route.continue()
  })
  return { held: () => held, release, stop: () => page.unroute(reads) }
}

async function readAgain(page: Page): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
}

/** The parts of the card these cases read. The first row is the newest Sale's title. */
function headingLineOf(page: Page) {
  const card = cardOf(page)
  const heading = card.getByRole('heading', { name: /^Account/ })
  const line = heading.locator('..')
  return {
    card,
    heading,
    line,
    message: line.getByRole('status').or(line.getByRole('alert')),
    firstRow: card.getByText('Sale #2', { exact: true }),
  }
}

async function openTheLedger(page: Page): Promise<void> {
  await signUpNewBusiness(page)
  await seedLedger(page, `Aviso ${uniqueTag()}`, 2)
}

async function expectSettledAndDrawn(page: Page): Promise<void> {
  await expect(headingLineOf(page).card).toHaveAttribute('data-account-settled', '')
  await page.evaluate(() => document.fonts.ready)
}

async function widthsOf(sentence: Locator): Promise<{ scrollWidth: number; clientWidth: number }> {
  return sentence.evaluate((node) => ({ scrollWidth: node.scrollWidth, clientWidth: node.clientWidth }))
}

async function expectNotTruncated(sentence: Locator): Promise<void> {
  const { scrollWidth, clientWidth } = await widthsOf(sentence)
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
}

async function fontSizeOf(locator: Locator): Promise<number> {
  return locator.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
}

async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

/** The one sentence on screen, checked against what each width must show. */
async function expectTheSentence(line: Locator, failure: Failure, width: number): Promise<void> {
  if (failure === 'dropped') {
    const offline = line.getByText(OFFLINE_SENTENCE, { exact: true })
    await expect(offline).toBeVisible()
    if (width !== 246) await expectNotTruncated(offline)
    expect(await fontSizeOf(offline)).toBeGreaterThanOrEqual(12)
    return
  }
  const shown = line
    .getByText(LONG_SENTENCE, { exact: true })
    .or(line.getByText(SHORT_SENTENCE, { exact: true }))
    .filter({ visible: true })
  await expect(shown).toHaveCount(1)
  expect(await fontSizeOf(shown)).toBeGreaterThanOrEqual(12)
  // The long one needs 303px of line: it fits at 390 and on the computer, not at 320 or 246.
  await expect(shown).toHaveText(width === 390 || width === COMPUTER ? LONG_SENTENCE : SHORT_SENTENCE)
  // At 246 the short one is cut: reported, and the wording stays.
  if (width !== 246) await expectNotTruncated(shown)
}

test('a failed re-read says so on one heading line and moves nothing, at every width', async ({ page }) => {
  await openTheLedger(page)

  for (const width of [390, 320, 246, COMPUTER]) {
    await page.setViewportSize({ width, height: 700 })
    for (const failure of ['dropped', '500'] as const) {
      await expectSettledAndDrawn(page)
      const { heading, line, message, firstRow } = headingLineOf(page)
      await expect(message).toHaveCount(0)
      const lineBefore = await rectOf(line)
      const rowBefore = await rectOf(firstRow)

      const recover = await failTheCardReads(page, failure)
      await readAgain(page)
      await expect(message).toHaveCount(1)
      await expectTheSentence(line, failure, width)
      expect((await rectOf(line)).height).toBe(lineBefore.height)
      // Beside the heading, not under it.
      const headingBox = await rectOf(heading)
      const messageBox = await rectOf(message)
      expect(messageBox.x).toBeGreaterThanOrEqual(headingBox.x + headingBox.width)
      expect(messageBox.y).toBeLessThan(headingBox.y + headingBox.height)
      expect(await fontSizeOf(heading)).toBeGreaterThanOrEqual(12)
      expect(await rectOf(firstRow)).toEqual(rowBefore)
      expect(await sidewaysOverflow(page)).toBe(0)

      await recover()
      const recovery = await holdTheCardReads(page)
      await readAgain(page)
      // Both reads are in flight: the message stays and nothing has moved.
      await expect.poll(recovery.held).toBe(2)
      await expect(message).toHaveCount(1)
      expect((await rectOf(line)).height).toBe(lineBefore.height)
      expect(await rectOf(firstRow)).toEqual(rowBefore)

      recovery.release()
      await expect(message).toHaveCount(0)
      await recovery.stop()
      await expectSettledAndDrawn(page)
      expect(await rectOf(firstRow)).toEqual(rowBefore)
    }
  }
})

test('at 320 with large text the message stays on one line and ends in an ellipsis', async ({ page }) => {
  await openTheLedger(page)
  await page.setViewportSize({ width: 320, height: 700 })
  await expectSettledAndDrawn(page)
  const { line, message } = headingLineOf(page)

  await failTheCardReads(page, '500')
  await readAgain(page)
  await expect(message).toHaveCount(1)
  await expectSettledAndDrawn(page)

  // Nothing re-renders between the scaling and the measurement: the read has failed and stays failed.
  const scaled = await applyTextScale(page, 'body', TEXT_SCALE)
  await expectTextScaled(page, scaled, TEXT_SCALE)

  const sentence = line.getByText(SHORT_SENTENCE, { exact: true })
  await expect(sentence).toBeVisible()
  const { scrollWidth, clientWidth } = await widthsOf(sentence)
  expect(scrollWidth).toBeGreaterThan(clientWidth)
  await expect(sentence).toHaveCSS('text-overflow', 'ellipsis')
  expect((await rectOf(sentence)).height).toBeLessThan(2 * (await fontSizeOf(sentence)))
  expect(await sidewaysOverflow(page)).toBe(0)
})
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { applyTextScale, expectTextScaled, TEXT_SCALE } from './helpers/textScale.js'
import { rowProblems, saleRow } from './helpers/accountRow.js'
import { installPageClock, STEP_MS } from './helpers/clock.js'
import { pausedSave } from './helpers/pausedSave.js'

/** A Customer with no phone: the card's header holds the name and no phone line, no dash, no
 * 'No phone' and no label (the header has no role or text of its own, so it is found by its class). */
async function expectNoPhoneLine(page: Page) {
  const header = page.locator('.ficha-cliente__encabezado')
  await expect(header).toBeVisible()
  await expect(header.locator('.ficha-cliente__telefono')).toHaveCount(0)
  await expect(header).not.toContainText('-')
  await expect(header).not.toContainText('No phone')
  await expect(header).not.toContainText('Phone')
}

test.describe('a Sale opened from its Account row, on a phone', () => {
  test.use({ viewport: { width: 320, height: 640 } })

  test('the linked row keeps its layout, the arrow names the Customer and back returns to the same scroll', async ({
    page,
  }) => {
    await signUpNewBusiness(page)
    // The longest name the server takes.
    const name = uniqueTag().padEnd(60, 'x')
    await seedLedger(page, name, 9)

    const link = page.getByRole('region', { name: /^Account/ }).getByRole('link').nth(5)
    const date = await rectOf(link.getByText(/^\d{2}\/\d{2}$/))
    const text = await rectOf(link.getByText(/^Sale #\d+$/).locator('..'))
    const figures = await rectOf(link.getByText(/^balance /).locator('..'))
    const row = await rectOf(link.locator('..'))
    expect(text.x).toBeGreaterThanOrEqual(date.x + date.width)
    expect(text.y).toBeLessThan(date.y + date.height)
    expect(date.y).toBeLessThan(text.y + text.height)
    expect(Math.abs(row.x + row.width - (figures.x + figures.width))).toBeLessThanOrEqual(SUBPIXEL)

    await link.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    const left = await page.evaluate(() => window.scrollY)
    expect(left).toBeGreaterThan(0)
    await link.click()

    await expectPath(page, SALE)
    const back = page.getByRole('button', { name: `‹ ${name}` })
    await expect(back).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)

    await back.click()
    await expectPath(page, CUSTOMER)
    await expect
      .poll(() =>
        page.evaluate(
          (wanted) => Math.abs(window.scrollY - Math.min(wanted, document.documentElement.scrollHeight - window.innerHeight)),
          left,
        ),
      )
      .toBeLessThanOrEqual(SUBPIXEL)
  })

  test('voiding it steps back to the same card without the row, the toast clear of New sale', async ({ page }) => {
    const clock = await installPageClock(page)
    await signUpNewBusiness(page)
    const name = uniqueTag()
    await seedLedger(page, name, 9)
    const card = new URL(page.url()).pathname

    const rows = page.getByRole('region', { name: /^Account/ }).getByRole('link')
    const voided = rows.filter({ has: page.getByText('Sale #5', { exact: true }) })
    await voided.click()
    await expectPath(page, SALE)
    await page.getByRole('button', { name: 'Void', exact: true }).click()
    const question = page.getByRole('alertdialog')
    const announced = await question.getByText(/ will owe you /).textContent()
    const balance = /will owe you (.+)\.$/.exec(announced ?? '')?.[1]
    if (balance === undefined) throw new Error(`no Balance announced in ${announced}`)

    // The bare layer: a locator holding the toast's words is the toast rule's to refuse.
    const layer = page.locator('.aviso-flotante')
    const newSale = customerNewSaleLink(page, name)
    // Paused, so the toast is still there to measure.
    await clock.pause()
    await expectToast(page, 'Sale deleted', async () => {
      await question.getByRole('button', { name: 'Yes, void' }).click()
      await expect
        .poll(
          async () => {
            await clock.step(STEP_MS)
            return (await layer.count()) + (await newSale.count())
          },
          { intervals: [STEP_MS] },
        )
        .toBe(2)
    })
    const toastBox = await floatingBoxOf(layer)
    expect(toastBox.y + toastBox.height).toBeLessThanOrEqual((await rectOf(newSale)).y)
    await clock.resume()

    expect(new URL(page.url()).pathname).toBe(card)
    await expect(voided).toHaveCount(0)
    await expect(rows).toHaveCount(8)
    await expect(page.getByText('Owes you', { exact: true }).locator('..')).toContainText(balance)
    const newest = rows.filter({ has: page.getByText('Sale #9', { exact: true }) })
    await expect(newest.getByText(/^balance /)).toHaveText(`balance ${balance}`)
  })
})
