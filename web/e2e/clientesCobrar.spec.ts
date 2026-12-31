/**
 * Clientes as redesigned, phone and computer, against the real backend through the built front
 * (customers.md, "On screen (Clientes)"; payments.md, "Owed to you"): the screen opens on "Owed to you"
 * (total, debtors oldest owing-since first, then the larger balance), with everyone A–Z one tap away on "All";
 * "Collect from <name>" on a row (a tap on a computer, a slide and a tap on the phone, where a closed
 * row shows nothing of it) opens Registrar cobro with that customer chosen, "All" fills the
 * whole balance in one tap, a payment is saved, and one move back returns to Clientes; the
 * customer's card offers "Nueva venta a <name>" with that customer already chosen.
 *
 * "In one move" is read from the browser's own history: a single `page.goBack()` after the
 * round trip never lands on Registrar cobro again. No test measures elapsed time (ADR-0038).
 */

import type { Locator, Page } from '@playwright/test'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMER_PAYMENT, CUSTOMERS, VARIETIES, pathTo } from '../src/routes.js'
import { watchConsole } from './console.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { expectRowClosed, slideAndCollect } from './helpers/slideRow.js'
import { OWING, businessToday, idAt, seedSale } from './helpers/seed.js'
import { openAllCustomers } from './helpers/openScreens.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectOnlyTheThemeStored } from './helpers/storage.js'
import { uniqueTag } from './helpers/unique.js'
import { expectPath } from './helpers/url.js'

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'computer', width: 1280, height: 800 },
]

