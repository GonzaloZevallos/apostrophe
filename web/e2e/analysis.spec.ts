/**
 * Análisis's own end-to-end run (plan, "Order": "The integration step runs the
 * end-to-end flow on the merged branch"; PRD metric "No curl": "the end-to-end
 * front run opens Análisis from Home's segment, moves back a month and reads each section").
 *
 * A seller prices a variety, buys stock, sells some of it and records an expense —
 * then opens Análisis from Home's segment, reads the month's variety row, the week-by-week,
 * day-by-week and expense sections, moves back a month (where there is nothing to
 * show, since everything above happened today) and reads every section again,
 * through the built front alone, against the real backend.
 */

import { STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './helpers/labels.js'
import { ANALYSIS, STOCK_ENTRY_NEW, VARIETIES, VARIETY_NEW, WITHDRAWAL_NEW } from '../src/routes.js'
import { expect, paidInCash, test } from './fixtures.js'
import { ANALYSIS_TEXT } from '../src/copy/analysis.js'
import { COMMON_TEXT } from '../src/copy/common.js'
import analysisFixture from '../src/api/fixtures/analysis.json' with { type: 'json' }
import { expectToast } from './helpers/toast.js'
import { expectPath } from './helpers/url.js'
import type { Locator, Page } from '@playwright/test'
import { signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { openAnalysis, openGastos } from './helpers/openScreens.js'
import { seedSale } from './helpers/seed.js'
import { setPriceDate } from './helpers/priceDate.js'
import { uniqueTag } from './helpers/unique.js'
import { BOTTOM_BAR, NEW_SALE_BUTTON } from './helpers/chrome.js'

/** A rule added to the page through CSSOM: the Content-Security-Policy blocks a `<style>` node. */
async function adoptCss(page: Page, css: string): Promise<void> {
  await page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  }, css)
}

test('a seller opens Análisis from the Home segment, moves back a month and reads each section', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  const ownerEmail = `duena-analisis-${uniqueTag()}@example.com`
  const businessName = `Flores del Análisis ${uniqueTag()}`

  await signUpNewBusiness(page, { businessName, email: ownerEmail })
  await expect(page.locator('.encabezado__negocio')).toHaveText(businessName)

  // A priced variety.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('900')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  // A stock entry (origin defaults to "Purchase"), backdated into last month so the
  // business's first record — and so "Previous month" — is not this same month.
  await page.goto(STOCK_ENTRY_NEW)
  const todayIso = await page.getByLabel('Date', { exact: true }).inputValue()
  await page.getByLabel('Date', { exact: true }).fill(firstOfMonth(todayIso, 1))
  await pickStockVariety(page, 'Rosa')
  await (await stockEntryQuantity(page, 'Rosa')).fill('50')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('20000')
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())

  // A cash sale, today.
  await seedSale(page, { customerId: null, lines: [{ product: 'Rosa', quantity: '10' }], payment: await paidInCash(page) })

  // An expense, today, with a category created inline.
  await openGastos(page)
  await page.getByRole('link', { name: 'Add expense' }).click()
  await page.getByRole('button', { name: 'Create a new category' }).click()
  await page.getByLabel('New category name', { exact: true }).fill('Flete')
  await page.getByRole('button', { name: 'Create category' }).click()
  await page.getByLabel('Amount', { exact: true }).fill('1500')
  await page.getByLabel('Details (optional)', { exact: true }).fill('Flete al mercado')
  await expectToast(page, 'Expense saved', () => page.getByRole('button', { name: /^Save expense/ }).click())

  // Home's Home | Analysis segment → Análisis.
  await openAnalysis(page)

  // The current month: the variety row, week by week, by weekday and both expense
  // breakdowns all carry this month's activity. At this (desktop-sized) viewport,
  // `AnalisisCompu.dc.html`'s tables are the ones on screen — the phone's cards
  // carry the same rows but are CSS-hidden here, the same switch the shell's own
  // side rail/bottom bar already make.
  await expect(page.getByText('You sold in the month')).toBeVisible()
  const varietyRow = page
    .locator('.analisis__tabla-contenedor--variedades tbody tr')
    .filter({ hasText: 'Rosa' })
  await expect(varietyRow).toBeVisible()
  await expect(varietyRow.getByRole('cell').nth(5)).toContainText('$') // Costo
  await expect(varietyRow.getByRole('cell').nth(6)).toContainText('$') // Margen

  await expect(page.getByText('Week by week · last 8')).toBeVisible()
  const weekRows = page.locator('.analisis__tabla-contenedor--semanas tbody tr')
  await expect(weekRows.first()).toBeVisible()

  await expect(page.getByText('By day of the week')).toBeVisible()
  await expect(page.locator('.analisis__dia').first()).toBeVisible()

  await expect(page.getByText('Expenses of the month')).toBeVisible()
  await expect(page.getByText('Flete').first()).toBeVisible()
  await expect(page.getByText('Kept apart, added in Stock').first()).toBeVisible()

  await expect(page.locator('.gastos__mes-etiqueta').first()).toHaveText(/\S/)
  const monthLabelBefore = await page
    .locator('.gastos__mes-etiqueta')
    .first()
    .textContent()

  // Move back a month: nothing happened then, so the variety table says so, while
  // the week/weekday sections (not tied to the chosen month) and the purchases line
  // keep showing, at $0.
  await page.getByRole('button', { name: 'Previous month' }).click()
  await expect(page.locator('.gastos__mes-etiqueta').first()).not.toHaveText(
    monthLabelBefore ?? '',
  )
  await expect(page.getByText('You did not sell or give away anything this month.')).toBeVisible()
  await expect(page.getByText('Week by week · last 8')).toBeVisible()
  await expect(weekRows.first()).toBeVisible()
  await expect(page.getByText('By day of the week')).toBeVisible()
  await expect(page.getByText('Kept apart, added in Stock').first()).toBeVisible()

  expect(consoleMessages).toEqual([])
})

