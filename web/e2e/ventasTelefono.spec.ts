/**
 * The sales screens on a real phone browser, end to end (GH-78, subtask "nv-loading"): a sale is
 * recorded from a phone with an existing customer, with a new one made from inside the
 * sheet and with none; and at 320, 375 and 430 px, Nueva venta, Ventas and a sale's detail
 * (dialogs included) overflow nowhere sideways, every interactive element is at least 44 px
 * tall, every input at least 16 px, and Ventas' tabs sit in two or four columns, never three.
 *
 * That holds with the text at 130 % (GH-104): the scaled cases run at the real widths 320, 375
 * and 430, with every element's font size, px line height and the root's rem scaled by
 * `helpers/textScale.ts` (read its header for what that models and what it leaves out). The
 * target stays 44 px and the input floor becomes 16 px × 1.3. Two more cases narrow the viewport
 * to 246 and 331 px, the widths 320 and 430 get at 130 % page zoom, with the text unscaled: they
 * model page zoom, not text size.
 */

import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { SALE_NEW, SALES, VARIETIES } from '../src/routes.js'
import { expect, test, withToastRecorder, type WorkerServer } from './fixtures.js'
import { expectToast, floatingBoxOf } from './helpers/toast.js'
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'
import { signUpNewBusiness } from './helpers/signup.js'
import { setPriceDate } from './helpers/priceDate.js'
import { chooseCustomer, chosenCustomerName, closeNewSale, collectButton, confirmDiscard, createCustomerInSale, customerSearchSheet, discardQuestion, fillSaleLine, payInFull, saleBarStatus, saveSale } from './helpers/sale.js'
import {
  LOADING_MARKER,
  PHONE_CONTEXT,
  TEXT_SCALE,
  expectNoSidewaysOverflow,
  expectThumbSized,
} from './helpers/textScale.js'
import { uniqueTag } from './helpers/unique.js'

const HEIGHT_AT = { 246: 720, 320: 720, 331: 900, 375: 812, 430: 900 }

interface PhoneCase {
  name: string
  width: number
  height: number
  scale: number
}

const phone = (name: string, width: keyof typeof HEIGHT_AT, scale: number): PhoneCase => ({
  name,
  width,
  height: HEIGHT_AT[width],
  scale,
})

const CASES: PhoneCase[] = [
  phone('320', 320, 1),
  phone('375', 375, 1),
  phone('430', 430, 1),
  phone('320 at 130 % text', 320, TEXT_SCALE),
  phone('375 at 130 % text', 375, TEXT_SCALE),
  phone('430 at 130 % text', 430, TEXT_SCALE),
  // What 130 % page zoom does to the CSS viewport; the text is not scaled.
  phone('320 at 130 % page zoom', 246, 1),
  phone('430 at 130 % page zoom', 331, 1),
]

test.use({ ...PHONE_CONTEXT, viewport: { width: 375, height: 812 } })

async function signUpWithAVariety(page: Page): Promise<void> {
  await signUpNewBusiness(page, { businessName: `Vivero Telefono ${uniqueTag()}`, email: `telefono-venta-${uniqueTag()}@example.com` })
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Jazmín')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Jazmín/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await setPriceDate(page, '2000-01-01')
  await page.getByLabel(/^List price/).fill('500')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
}

test('a sale is recorded from a phone: existing customer, new customer, none', async ({ page }) => {
  test.setTimeout(180_000)
  await signUpWithAVariety(page)
  const created = await page.request.post('/customers', {
    headers: FRONT_HEADER,
    data: { name: 'Marta Gómez', phone: '+5491155550011', vip: false },
  })
  expect(created.ok()).toBe(true)

  for (const customer of ['existing', 'new', 'none'] as const) {
    await page.goto(SALE_NEW)
    await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '10' })
    if (customer === 'existing') {
      await chooseCustomer(page, 'Marta Gómez')
    } else if (customer === 'new') {
      await createCustomerInSale(page, { name: 'Luz Díaz', phone: '+5491155550012' })
      // The sheets close by history, a moment after the customer is saved; until then the
      // picker's own list also names customers, so the chosen one is read once it is gone.
      await expect(customerSearchSheet(page)).toHaveCount(0)
      await expect(chosenCustomerName(page, 'Luz Díaz')).toBeVisible()
    }
    await expect(saleBarStatus(page)).toContainText('$ 5.000')
    await payInFull(page, 'Cash')
    await saveSale(page)
    await expect(page.getByText(/^Sale to .* saved$/)).toBeVisible()
  }
})