/** The date a year before the business's today: older than every sale made today. */
function aYearBefore(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${String(Number(year) - 1)}-${month}-${day}`
}

async function registerCustomer(page: Page, name: string): Promise<number> {
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill(name)
  await expectToast(page, 'Customer saved', () => page.getByRole('button', { name: 'Save', exact: true }).click())
  const id = await idAt(page, CUSTOMER)
  await expect(page.getByText('Customer saved')).toBeVisible()
  return id
}

/** Sells `grams` units of Rosa ($1.000 each) to the customer on credit, through the session's own
 * requests, optionally dated a year before today instead of today. */
async function sellOnCredit(page: Page, customerId: number, grams: string, older = false): Promise<void> {
  // An older date has no list price, so the older sale carries its own, $1.000 each too: the line's total.
  await seedSale(page, {
    customerId,
    date: older ? aYearBefore(await businessToday(page)) : undefined,
    lines: [{ product: 'Rosa', quantity: grams, specialPrice: older ? String(Number(grams) * 1000) : undefined }],
    payment: OWING,
  })
}

/** The names of the debtors' "Collect from <name>" buttons, in the order Te deben lists them. */
async function debtorOrder(page: Page): Promise<(string | null)[]> {
  const owing = page.getByRole('region', { name: 'Owed to you' })
  return owing.getByRole('link', { name: /^Collect from / }).evaluateAll((links) => links.map((link) => link.getAttribute('aria-label')))
}

for (const viewport of VIEWPORTS) {
  test(`Clientes opens on Te deben, Cobrar collects from the row and back returns to Clientes (${viewport.name})`, async ({
    page,
  }) => {
    test.setTimeout(160_000)
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    const consoleMessages: string[] = []
    watchConsole(page, consoleMessages)

    await signUpNewBusiness(page, {
      businessName: `Flores de Clientes ${uniqueTag()}`,
      email: `duena-clientes-${uniqueTag()}@example.com`,
    })

    await page.goto(VARIETIES)
    await page.getByRole('link', { name: 'New product' }).click()
    await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
    await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
    await page.getByRole('link', { name: /Rosa/ }).click()
    await page.getByRole('link', { name: 'New price' }).click()
    await page.getByLabel(/^List price/).fill('1000')
    await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

    // Three debtors, none with a phone number, and one customer who owes nothing. Zoe is last
    // by name but owes since the oldest date; Beto and Carla owe since today, so they tie and the
    // larger balance (Carla's) comes first.
    await registerCustomer(page, 'Ana AlDia')
    const beto = await registerCustomer(page, 'Beto Deudor')
    await sellOnCredit(page, beto, '2')
    const carla = await registerCustomer(page, 'Carla Deudora')
    await sellOnCredit(page, carla, '5')
    const zoe = await registerCustomer(page, 'Zoe Vieja')
    await sellOnCredit(page, zoe, '3', true)

    const phone = viewport.name === 'phone'
    /** Opens Record payment from the debtor's row: a click on a computer, a real slide and tap on the phone. */
    const collectFrom = async (name: string, beforeTap?: () => Promise<void>): Promise<void> => {
      if (phone) return slideAndCollect(page, name, beforeTap)
      await page.getByRole('link', { name: `Collect from ${name}` }).click()
    }
    /** On the phone, at its two narrowest widths, nothing of "Collect" shows on a closed row. */
    const expectClosedRows = async (names: string[]): Promise<void> => {
      if (!phone) return
      for (const width of [320, viewport.width]) {
        await page.setViewportSize({ width, height: viewport.height })
        for (const name of names) await expectRowClosed(page, name)
      }
    }

    // Te deben first: the total, the debtors' count on its segment and the debtors oldest first, ties by larger balance.
    await page.goto(CUSTOMERS)
    const owing = page.getByRole('region', { name: 'Owed to you' })
    const owedSegment = page.getByRole('radio', { name: 'Owed to you', exact: true })
    await expect(owedSegment).toBeChecked()
    await expect(owing.getByRole('group', { name: 'Total owed' }).getByText('$ 10.000', { exact: true })).toBeVisible()
    await expect(owedSegment).toHaveText(/^Owed to you\s*·\s*3$/)
    expect(await debtorOrder(page)).toEqual(['Collect from Zoe Vieja', 'Collect from Carla Deudora', 'Collect from Beto Deudor'])
    // Whoever owes nothing is not on it.
    await expect(owing.getByRole('link', { name: /Ana AlDia/ })).toHaveCount(0)
    await expectClosedRows(['Zoe Vieja', 'Carla Deudora', 'Beto Deudor'])
    // She is only on "All", with no "Collect".
    await openAllCustomers(page)
    await expect(page.getByRole('link', { name: 'Collect from Ana AlDia' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /^Ana AlDia/ })).toBeVisible()
    await expectClosedRows(['Zoe Vieja', 'Carla Deudora', 'Beto Deudor'])
    if (phone) {
      // "All" rows slide too.
      await collectFrom('Carla Deudora')
      await expectPath(page, CUSTOMER_PAYMENT)
      await expect(page.getByRole('dialog', { name: 'Record payment' }).getByText(/Carla Deudora · owes you \$ 5\.000/)).toBeVisible()
      // Out of that entry first, so the "one move back" below cannot land on it.
      await page.goBack()
      await expectPath(page, CUSTOMERS)
      await page.goto(CUSTOMERS)
    }
    await owedSegment.click()
    await expect(owedSegment).toBeChecked()

    // "Collect from Carla Deudora": Registrar cobro with her chosen. The slide alone opens nothing.
    await collectFrom('Carla Deudora', async () => {
      await expectPath(page, CUSTOMERS)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
    await expectPath(page, CUSTOMER_PAYMENT)
    await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Record payment' }).getByText(/Carla Deudora · owes you \$ 5\.000/)).toBeVisible()

    // "All" fills the whole balance in one tap, and the payment is saved.
    await page.getByRole('button', { name: 'All: $ 5.000' }).click()
    await expect(page.getByLabel('Amount', { exact: true })).toHaveValue('$ 5.000')
    await choosePaymentMethod(page, 'Cash')
    await expectToast(page, 'Payment saved', () => page.getByRole('button', { name: 'Save' }).click())
    await expectPath(page, CUSTOMERS)

    // The section is the API's new answer: she left, the total and the count follow.
    await expect(owing.getByRole('group', { name: 'Total owed' }).getByText('$ 5.000', { exact: true })).toBeVisible()
    await expect(owedSegment).toHaveText(/^Owed to you\s*·\s*2$/)
    expect(await debtorOrder(page)).toEqual(['Collect from Zoe Vieja', 'Collect from Beto Deudor'])

    // One move back from Clientes does not land on Registrar cobro again.
    await page.goBack()
    await expect(page.getByRole('dialog', { name: 'Record payment' })).toHaveCount(0)
    await page.goto(CUSTOMERS)

    // "Close" returns to Clientes in one move, with the balance untouched.
    await collectFrom('Beto Deudor')
    await expectPath(page, CUSTOMER_PAYMENT)
    await page.getByRole('button', { name: 'Close' }).click()
    await expectPath(page, CUSTOMERS)
    await expect(owing.getByRole('group', { name: 'Total owed' }).getByText('$ 5.000', { exact: true })).toBeVisible()

    // The browser's own back does the same.
    await collectFrom('Beto Deudor')
    await expectPath(page, CUSTOMER_PAYMENT)
    await page.goBack()
    await expectPath(page, CUSTOMERS)

    // The rest of a row opens the card.
    await owing.getByRole('link', { name: /^Beto Deudor/ }).click()
    await expectPath(page, CUSTOMER)
    await sellOnCredit(page, beto, '1')

    // The sale landed on Beto: his debt grew from $ 2.000 to $ 3.000.
    await page.goto(CUSTOMERS)
    await expect(owing.getByRole('group', { name: 'Total owed' }).getByText('$ 6.000', { exact: true })).toBeVisible()

    await expectOnlyTheThemeStored(page)
    expect(consoleMessages).toEqual([])
  })
}

async function registerWithPhone(page: Page, name: string, phone: string): Promise<number> {
  await page.goto(CUSTOMER_NEW)
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Phone', { exact: true }).fill(phone)
  await expectToast(page, 'Customer saved', () => page.getByRole('button', { name: 'Save', exact: true }).click())
  return idAt(page, CUSTOMER)
}

/** The y of the text baseline inside `element`: a zero-height inline-block sits on it, and is removed. */
async function baselineOf(element: Locator): Promise<number> {
  return element.evaluate((node) => {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    let text = walker.nextNode()
    while (text !== null && text.textContent?.trim() === '') text = walker.nextNode()
    if (text === null) throw new Error('no text to measure')
    const wrap = document.createElement('span')
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0'
    text.parentNode!.insertBefore(wrap, text)
    wrap.append(text, probe)
    const y = probe.getBoundingClientRect().bottom
    wrap.replaceWith(text)
    return y
  })
}

/** The lines the text of `element` takes once the element is squeezed to 1px: one only if it cannot wrap. */
async function squeezedLines(element: Locator): Promise<number> {
  return element.evaluate((node: HTMLElement) => {
    const before = node.style.width
    node.style.width = '1px'
    const range = document.createRange()
    range.selectNodeContents(node)
    const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)))
    node.style.width = before
    return tops.size
  })
}

/** Whether the text of `element` is cut: a box from it up to `<body>` hides its overflow and is smaller than the text. */
async function isCut(element: Locator): Promise<boolean> {
  return element.evaluate((node) => {
    const range = document.createRange()
    range.selectNodeContents(node)
    const text = range.getBoundingClientRect()
    for (let box: Element | null = node; box !== null && box !== document.body; box = box.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(box)
      if (overflowX === 'visible' && overflowY === 'visible') continue
      const { left, right, top, bottom } = box.getBoundingClientRect()
      if (text.left < left - 0.5 || text.right > right + 0.5 || text.top < top - 0.5 || text.bottom > bottom + 0.5) return true
    }
    return false
  })
}

/** The box of the rendered text, not of its element: text that overflows its box shows here. */
async function textBox(element: Locator) {
  return element.evaluate((node) => {
    const range = document.createRange()
    range.selectNodeContents(node)
    const { left, right, top, bottom } = range.getBoundingClientRect()
    return { left, right, top, bottom }
  })
}

async function edges(element: Locator) {
  const box = (await element.boundingBox())!
  return { left: box.x, right: box.x + box.width, top: box.y, bottom: box.y + box.height }
}

type Edges = Awaited<ReturnType<typeof edges>>

const overlap = (a: Edges, b: Edges): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

test('on a computer a debtor’s row puts the name on top, and the amount and Collect on one baseline', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, {
    businessName: `Flores de Filas ${uniqueTag()}`,
    email: `duena-filas-${uniqueTag()}@example.com`,
  })

  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

  const name = 'Maria de los Angeles Fernandez de la Vega y Santa Cruz Ortiz'
  expect(name).toHaveLength(60)
  const debtor = await registerWithPhone(page, name, '+5491155550001')
  await seedSale(page, {
    customerId: debtor,
    lines: [{ product: 'Rosa', quantity: '1', specialPrice: '123456789' }],
    payment: OWING,
  })
  // A short name: a long one wraps on the computer and could make the settled row the taller one.
  await registerCustomer(page, 'Ana AlDia')

  for (const width of [900, 1024]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(CUSTOMERS)
    await openAllCustomers(page)
    const row = page.getByRole('link', { name: new RegExp(`^${name}`) })
    const settledRow = page.getByRole('link', { name: /^Ana AlDia/ })
    const collect = page.getByRole('link', { name: `Collect from ${name}` })
    const nameText = row.getByText(name, { exact: true })
    const amount = row.getByText('$ 123.456.789', { exact: true })
    const since = row.getByText(/^owes you since /)
    await expect(settledRow).toBeVisible()
    await expect(collect).toBeVisible()

    const nameBox = await edges(nameText)
    const amountText = await textBox(amount)
    const sinceText = await textBox(since)
    const button = await edges(collect)
    expect(Math.abs(amountText.left - nameBox.left), `${width}: amount under the name`).toBeLessThanOrEqual(0.5)
    expect(Math.abs((await baselineOf(amount)) - (await baselineOf(collect))), `${width}: baseline`).toBeLessThanOrEqual(1)
    expect(overlap(button, amountText), `${width}: button over the amount`).toBe(false)
    expect(overlap(button, sinceText), `${width}: button over the date`).toBe(false)
    expect(await squeezedLines(amount), `${width}: amount lines`).toBe(1)
    // The date may wrap, and squeezed it does: the count above can see a second line.
    expect(await squeezedLines(since), `${width}: date lines`).toBeGreaterThan(1)
    expect(await isCut(amount), `${width}: amount clipped`).toBe(false)
    expect(await isCut(since), `${width}: date clipped`).toBe(false)
    // The long name is truncated, so the check above can see a cut.
    expect(await isCut(nameText), `${width}: name clipped`).toBe(true)
    expect(await nameText.evaluate((node) => getComputedStyle(node).textOverflow === 'ellipsis' && node.scrollWidth > node.clientWidth), `${width}: name cut`).toBe(true)
    expect(button.bottom - button.top, `${width}: touch target`).toBeGreaterThanOrEqual(44)

    // The initials circle is the first thing each row draws.
    const initials = await edges(row.locator('xpath=./*[1]'))
    expect((await edges(settledRow.locator('xpath=./*[1]'))).left, `${width}: initials column`).toBe(initials.left)

    const item = await edges(collect.locator('xpath=..'))
    const settledItem = await edges(settledRow.locator('xpath=..'))
    expect(item.bottom - item.top, `${width}: taller than a settled row`).toBeGreaterThan(settledItem.bottom - settledItem.top)
    expect(item.bottom - button.bottom, `${width}: space under the button`).toBeGreaterThan(1)

    const list = await edges(collect.locator('xpath=../..'))
    for (const [what, box] of Object.entries({ initials, nameBox, amountText, sinceText, button })) {
      expect(box.left, `${width}: ${what} inside the list`).toBeGreaterThanOrEqual(list.left - 0.5)
      expect(box.right, `${width}: ${what} inside the list`).toBeLessThanOrEqual(list.right + 0.5)
    }

    // A pressed row link is scaled and filled: "Collect" must stay on top of it.
    const centre = { x: (button.left + button.right) / 2, y: (button.top + button.bottom) / 2 }
    await page.mouse.move(nameBox.left + 10, (nameBox.top + nameBox.bottom) / 2)
    await page.mouse.down()
    const onTop = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('aria-label'), centre)
    await page.mouse.move(0, 0)
    await page.mouse.up()
    expect(onTop, `${width}: pressed row`).toBe(`Collect from ${name}`)

    const amountMiddle = (amountText.top + amountText.bottom) / 2
    const cardPoints = {
      name: { x: nameBox.left + 10, y: (nameBox.top + nameBox.bottom) / 2 },
      amount: { x: amountText.left + 10, y: amountMiddle },
      'empty space': { x: (amountText.right + button.left) / 2, y: amountMiddle },
    }
    for (const [what, point] of Object.entries(cardPoints)) {
      await page.goto(CUSTOMERS)
      await openAllCustomers(page)
      await expect(collect).toBeVisible()
      await page.mouse.click(point.x, point.y)
      await expect(page, `${width}: ${what} opens the card`).toHaveURL(new RegExp(`${pathTo(CUSTOMER, { id: debtor })}$`))
    }

    await page.goto(CUSTOMERS)
    await openAllCustomers(page)
    await collect.click()
    await expectPath(page, CUSTOMER_PAYMENT)
    await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
  }

  expect(consoleMessages).toEqual([])
})
import { VARIETY_NAME_LABEL } from './helpers/labels.js'