/**
 * The cost lines on the rows, the header and "Desde el primer registro" (GH-141), through the
 * built front against the real backend. A cost is pending for the grams beyond every lot
 * (CONTEXT.md, Pending cost). The seeded business has:
 *
 * - Rosa: no stock entry at all, so everything taken from it is pending: a promotion of 2 g on
 *   the first of last month (a past month, fully pending), and today a negative adjustment of
 *   1 g (the current month's Stock shortfall, fully pending) and an own use of 1 g.
 * - Lirio: one purchase lot of 10 g for $ 10.000 and a sale of 15 g two weeks ago: its Costo de
 *   is $ 10.000 and 5 g without cost (a past week, partly pending).
 *
 * It saves screenshots of the header, the rows and "Desde el primer registro" at a phone and a
 * computer viewport, in both themes, as attachments of this test (the PR's evidence).
 */

function daysFrom(iso: string, days: number): string {
  const day = new Date(`${iso}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

function firstOfMonth(iso: string, monthsBack: number): string {
  const day = new Date(`${iso}T00:00:00Z`)
  day.setUTCDate(1)
  day.setUTCMonth(day.getUTCMonth() - monthsBack)
  return day.toISOString().slice(0, 10)
}

async function recordEntry(
  page: Page,
  entry: { date: string; grams: string; variety: string; origin: string; cost?: string },
): Promise<void> {
  await page.goto(STOCK_ENTRY_NEW)
  await page.getByLabel('Date', { exact: true }).fill(entry.date)
  await pickStockVariety(page, entry.variety)
  await (await stockEntryQuantity(page, entry.variety)).fill(entry.grams)
  await page.getByRole('button', { name: entry.origin, exact: true }).click()
  if (entry.cost !== undefined) await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill(entry.cost)
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())
}

async function recordWithdrawal(
  page: Page,
  withdrawal: { date: string; grams: string; variety: string; reason: string },
): Promise<void> {
  await page.goto(WITHDRAWAL_NEW)
  await page.getByLabel('Date', { exact: true }).fill(withdrawal.date)
  await pickWithdrawalVariety(page, withdrawal.variety)
  await fillWithdrawalQuantity(page, 1, withdrawal.grams)
  await pickWithdrawalReason(page, withdrawal.reason)
  await expectToast(page, 'Withdrawal saved', () => page.getByRole('button', { name: 'Save the withdrawal' }).click())
}

test('Análisis reads Cost of goods sold, Stock shortfall, Marketing and Own use, fully and partly pending', async ({
  page,
}, testInfo) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Flores del Costo ${uniqueTag()}`,
    email: `duena-costo-${uniqueTag()}@example.com`,
  })

  for (const name of ['Rosa', 'Lirio']) {
    await page.goto(VARIETIES)
    await page.getByRole('link', { name: 'New product' }).click()
    await expectPath(page, VARIETY_NEW)
    // The exact fill below is what waits for the form: an earlier screen's "Edit name" button is not a "Name" field.
    await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(name)
    await pickGram(page)
    await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  }
  await page.goto(STOCK_ENTRY_NEW)
  const today = await page.getByLabel('Date', { exact: true }).inputValue()
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: /Lirio/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  // The sale below is two weeks old, so the price has to be in force by then.
  await setPriceDate(page, firstOfMonth(today, 2))
  await page.getByLabel(/^List price/).fill('900')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  const lastMonth = firstOfMonth(today, 1)
  const twoWeeksAgo = daysFrom(today, -14)

  await recordEntry(page, {
    date: daysFrom(today, -30),
    grams: '10',
    variety: 'Lirio',
    origin: 'Purchase',
    cost: '10000',
  })
  await recordEntry(page, { date: today, grams: '-1', variety: 'Rosa', origin: 'Adjustment' })
  await recordWithdrawal(page, { date: lastMonth, grams: '2', variety: 'Rosa', reason: 'Marketing' })
  await recordWithdrawal(page, { date: today, grams: '1', variety: 'Rosa', reason: 'Own use' })

  await seedSale(page, { customerId: null, date: twoWeeksAgo, lines: [{ product: 'Lirio', quantity: '15' }], payment: await paidInCash(page) })

  // The computer: the week and month tables carry one cost sub-row under each row.
  await page.setViewportSize({ width: 1280, height: 920 })
  await page.goto(ANALYSIS)
  await expect(page.getByText('You sold in the month')).toBeVisible()
  const weekCosts = page.locator('.analisis__tabla-contenedor--semanas .analisis__fila-costos')
  const monthCosts = page.locator('.analisis__tabla-contenedor--meses .analisis__fila-costos')
  const weekRows = await weekCosts.count()
  expect(weekRows).toBeGreaterThan(2)
  for (const costs of [weekCosts, monthCosts]) {
    for (let i = 0; i < (await costs.count()); i += 1) {
      for (const label of ['You gave away', 'Cost of goods sold', 'Expenses', 'Purchases']) {
        await expect(costs.nth(i)).toContainText(label)
      }
    }
  }

  // A past week, partly pending: the costed 10 g plus 5 g still without a cost.
  await expect(
    weekCosts.filter({ hasText: 'Cost of goods sold $ 10.000 and 5 g without cost' }),
  ).toHaveCount(1)
  // A week with no sales reads a real $ 0.
  await expect(weekCosts.filter({ hasText: 'Cost of goods sold $ 0' }).first()).toBeVisible()
  // The current week, its first row, has the fully pending shortfall and own use.
  await expect(weekCosts.first()).toContainText('Stock shortfall 1 g without cost')
  await expect(weekCosts.first()).toContainText('Own use 1 g without cost')
  await expect(weekCosts.last()).not.toContainText('Stock shortfall')
  // A past month, fully pending promotion; only the current month has the shortfall.
  await expect(monthCosts.filter({ hasText: 'Marketing 2 g without cost' })).toHaveCount(1)
  await expect(monthCosts.filter({ hasText: 'Stock shortfall 1 g without cost' })).toHaveCount(1)
  await expect(monthCosts.first()).toContainText('Stock shortfall 1 g without cost')

  // The header and "Desde el primer registro": fully pending, grams only.
  const header = page.locator('.cuerpo > div').filter({ hasText: 'You sold in the month' }).first()
  await expect(header).toContainText('Stock shortfall 1 g without cost')
  await expect(header).toContainText('Own use 1 g without cost')
  const since = page.locator('.analisis__historico')
  await expect(since).toContainText('Stock shortfall 1 g without cost')
  await expect(since).toContainText('Marketing 2 g without cost')
  await expect(since).toContainText('Own use 1 g without cost')

  // Never a pending cost read as a zero, anywhere a cost line is drawn.
  for (const region of [weekCosts, monthCosts, header, since]) {
    await expect(region.first()).not.toContainText(/\$ 0 y \d/)
  }

  // The same rows on the phone, as cards.
  await page.setViewportSize({ width: 390, height: 844 })
  const phoneWeeks = page.locator('.analisis__semanas > .analisis__tarjeta')
  await expect(phoneWeeks.filter({ hasText: 'Cost of goods sold $ 10.000 and 5 g without cost' })).toHaveCount(1)
  await expect(phoneWeeks.first()).toContainText('Stock shortfall 1 g without cost')
  await expect(page.locator('.analisis__meses > .analisis__tarjeta').filter({ hasText: 'Marketing 2 g without cost' })).toHaveCount(1)

  // Screenshots for the PR: header, the rows and the since-the-first-record block, per
  // viewport and theme.
  for (const [viewport, size] of [
    ['telefono', { width: 390, height: 844 }],
    ['computadora', { width: 1280, height: 920 }],
  ] as const) {
    await page.setViewportSize(size)
    for (const theme of ['claro', 'oscuro']) {
      await page.evaluate((value) => {
        if (value === 'oscuro') document.documentElement.dataset.tema = 'oscuro'
        else document.documentElement.removeAttribute('data-tema')
      }, theme)
      const rows = viewport === 'telefono' ? page.locator('.analisis__semanas') : page.locator('.analisis__tabla-contenedor--semanas')
      const months = viewport === 'telefono' ? page.locator('.analisis__meses') : page.locator('.analisis__tabla-contenedor--meses')
      for (const [name, target] of [
        ['encabezado', header],
        ['semanas', rows],
        ['meses', months],
        ['desde-el-primer-registro', since],
      ] as const) {
        const file = testInfo.outputPath(`analisis-${viewport}-${theme}-${name}.png`)
        await target.screenshot({ path: file })
        await testInfo.attach(`analisis-${viewport}-${theme}-${name}`, { path: file, contentType: 'image/png' })
      }
    }
  }

  expect(consoleMessages).toEqual([])
})