/** How many lines the text of `element` takes: its boxes, those that share a height counted once. */
async function linesOf(element: Locator): Promise<number> {
  return element.evaluate((node) => {
    const range = document.createRange()
    range.selectNodeContents(node)
    const boxes = [...range.getClientRects()].filter((box) => box.width > 0).sort((a, b) => a.top - b.top)
    let lines = 0
    let lineEnd = -Infinity
    for (const box of boxes) {
      if ((box.top + box.bottom) / 2 > lineEnd) lines += 1
      lineEnd = Math.max(lineEnd, box.bottom)
    }
    return lines
  })
}

/** What is wrong with how a floating notice stands over the Sheet's Collect, one line each. */
async function overCollect(page: Page, told: Locator): Promise<string[]> {
  const notice = await floatingBoxOf(told)
  const button = await collectButton(page).boundingBox()
  if (button === null) return ['Collect has no box']
  const bottom = notice.y + notice.height
  return bottom > button.y ? [`the notice ends at ${bottom}, below Collect's top at ${button.y}`] : []
}

test('the offline banner stays off Collect in the New sale Sheet, with the total on one line or wrapped', async ({ page }) => {
  test.setTimeout(240_000)
  await signUpWithAVariety(page)
  const banner = page.getByRole('status').filter({ hasText: "You're offline" })
  // At $ 500 a gram: a total of four digits and one of nine.
  const cases = [
    { width: 320, grams: '10', total: '$ 5.000', lines: 1 },
    { width: 320, grams: '200000', total: '$ 100.000.000' },
    { width: 246, grams: '10', total: '$ 5.000' },
    { width: 246, grams: '200000', total: '$ 100.000.000', lines: 2 },
  ] as const

  for (const { width, grams, total, ...expected } of cases) {
    const where = `${total} at ${width} px`
    await page.setViewportSize({ width, height: HEIGHT_AT[width] })
    await page.goto(SALE_NEW)
    await fillSaleLine(page, 1, { variety: 'Jazmín', grams })
    const status = saleBarStatus(page)
    await expect(status).toContainText(total)
    await page.context().setOffline(true)
    await expect(banner).toBeVisible()

    expect(await overCollect(page, banner), where).toEqual([])
    // By the text itself: Collect alone makes the bar 56 px, so two lines do not change its height.
    if ('lines' in expected) {
      const lines = await linesOf(status)
      if (expected.lines === 1) expect(lines, where).toBe(1)
      else expect(lines, where).toBeGreaterThan(1)
    }

    await page.context().setOffline(false)
    await expect(banner).toHaveCount(0)
    // A touched sale asks before the page is left.
    await closeNewSale(page)
    await confirmDiscard(page)
  }

  // The measurement rejects a notice moved onto Collect.
  await page.goto(SALE_NEW)
  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '10' })
  await page.context().setOffline(true)
  await expect(banner).toBeVisible()
  await banner.evaluate((element) => {
    let layer: HTMLElement | null = element as HTMLElement
    while (layer !== null && getComputedStyle(layer).position !== 'fixed') layer = layer.parentElement
    if (layer !== null) layer.style.bottom = '0px'
  })
  expect(await overCollect(page, banner)).toEqual([expect.stringMatching(/^the notice ends at [\d.]+, below Collect's top at [\d.]+$/)])
  await page.context().setOffline(false)
})

/** The screen's real content is up, and nothing on it is loading any more. */
async function settled(page: Page): Promise<void> {
  await expect(page.locator(LOADING_MARKER)).toHaveCount(0)
}

// One business for every case: signing up is the slow step, and each case only reads layout. The
// session cookie is kept in memory (never written to a file) and each case opens a fresh context
// from it, so no case sees another's scaling or viewport.
test.describe('phone sales sweep', () => {
  let session: Awaited<ReturnType<BrowserContext['storageState']>>

  test.beforeAll(async ({ browser, workerServer }) => {
    const context = await withToastRecorder(browser.newContext({
      ...PHONE_CONTEXT,
      baseURL: workerServer.url,
      viewport: { width: 375, height: 812 },
    }))
    const page = await context.newPage()
    await signUpWithAVariety(page)
    await page.goto(SALE_NEW)
    await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '10' })
    await payInFull(page, 'Cash')
    await saveSale(page)
    await expect(page.getByText(/^Sale to .* saved$/)).toBeVisible()
    session = await context.storageState()
    await context.close()
  })

  for (const phoneCase of CASES) {
    test(`Nueva venta, Ventas and a sale detail fit and are thumb-sized at ${phoneCase.name}`, async ({ browser, workerServer }) => {
      const context = await withToastRecorder(browser.newContext({
        ...PHONE_CONTEXT,
        baseURL: workerServer.url,
        viewport: { width: phoneCase.width, height: phoneCase.height },
        storageState: session,
      }))
      try {
        await sweep(await context.newPage(), phoneCase)
      } finally {
        await context.close()
      }
    })
  }

  // The keyboard's stand-in (headless Chromium draws none): the sale bar keeps to a shortened screen.
  test('with the viewport shortened the sale bar stays in view', async ({ browser, workerServer }) => {
    const context = await withToastRecorder(browser.newContext({
      ...PHONE_CONTEXT,
      baseURL: workerServer.url,
      viewport: { width: 375, height: 812 },
      storageState: session,
    }))
    try {
      const page = await context.newPage()
      await page.goto(SALE_NEW)
      await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '10' })
      await page.setViewportSize({ width: 375, height: 380 })
      await expect(saleBarStatus(page)).toBeInViewport({ ratio: 1 })
      await expect(collectButton(page)).toBeInViewport({ ratio: 1 })
    } finally {
      await context.close()
    }
  })

  test.describe('the measurement rejects what it must', () => {
    async function onVentas(
      browser: Browser,
      server: WorkerServer,
      options: { phone: boolean },
    ): Promise<{ context: BrowserContext; page: Page }> {
      const context = await withToastRecorder(browser.newContext({
        baseURL: server.url,
        // `test.use` is the default of every context, so the desktop one says so itself.
        ...(options.phone ? PHONE_CONTEXT : { isMobile: false, hasTouch: false }),
        viewport: { width: 375, height: 812 },
        storageState: session,
      }))
      const page = await context.newPage()
      await page.goto(SALES)
      await expect(page.locator('.sale-card').first()).toBeVisible()
      await settled(page)
      return { context, page }
    }

    test('a screen that is still loading', async ({ browser, workerServer }) => {
      const { context, page } = await onVentas(browser, workerServer, { phone: true })
      await page.evaluate(() => document.querySelector('main')?.insertAdjacentHTML('beforeend', '<div class="cargando"></div>'))
      await expect(expectNoSidewaysOverflow(page, 'loading', TEXT_SCALE)).rejects.toThrow(/still loading/)
      await expect(expectThumbSized(page, 'loading', 1)).rejects.toThrow(/still loading/)
      await context.close()
    })

    test('an element the scaling did not reach', async ({ browser, workerServer }) => {
      const { context, page } = await onVentas(browser, workerServer, { phone: true })
      await page.evaluate(() =>
        document.querySelector<HTMLElement>('main *')?.style.setProperty('font-size', '10px', 'important'),
      )
      await expect(expectThumbSized(page, 'uncovered', TEXT_SCALE)).rejects.toThrow(/not at baseline/)
      await context.close()
    })

    // The guards pass in these: only the measurement itself can fail.
    async function inMain(
      browser: Browser,
      server: WorkerServer,
      html: string,
      css: string,
      measure: (page: Page) => Promise<void>,
      pattern: RegExp,
    ): Promise<void> {
      const { context, page } = await onVentas(browser, server, { phone: true })
      // The markup carries no `style` attribute, which the Content-Security-Policy blocks.
      await page.evaluate(
        ({ markup, style }) => {
          const main = document.querySelector('main')
          main?.insertAdjacentHTML('beforeend', markup)
          const added = main?.lastElementChild
          if (added instanceof HTMLElement) added.style.cssText = style
        },
        { markup: html, style: css },
      )
      await expect(measure(page)).rejects.toThrow(pattern)
      await context.close()
    }

    test('an element wider than the screen', async ({ browser, workerServer }) => {
      await inMain(
        browser,
        workerServer,
        '<div></div>', 'width: 2000px; height: 5px', (page) => expectNoSidewaysOverflow(page, 'wide', 1), /overflow/)
    })

    test('a control under 44 px', async ({ browser, workerServer }) => {
      await inMain(
        browser,
        workerServer,
        '<button type="button">Corto</button>', 'display: block; height: 30px', (page) => expectThumbSized(page, 'short', 1), /small controls/)
    })

    test('an input under 16 px, and one under 16 px × the scale', async ({ browser, workerServer }) => {
      const field = '<input aria-label="Chico" />'
      const css = 'display: block; height: 48px; font-size: 15px'
      await inMain(browser, workerServer, field, css, (page) => expectThumbSized(page, 'unscaled', 1), /font under 16/)
      await inMain(browser, workerServer, field, css, (page) => expectThumbSized(page, 'scaled', TEXT_SCALE), /font under 20\.8/)
    })

    test('a page without a coarse pointer', async ({ browser, workerServer }) => {
      const { context, page } = await onVentas(browser, workerServer, { phone: false })
      await expect(expectNoSidewaysOverflow(page, 'desktop', 1)).rejects.toThrow(/coarse pointer/)
      await context.close()
    })
  })
})

async function sweep(page: Page, { name, scale }: PhoneCase): Promise<void> {
  await page.goto(SALE_NEW)
  await fillSaleLine(page, 1, { variety: 'Jazmín', grams: '10' })
  await expect(saleBarStatus(page)).toBeVisible()
  await settled(page)
  await expectNoSidewaysOverflow(page, `${name}: Nueva venta`, scale)
  await expectThumbSized(page, `${name}: Nueva venta`, scale)
  await closeNewSale(page)
  await expect(discardQuestion(page)).toBeVisible()
  await settled(page)
  await expectThumbSized(page, `${name}: the discard dialog`, scale)
  await confirmDiscard(page)

  await page.goto(SALES)
  await expect(page.locator('.sale-card').first()).toBeVisible()
  await settled(page)
  const tabs = page.getByRole('group', { name: 'Period' })
  await expect(tabs.getByRole('button')).toHaveCount(4)
  const columns = await tabs
    .locator('.pestanas__celdas')
    .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length)
  expect([2, 4], `${name}: tab columns`).toContain(columns)
  await expectNoSidewaysOverflow(page, `${name}: Ventas`, scale)
  await expectThumbSized(page, `${name}: Ventas`, scale)

  await page.locator('.sale-card').first().click()
  await expect(page.getByRole('button', { name: 'Void' })).toBeVisible()
  await settled(page)
  await expectNoSidewaysOverflow(page, `${name}: the detail`, scale)
  await expectThumbSized(page, `${name}: the detail`, scale)
  await page.getByRole('button', { name: 'Void' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await settled(page)
  await expectThumbSized(page, `${name}: the delete dialog`, scale)
  await page.getByRole('button', { name: 'No, keep it' }).click()
}