test('Análisis cards fit at 320 px and at 246 px with a 60-character name and nine-digit figures', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Flores del Ancho ${uniqueTag()}`,
    email: `duena-ancho-${uniqueTag()}@example.com`,
  })

  const longName = `Variedad ${'Larguísimo'.repeat(6)}`.slice(0, 60)
  expect(longName).toHaveLength(60)
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill(longName)
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Variedad Larguísimo/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('900000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  // The first record is two weeks old, so there is more than the current week. 10 g are costed; the 500 g sold leave 490 g without a cost: a partly pending figure.
  await page.goto(STOCK_ENTRY_NEW)
  const today = await page.getByLabel('Date', { exact: true }).inputValue()
  await recordEntry(page, { date: daysFrom(today, -14), grams: '10', variety: longName, origin: 'Purchase', cost: '100000000' })
  await seedSale(page, { customerId: null, lines: [{ product: longName, quantity: '500' }], payment: await paidInCash(page) })

  // An expense with a 60-character category name and a nine-digit amount.
  const longCategory = `Categoría ${'Larguísimo'.repeat(6)}`.slice(0, 60)
  expect(longCategory).toHaveLength(60)
  await openGastos(page)
  await page.getByRole('link', { name: 'Add expense' }).click()
  await page.getByRole('button', { name: 'Create a new category' }).click()
  await page.getByLabel('New category name', { exact: true }).fill(longCategory)
  await page.getByRole('button', { name: 'Create category' }).click()
  await page.getByLabel('Amount', { exact: true }).fill('123456789')
  await page.getByLabel('Details (optional)', { exact: true }).fill('Gasto grande')
  await expectToast(page, 'Expense saved', () => page.getByRole('button', { name: /^Save expense/ }).click())

  for (const width of [320, 246]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(ANALYSIS)
    await expect(page.getByText('You sold in the month')).toBeVisible()

    // The page does not scroll sideways, and nothing in the cards' column is wider than it.
    const page_ = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
    const beyond = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.analisis *'))
        .filter((node) => node.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map((node) => `${node.tagName}.${node.className}:${node.textContent?.slice(0, 30)}`)
        .slice(0, 12),
    )
    expect(page_.scroll, `page scroll width at ${width} px; wider than the page: ${beyond.join(' | ')}`).toBeLessThanOrEqual(page_.client)
    const wide = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.analisis__principal, .analisis__principal *'))
        .filter((node) => node.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map((node) => `${node.tagName}.${node.className}:${node.textContent?.slice(0, 30)}`)
        .slice(0, 12),
    )
    expect(wide, `elements of the cards wider than the page at ${width} px`).toEqual([])

    const name = page.locator('.analisis__variedades .analisis__tarjeta-titulo').first()
    const truncated = await name.evaluate((node) => ({
      cut: node.scrollWidth > node.clientWidth,
      overflow: getComputedStyle(node).textOverflow,
    }))
    expect(truncated).toEqual({ cut: true, overflow: 'ellipsis' })

    // The hero's and the aside's figures are whole, with their "$", and the category name
    // ends in an ellipsis while its subtotal stays whole.
    const hero = page.locator('.analisis .cifra-xl')
    await expect(hero).toContainText('$')
    expect(await hero.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getClientRects().length
    })).toBe(1)
    const category = page.locator('.analisis__gastos .gastos__categoria-nombre', { hasText: longCategory.slice(0, 20) }).first()
    expect(await category.evaluate((node) => ({
      cut: node.scrollWidth > node.clientWidth,
      overflow: getComputedStyle(node).textOverflow,
    }))).toEqual({ cut: true, overflow: 'ellipsis' })
    const subtotal = page.locator('.analisis__gastos .gastos__categoria-subtotal', { hasText: '123.456.789' }).first()
    await expect(subtotal).toBeVisible()
    expect(await subtotal.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getClientRects().length
    })).toBe(1)

    // Average sale, Purchases and Cash of the week and month cards stay whole: one line, their
    // "$" or minus sign kept, no sideways scroll (checked above). Purchases of nine digits and a
    // nine-digit negative Cash are on the week two back; the month cards are checked for fit only.
    const lines = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.analisis__semanas > .analisis__tarjeta, .analisis__meses > .analisis__tarjeta'))
        .flatMap((card) => Array.from(card.querySelectorAll('.analisis__tarjeta-fila')).map((row) => ({
          weekly: card.parentElement?.classList.contains('analisis__semanas') === true,
          row: (row.textContent ?? '').replace(/\s+/g, ' ').trim(),
          pieces: Array.from(row.querySelectorAll('.analisis__tarjeta-cifra')).map((figure) => {
            const range = document.createRange()
            range.selectNodeContents(figure)
            return { text: figure.textContent ?? '', rects: range.getClientRects().length }
          }),
        }))),
    )
    const whole = lines.filter((line) => /^(Average sale|Purchases|cash) /.test(line.row) && line.pieces.length > 0)
    expect(whole.length).toBeGreaterThan(0)
    expect(whole.some((line) => line.row.startsWith('cash ')), `a Cash line is checked at ${width} px`).toBe(true)
    for (const line of whole) {
      for (const piece of line.pieces) {
        expect(piece.rects, `${line.row} at ${width} px`).toBe(1)
        expect(piece.text, `${line.row} at ${width} px`).toMatch(/^\$ -?\d/)
      }
    }
    expect(lines.some((line) => line.weekly && line.row === 'Purchases $ 100.000.000'), 'nine-digit Purchases').toBe(true)
    expect(lines.some((line) => line.weekly && /^cash \$ -\d{3}\.\d{3}\.\d{3}$/.test(line.row)), 'nine-digit negative Cash, written "$ -" as the Money format does').toBe(true)

    // Every pending line sits below the figure it belongs to, whole.
    const pendings = page.locator('.analisis__tarjeta-pendiente')
    expect(await pendings.count()).toBeGreaterThan(0)
    for (let i = 0; i < (await pendings.count()); i += 1) {
      const gap = await pendings.nth(i).evaluate((node) => {
        const figure = node.parentElement?.querySelector('.analisis__tarjeta-cifra')
        if (!figure) return Number.POSITIVE_INFINITY
        return node.getBoundingClientRect().top - figure.getBoundingClientRect().bottom
      })
      expect(gap).toBeGreaterThanOrEqual(0)
    }

    // The month selector keeps its height when the page is taller than its content.
    await page.setViewportSize({ width, height: 4000 })
    const nav = await page.locator('.gastos__mes').evaluate((node) => node.getBoundingClientRect().height)
    expect(nav).toBeLessThanOrEqual(48)
    await page.setViewportSize({ width, height: 844 })

    // The current week is set apart by its border, not by its fill alone.
    const edges = await page.locator('.analisis__semanas > .analisis__tarjeta').evaluateAll((cards) =>
      cards.map((card) => getComputedStyle(card).borderInlineStartWidth),
    )
    const [currentEdge, ...otherEdges] = edges
    expect(otherEdges.length).toBeGreaterThan(0)
    for (const edge of otherEdges) expect(currentEdge).not.toBe(edge)
  }

  // At 900 px neither the week nor the month table scrolls sideways, and neither does the page,
  // with this business's own nine-digit figures.
  await page.setViewportSize({ width: 900, height: 900 })
  await page.goto(ANALYSIS)
  await expect(page.getByText('You sold in the month')).toBeVisible()
  await expect(periodTables(page)).toHaveCount(2)
  for (const table of await periodTables(page).all()) expect(await sidewaysScroll(table)).toEqual([])

  // Growing only the height moves nothing: the month arrows keep their tops, the floating
  // "Nueva venta" button keeps its distance from the viewport's bottom edge, and the document does
  // not outgrow the viewport it was grown to. The measure rejects the two rules that once made
  // them slide.
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(ANALYSIS)
  await expect(page.getByText('You sold in the month')).toBeVisible()
  expect(await tallerMoves(page), 'untouched page').toEqual([])
  await adoptCss(page, '.analisis .gastos__mes { flex: 0 0 100% }')
  expect((await tallerMoves(page)).join(' '), 'month selector stretched again').toContain('gastos__mes-boton')
  await page.goto(ANALYSIS)
  await expect(page.getByText('You sold in the month')).toBeVisible()
  await adoptCss(page, '.analisis.pantalla { min-height: 100dvh; flex: 0 1 auto }')
  expect((await tallerMoves(page)).join(' '), 'screen minimum height back').toContain('documento-mas-alto-que-la-ventana')
  expect(consoleMessages).toEqual([])
})

/** The week and month tables, told apart from the variety table by their Cash column. */
function periodTables(page: Page): Locator {
  return page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: COMMON_TEXT.cash, exact: true }) })
}

/** What scrolls sideways around a table: the page, its container, or a table wider than that container. */
async function sidewaysScroll(table: Locator): Promise<string[]> {
  return table.evaluate((node) => {
    const root = document.documentElement
    const container = node.parentElement as HTMLElement
    const found: string[] = []
    if (root.scrollWidth > root.clientWidth) found.push(`page ${root.scrollWidth} > ${root.clientWidth}`)
    if (container.scrollWidth > container.clientWidth) found.push(`container ${container.scrollWidth} > ${container.clientWidth}`)
    const wider = node.getBoundingClientRect().width - container.getBoundingClientRect().width
    if (wider > 0.5) found.push(`table ${wider} px wider than its container`)
    return found
  })
}

/** Where an amount is drawn: its line boxes, its edges, and whether the window and its table's container hold it. */
async function placeOf(amount: Locator) {
  return amount.evaluate((node) => {
    const range = document.createRange()
    range.selectNodeContents(node)
    const box = node.getBoundingClientRect()
    const container = node.closest('table')!.parentElement!.getBoundingClientRect()
    return {
      lines: range.getClientRects().length,
      left: box.left,
      right: box.right,
      inWindow: box.left >= 0 && box.right <= document.documentElement.clientWidth + 0.5,
      inContainer: box.left >= container.left - 0.5 && box.right <= container.right + 0.5,
    }
  })
}

const NINE_DIGITS = 999999999

/** The shared fixture with nine-digit figures on every Product, week and month row, the Profit partly pending. */
function nineDigitAnalysis() {
  const base = structuredClone(analysisFixture)
  const wide = <Period extends (typeof base.weeks)[number] | (typeof base.months)[number]>(period: Period): Period => ({
    ...period,
    sales: NINE_DIGITS,
    average_sale: NINE_DIGITS,
    expenses: NINE_DIGITS,
    purchases: NINE_DIGITS,
    profit: { amount: -NINE_DIGITS, pending_quantity_by_unit: [{ unit: 'gram', quantity: 123456789 }] },
    cash: -NINE_DIGITS,
  })
  return {
    ...base,
    month: {
      ...base.month,
      products: base.month.products.map((variety) => ({ ...variety, sales_without_shipping: NINE_DIGITS })),
    },
    weeks: base.weeks.map(wide),
    months: base.months.map(wide),
  }
}

test('Sales, Profit and Cash of a nine-digit week and month are whole from 900 px up, with no sideways scroll', async ({
  page,
}) => {
  await signUpNewBusiness(page)
  await page.route('**/*', async (route) => {
    const request = route.request()
    if (request.resourceType() !== 'fetch' || request.method() !== 'GET') return route.fallback()
    if (/\/analysis$/.test(new URL(request.url()).pathname)) return route.fulfill({ json: nineDigitAnalysis() })
    return route.fallback()
  })

  for (const width of [900, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(ANALYSIS)
    await expect(periodTables(page)).toHaveCount(2)

    for (const table of await periodTables(page).all()) {
      expect(await sidewaysScroll(table), `${width} px`).toEqual([])

      const headers = await table.getByRole('columnheader').allTextContents()
      // The figure rows: the header row has no cell and the second line has one.
      const rows = (await table.getByRole('row').all()).slice(1).filter((_, index) => index % 2 === 0)
      expect(rows.length).toBeGreaterThan(0)
      for (const row of rows) {
        const amountIn = (column: string, text: string) =>
          row.getByRole('cell').nth(headers.indexOf(column)).getByText(text, { exact: true })
        // No rule parts a row from its own second line.
        await expect(row.getByRole('cell').first()).toHaveCSS('border-bottom-width', '0px')
        const places = []
        for (const [column, text] of [
          [COMMON_TEXT.sales, '$ 999.999.999'],
          [COMMON_TEXT.profit, '$ -999.999.999'],
          [COMMON_TEXT.cash, '$ -999.999.999'],
        ] as const) {
          const place = await placeOf(amountIn(column, text))
          expect(place, `${column} at ${width} px`).toMatchObject({ lines: 1, inWindow: true, inContainer: true })
          places.push(place)
        }
        const [, profit, cash] = places
        expect(cash!.left - profit!.right, `a gap between Profit and Cash at ${width} px`).toBeGreaterThanOrEqual(4)
      }
    }
  }

  // At the widest window the aside stays beside the tables, not below them.
  const aside = await page.getByRole('complementary').boundingBox()
  const weeks = await periodTables(page).first().boundingBox()
  expect(aside!.x).toBeGreaterThanOrEqual(weeks!.x + weeks!.width)
})

/** The shared fixture with two weekdays in a 2 to 1 ratio, a $0 one, rows of very different
 * text lengths, and expense blocks with a long category name and nine-digit amounts. */
function layoutAnalysis() {
  const base = structuredClone(analysisFixture)
  const sales = [499999999, 999999998, 0, 5, 1200, 30000, 7]
  const counts = [1, 999, 0, 1, 25, 3, 12345]
  const longName = `Categoría ${'Larguísimo'.repeat(5)}`
  const expenses = <Block extends typeof base.month_expenses>(block: Block): Block => ({
    ...block,
    categories: block.categories.map((category) => ({ ...category, name: longName, total: NINE_DIGITS })),
    purchases: NINE_DIGITS,
  })
  return {
    ...base,
    weekdays: base.weekdays.map((day, at) => ({ ...day, sales: sales[at]!, count: counts[at]! })),
    month_expenses: expenses(base.month_expenses),
    since_first_record_expenses: expenses(base.since_first_record_expenses),
  }
}

async function openLayoutAnalysis(page: Page): Promise<void> {
  await signUpNewBusiness(page)
  await page.route('**/*', async (route) => {
    const request = route.request()
    if (request.resourceType() !== 'fetch' || request.method() !== 'GET') return route.fallback()
    if (/\/analysis$/.test(new URL(request.url()).pathname)) return route.fulfill({ json: layoutAnalysis() })
    return route.fallback()
  })
  await page.goto(ANALYSIS)
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(7)
}

/** The track and the fill of one weekday's bar: the row's only child with no text, and its child. */
async function weekdayBar(page: Page, day: string): Promise<{ left: number; track: number; fill: number }> {
  return page.getByRole('complementary').getByText(day, { exact: true }).evaluate((label) => {
    const track = Array.from(label.parentElement!.children).find((child) => child.textContent === '')!
    const box = track.getBoundingClientRect()
    return { left: box.left, track: box.width, fill: track.firstElementChild!.getBoundingClientRect().width }
  })
}

test('the seven weekday bars share one scale, at phone and computer widths', async ({ page }) => {
  await openLayoutAnalysis(page)
  for (const width of [246, 320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const bars = []
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) bars.push(await weekdayBar(page, day))
    const [mon, tue, wed] = bars as [(typeof bars)[number], (typeof bars)[number], (typeof bars)[number]]
    for (const bar of bars) {
      expect(Math.abs(bar.track - tue.track), `equal tracks at ${width} px`).toBeLessThanOrEqual(0.5)
      expect(Math.abs(bar.left - tue.left), `tracks start together at ${width} px`).toBeLessThanOrEqual(0.5)
    }
    expect(tue.track, `a track to read at ${width} px`).toBeGreaterThanOrEqual(48)
    expect(Math.abs(tue.fill - tue.track), `the best day fills its track at ${width} px`).toBeLessThanOrEqual(1)
    expect(Math.abs(tue.fill - 2 * mon.fill), `2 to 1 at ${width} px`).toBeLessThanOrEqual(1)
    expect(wed.fill, `no bar for a $ 0 day at ${width} px`).toBe(0)
  }
})

test('on the computer the month selector is below the title and above every figure', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLayoutAnalysis(page)
  const title = await page.getByRole('heading', { level: 1, name: 'Analysis' }).boundingBox()
  const selector = await page.getByRole('button', { name: 'Previous month' }).boundingBox()
  expect(selector!.y).toBeGreaterThanOrEqual(title!.y + title!.height)
  const figures = await page.getByRole('main').getByText(/\$\s-?\d/).all()
  expect(figures.length).toBeGreaterThan(0)
  for (const figure of figures) {
    expect((await figure.boundingBox())!.y).toBeGreaterThanOrEqual(selector!.y + selector!.height)
  }
})

test('no Analysis amount takes more than one line, at any width', async ({ page }) => {
  await openLayoutAnalysis(page)
  for (const width of [320, 390, 900, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const found = await page.getByRole('main').evaluate((main) => {
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
      const split: string[] = []
      let amounts = 0
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        for (const match of (node.textContent ?? '').matchAll(/\$\s-?\d[\d.,]*/g)) {
          const range = document.createRange()
          range.setStart(node, match.index)
          range.setEnd(node, match.index + match[0].length)
          const tops = new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top)))
          amounts += 1
          if (tops.size > 1) split.push(match[0])
        }
      }
      return { amounts, split }
    })
    expect(found.amounts).toBeGreaterThan(0)
    expect(found.split, `amounts on two lines at ${width} px`).toEqual([])
  }
})

test('each section title starts at the left edge of what it names and sits closer to it', async ({ page }) => {
  await openLayoutAnalysis(page)
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(7)
    for (const title of await page.getByRole('heading', { level: 2 }).all()) {
      const place = await title.evaluate((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        let above: Element = node
        while (above.previousElementSibling === null) above = above.parentElement!
        const box = node.getBoundingClientRect()
        const next = node.nextElementSibling!.getBoundingClientRect()
        return {
          text: range.getClientRects()[0]!.left - box.left,
          edge: box.left - next.left,
          below: next.top - box.bottom,
          above: box.top - above.previousElementSibling!.getBoundingClientRect().bottom,
        }
      })
      const name = `${await title.textContent()} at ${width} px`
      expect(Math.abs(place.text), name).toBeLessThanOrEqual(0.5)
      expect(Math.abs(place.edge), name).toBeLessThanOrEqual(0.5)
      // The aside's first title has nothing above it on the computer: its column starts there.
      if (place.above >= 0) expect(place.below, name).toBeLessThan(place.above)
    }
  }
})

test('Análisis shows the Gift cost under "given away", its marker on its own line, at 320 px and 246 px', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Flores del Regalo ${uniqueTag()}`,
    email: `duena-regalo-${uniqueTag()}@example.com`,
  })
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Peonia')
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Peonia/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('900')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  // A lot of 10 g that cost nine digits, backdated into last month; a Gift of 500 g today: the
  // costed 10 g are nine digits of money and the other 490 g are pending.
  await page.goto(STOCK_ENTRY_NEW)
  const today = await page.getByLabel('Date', { exact: true }).inputValue()
  await recordEntry(page, { date: firstOfMonth(today, 1), grams: '10', variety: 'Peonia', origin: 'Purchase', cost: '100000000' })
  await seedSale(page, { customerId: null, lines: [{ product: 'Peonia', quantity: '500', gift: true }], payment: await paidInCash(page) })

  // The month header line and, inside it, the wrapper of "given away" (a direct child, whether or
  // not a marker gives it an aria-describedby).
  const header = page.locator('.pie').filter({ hasText: ANALYSIS_TEXT.regalados.trim() })
  const givenAway = header.locator(':scope > span', { hasText: 'given away' })

  for (const width of [320, 246]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(ANALYSIS)
    await expect(page.getByText('You sold in the month')).toBeVisible()
    await expect(header).toHaveCount(1)

    const money = givenAway.locator('.analisis__monto-cifra')
    const marker = header.locator('.analisis__regalados-marca')
    await expect(money).toHaveText('$ 100.000.000')
    await expect(marker).toHaveText('and 490 g without cost')

    const boxes = await header.evaluate((line) => {
      const wrapper = Array.from(line.children).find((child) => (child.textContent ?? '').includes('given away'))
      const figure = wrapper?.querySelector('.analisis__monto-cifra') ?? null
      const marca = line.querySelector('.analisis__regalados-marca')
      const range = document.createRange()
      if (figure !== null) range.selectNodeContents(figure)
      return {
        markerTop: marca?.getBoundingClientRect().top ?? Number.NaN,
        moneyBottom: figure?.getBoundingClientRect().bottom ?? Number.NaN,
        labelBottom: wrapper?.getBoundingClientRect().bottom ?? Number.NaN,
        moneyLines: range.getClientRects().length,
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }
    })
    expect(boxes.markerTop, `marker below the money at ${width} px`).toBeGreaterThanOrEqual(boxes.moneyBottom - 0.5)
    expect(boxes.markerTop, `marker below the label at ${width} px`).toBeGreaterThanOrEqual(boxes.labelBottom - 0.5)
    expect(boxes.moneyLines, `the money is one line at ${width} px`).toBe(1)
    expect(boxes.scroll, `no sideways scroll at ${width} px`).toBeLessThanOrEqual(boxes.client)
  }

  // The earlier month had no Gifts: the Money zero, with no marker.
  await page.getByRole('button', { name: 'Previous month' }).click()
  await expect(givenAway.locator('.analisis__monto-cifra')).toHaveText('$ 0')
  await expect(header.locator('.analisis__regalados-marca')).toHaveCount(0)
  expect(consoleMessages).toEqual([])
})

/**
 * The places of the month arrows and the "Nueva venta" button at 812 px and at the document's own height; the ones that
 * moved. The arrows sit in the flow, so their place is their top on the page. The + stands in the bar
 * (`position: fixed`), so its place is its distance from the viewport's bottom edge: its top moves with the
 * viewport by design. A screen taller than its content shows as the document outgrowing the viewport it was grown to.
 */
async function tallerMoves(page: Page): Promise<string[]> {
  const places = () =>
    page.evaluate(
      ({ button, bar }) =>
        Array.from(document.querySelectorAll(`.gastos__mes-boton, ${button}`)).map((node) => {
          const box = node.getBoundingClientRect()
          const floats = getComputedStyle(node.closest(bar) ?? node).position === 'fixed'
          return `${node.className}@${Math.round(floats ? window.innerHeight - box.bottom : box.top + window.scrollY)}`
        }),
      { button: NEW_SALE_BUTTON, bar: BOTTOM_BAR },
    )
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  await page.setViewportSize({ width: size.width, height: 812 })
  const before = await places()
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  const grown = Math.max(height, 812)
  await page.setViewportSize({ width: size.width, height: grown })
  const after = await places()
  const outgrown = await page.evaluate((viewport) => document.documentElement.scrollHeight > viewport, grown)
  await page.setViewportSize(size)
  const moved = before.filter((place, index) => place !== after[index])
  return outgrown ? [...moved, 'documento-mas-alto-que-la-ventana'] : moved
}

import { fillWithdrawalQuantity, pickStockVariety, pickWithdrawalReason, pickWithdrawalVariety } from './helpers/stockVariety.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { pickGram } from './helpers/soldBy.js'
