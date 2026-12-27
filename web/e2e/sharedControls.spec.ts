/**
 * A button with an icon and a word keeps the same space left and right of its content, also with
 * the text at 130 % on a 320 px phone (`docs/product/shared-controls.md`), measured in a real
 * browser: jsdom lays nothing out. The bar's + is the icon-only button: no padding, and its icon
 * centred. A long name in a button still ends in an ellipsis, and a row's buttons stay clear of
 * its name. The plain back arrow wraps a long name whole and keeps a 44 px target both ways.
 */

import { FRONT_HEADER } from '../src/api/frontHeader.js'
import type { Locator, Page } from '@playwright/test'
import {
  CUSTOMER,
  CUSTOMER_PAYMENT,
  EXPENSE_CATEGORIES,
  HOME,
  ONBOARDING_STOCK,
  SETTINGS_PAYMENT_METHODS,
  STOCK_ENTRY_NEW,
  VARIETY,
  VARIETY_NEW,
  VARIETY_PRICES,
  WITHDRAWAL_NEW,
  pathTo,
} from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { newSaleEntry } from './helpers/chrome.js'
import { customerNewSaleLink } from './helpers/sale.js'
import { OWING, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { pickStockVariety } from './helpers/stockVariety.js'
import { PHONE_CONTEXT, TEXT_SCALE, TOLERANCE, applyTextScale, expectTextScaled } from './helpers/textScale.js'
import { expectToast } from './helpers/toast.js'

/** `--espacio-lg`. */
const SIDE_PADDING = 16
/** `--plus-size`. */
const PLUS_BOX = 52
/** `--alto-tocable` and the variety row's padding above and below it, on a link button. */
const VARIETY_LINK_HEIGHT = 60
/** The least space between a control and another. */
const CONTROL_GAP = 8
/** `--espacio-xs`, between a quantity and its Unit. */
const QUANTITY_GAP = 4
/** `--alto-tocable`, the least a thumb target measures. */
const TARGET = 44
/** The layout height a one-line back arrow takes: one line of its text. */
const ARROW_LINE = 19
/** 60 characters each, and more than a 320 px button holds on one line. */
const LONG_NAME = 'Maria de los Angeles Fernandez Etcheverry de la Cruz Ramirez'
const UNKNOWN_NAME = 'Juan Bautista Sebastian Arrieta Goicoechea y Larralde Mendes'

test.use({ ...PHONE_CONTEXT, viewport: { width: 320, height: 700 } })

async function expectEvenSides(page: Page, button: Locator, where: string): Promise<void> {
  await expect(button).toBeVisible()
  await expectTextScaled(page, await applyTextScale(page, 'body', TEXT_SCALE), TEXT_SCALE)
  const box = await button.evaluate((element) => {
    const style = getComputedStyle(element)
    const outer = element.getBoundingClientRect()
    // The drawn content is the icon and each line of text: a wrapper's own box would fill the
    // button and hide uneven sides.
    const range = document.createRange()
    const rects = [...element.querySelectorAll('svg')].map((icon) => icon.getBoundingClientRect())
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let text = texts.nextNode(); text !== null; text = texts.nextNode()) {
      range.selectNodeContents(text)
      rects.push(...range.getClientRects())
    }
    const content = {
      left: Math.min(...rects.map((rect) => rect.left)),
      right: Math.max(...rects.map((rect) => rect.right)),
      top: Math.min(...rects.map((rect) => rect.top)),
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
    }
    return {
      paddingLeft: parseFloat(style.paddingLeft),
      paddingRight: parseFloat(style.paddingRight),
      left: content.left - outer.left,
      right: outer.right - content.right,
      above: content.top - outer.top,
      below: outer.bottom - content.bottom,
    }
  })
  expect(box.paddingLeft, `${where}: left padding`).toBeGreaterThanOrEqual(SIDE_PADDING)
  expect(box.paddingRight, `${where}: right padding`).toBeGreaterThanOrEqual(SIDE_PADDING)
  expect(box.left, `${where}: space left of the content`).toBeGreaterThanOrEqual(SIDE_PADDING - TOLERANCE)
  expect(box.right, `${where}: space right of the content`).toBeGreaterThanOrEqual(SIDE_PADDING - TOLERANCE)
  expect(Math.abs(box.left - box.right), `${where}: left and right differ`).toBeLessThanOrEqual(1)
  expect(box.above, `${where}: content above the button`).toBeGreaterThanOrEqual(-TOLERANCE)
  expect(box.below, `${where}: content below the button`).toBeGreaterThanOrEqual(-TOLERANCE)
}

/** The + icon's centre is the circle's centre, both ways. */
async function expectCentredIcon(button: Locator): Promise<void> {
  const off = await button.evaluate((element) => {
    const outer = element.getBoundingClientRect()
    const icon = element.querySelector('svg')!.getBoundingClientRect()
    return {
      x: Math.abs(icon.left + icon.width / 2 - (outer.left + outer.width / 2)),
      y: Math.abs(icon.top + icon.height / 2 - (outer.top + outer.height / 2)),
    }
  })
  expect(off.x, 'the + icon off the centre, horizontally').toBeLessThanOrEqual(1)
  expect(off.y, 'the + icon off the centre, vertically').toBeLessThanOrEqual(1)
}

/** The element holding a long name is cut with an ellipsis inside its button's padding. */
async function expectCutName(button: Locator, name: string): Promise<void> {
  await expect(button).toBeVisible()
  const cut = await button.getByText(name).evaluate((label) => {
    const control = label.closest('a, button')!.getBoundingClientRect()
    const own = label.getBoundingClientRect()
    return {
      overflowing: label.scrollWidth > label.clientWidth,
      ellipsis: getComputedStyle(label).textOverflow,
      left: own.left - control.left,
      right: control.right - own.right,
    }
  })
  expect(cut.overflowing, `${name}: cut`).toBe(true)
  expect(cut.ellipsis, `${name}: cut with`).toBe('ellipsis')
  expect(cut.left, `${name}: space left of it`).toBeGreaterThanOrEqual(SIDE_PADDING - TOLERANCE)
  expect(cut.right, `${name}: space right of it`).toBeGreaterThanOrEqual(SIDE_PADDING - TOLERANCE)
}

/** A row's name is under or over its Up button, or at least 8 px before it. */
async function expectClearName(row: Locator, name: string): Promise<void> {
  const up = await row.getByRole('button', { name: `Move ${name} up` }).boundingBox()
  const text = await row.getByText(name, { exact: true }).evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element.lastChild!)
    const { top, right, bottom } = range.getBoundingClientRect()
    return { top, right, bottom }
  })
  const sameLine = up!.y < text.bottom && up!.y + up!.height > text.top
  if (sameLine) expect(up!.x - text.right, `${name}: space before Up`).toBeGreaterThanOrEqual(CONTROL_GAP - TOLERANCE)
}

/** A button's icon sits on the line of its word. */
async function expectIconBesideWord(button: Locator, word: string): Promise<void> {
  const apart = await button.evaluate((element, label) => {
    const icon = element.querySelector('svg')!.getBoundingClientRect()
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let text = texts.nextNode()
    while (text !== null && !text.textContent!.startsWith(label)) text = texts.nextNode()
    const range = document.createRange()
    range.selectNodeContents(text!)
    const line = range.getClientRects()[0]!
    return Math.abs(icon.top + icon.height / 2 - (line.top + line.height / 2))
  }, word)
  expect(apart, `${word}: the icon on another line`).toBeLessThanOrEqual(4)
}

test('buttons with an icon and a word keep even sides at 130 % text, and the + keeps no padding', async ({ page }) => {
  await signUpNewBusiness(page)
  const made = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Rosa' } })
  expect(made.ok(), await made.text()).toBe(true)

  await page.goto(HOME)
  const plus = newSaleEntry(page)
  await expect(plus).toBeVisible()
  expect(
    await plus.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      padding: getComputedStyle(element).padding,
    })),
  ).toEqual({ width: PLUS_BOX, height: PLUS_BOX, padding: '0px' })
  await expectCentredIcon(plus)

  await page.goto(EXPENSE_CATEGORIES)
  await expectEvenSides(page, page.getByRole('button', { name: 'Category', exact: true }), '+ Category')

  await page.goto(ONBOARDING_STOCK)
  await expect(page.getByRole('heading', { name: 'Add what you have today', exact: true })).toBeVisible()
  await expectEvenSides(page, page.getByRole('button', { name: 'Back', exact: true }), '‹ Back')

  await page.goto(WITHDRAWAL_NEW)
  await expectEvenSides(
    page,
    page.getByRole('dialog', { name: 'Take from stock' }).getByRole('button', { name: 'Add another product' }),
    '+ Add another product',
  )
})

test('a long name in a button ends in an ellipsis at 320 px', async ({ page }) => {
  await signUpNewBusiness(page)
  const made = await page.request.post('/customers', { headers: FRONT_HEADER, data: { name: LONG_NAME } })
  expect(made.ok(), await made.text()).toBe(true)
  const { id } = (await made.json()) as { id: number }

  await page.goto(pathTo(CUSTOMER, { id }))
  const newSaleTo = customerNewSaleLink(page, LONG_NAME)
  await expectCutName(newSaleTo, LONG_NAME)

  await newSaleEntry(page).click()
  await page.getByRole('button', { name: 'Change', exact: true }).click()
  const search = page.getByRole('dialog', { name: 'Choose a customer' })
  await search.getByLabel('Search customers', { exact: true }).fill(UNKNOWN_NAME)
  await expectCutName(search.getByRole('button', { name: new RegExp(`^Create .*${UNKNOWN_NAME}`) }), UNKNOWN_NAME)
})

test('a payment method row keeps its name clear of its buttons, and Archive on one line', async ({ page }) => {
  await signUpNewBusiness(page)
  const methods = (await (await page.request.get('/api/payment-methods')).json()) as { id: number; name: string }[]
  const cash = methods.find((method) => method.name === 'Cash')!
  const categories = (await (await page.request.get('/expense-categories')).json()) as { id: number }[]
  const me = (await (await page.request.get('/auth/me')).json()) as { today: string }
  // A method with an expense is archived, not deleted: the row then draws the icon and word button.
  const spent = await page.request.post('/expenses', {
    headers: FRONT_HEADER,
    data: { spent_on: me.today, category_id: categories[0]!.id, amount: 10, payment_method_id: cash.id },
  })
  expect(spent.ok(), await spent.text()).toBe(true)

  await page.goto(SETTINGS_PAYMENT_METHODS)
  // 246 px is the phone at 200 % zoom: the row's buttons wrap there and nothing scrolls sideways.
  for (const width of [246, 320, 390]) {
    await page.setViewportSize({ width, height: 700 })
    await expect(page.getByRole('button', { name: 'Archive Cash' })).toBeVisible()
    const overflow = await page.evaluate((wide) => document.documentElement.scrollWidth - wide, width)
    expect(overflow, `${width} px: sideways overflow`).toBeLessThanOrEqual(0)
    for (const { name } of methods) {
      await expectClearName(page.getByRole('listitem').filter({ hasText: name }), name)
    }
    await expectIconBesideWord(page.getByRole('button', { name: 'Archive Cash' }), 'Archive')
  }
})

test('the discard question keeps each label on one line, and the product page its button heights', async ({ page }) => {
  await signUpNewBusiness(page)
  const made = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Rosa' } })
  expect(made.ok(), await made.text()).toBe(true)
  const { id } = (await made.json()) as { id: number }

  await page.goto(pathTo(VARIETY, { id }))
  const takeOut = page.getByRole('link', { name: 'Take from stock' })
  await expect(takeOut).toBeVisible()
  expect((await takeOut.boundingBox())!.height, 'Take from stock: height').toBeCloseTo(VARIETY_LINK_HEIGHT, 0)

  await page.goto(VARIETY_NEW)
  await page.getByLabel(/^Name/).fill('Lirio')
  await page.getByRole('button', { name: 'Close', exact: true }).or(page.getByRole('link', { name: 'Close', exact: true })).click()
  for (const name of ['No, keep typing', 'Yes, discard it']) {
    const answer = page.getByRole('button', { name })
    await expect(answer).toBeVisible()
    const lines = await answer.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size
    })
    expect(lines, `${name}: lines`).toBe(1)
  }

  // Where both labels fit side by side on one line, the two answers are as wide as each other.
  await page.setViewportSize({ width: 390, height: 700 })
  const [keep, discard] = await Promise.all(
    ['No, keep typing', 'Yes, discard it'].map(async (name) => (await page.getByRole('button', { name }).boundingBox())!),
  )
  expect(keep!.y, 'the two answers share a row').toBeCloseTo(discard!.y, 0)
  expect(Math.abs(keep!.width - discard!.width), 'the two answers differ in width').toBeLessThanOrEqual(1)
})

test('a quantity keeps a gap before a Unit other than grams, and a large amount its padding unfocused', async ({ page }) => {
  await signUpNewBusiness(page)
  const made = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Cinta' } })
  expect(made.ok(), await made.text()).toBe(true)
  const { id } = (await made.json()) as { id: number }
  const changed = await page.request.patch(`/api/products/${id}`, { headers: FRONT_HEADER, data: { name: 'Cinta', unit: 'meter' } })
  expect(changed.ok(), await changed.text()).toBe(true)

  await page.goto(STOCK_ENTRY_NEW)
  await pickStockVariety(page, 'Cinta')
  const quantity = await stockEntryQuantity(page, 'Cinta')
  await expect(quantity).toBeEditable()
  await quantity.fill('123456,5')
  const gap = await quantity.evaluate((input) => {
    const range = document.createRange()
    range.selectNodeContents(input.nextElementSibling!)
    const digitsEnd = input.getBoundingClientRect().right - parseFloat(getComputedStyle(input).paddingRight)
    return range.getBoundingClientRect().left - digitsEnd
  })
  expect(gap, 'the space between the number and its Unit').toBeGreaterThanOrEqual(QUANTITY_GAP - TOLERANCE)
  expect(gap, 'the space between the number and its Unit').toBeLessThanOrEqual(CONTROL_GAP)

  await page.goto(pathTo(VARIETY, { id }))
  await page.getByRole('link', { name: 'New price' }).click()
  await page.getByLabel(/^List price/).fill('1000000')
  await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())
  const customer = await page.request.post('/customers', { headers: FRONT_HEADER, data: { name: 'Carla Cobrar' } })
  expect(customer.ok(), await customer.text()).toBe(true)
  const { id: customerId } = (await customer.json()) as { id: number }
  await seedSale(page, { customerId, lines: [{ product: 'Cinta', quantity: '5' }], payment: OWING })

  await page.goto(pathTo(CUSTOMER_PAYMENT, { id: customerId }))
  const amount = page.getByRole('dialog', { name: 'Record payment' }).getByLabel('Amount', { exact: true })
  await expect(amount).toHaveValue(/5/)
  await amount.evaluate((input) => (input as HTMLInputElement).blur())
  await expect(amount).not.toBeFocused()
  const sides = await amount.evaluate((input) => {
    const style = getComputedStyle(input)
    return [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)]
  })
  expect(sides, 'the large amount’s side padding').toEqual([SIDE_PADDING, SIDE_PADDING])
})

test('the plain back arrow wraps a long name whole and keeps a 44 px target at 320 px', async ({ page }) => {
  await signUpNewBusiness(page)
  const unbroken = 'Extraordinariamente'.repeat(4).slice(0, 60)
  const words = 'Rosas rojas de tallo largo importadas para ramos de novia'
  const short = 'Al'
  const ids = new Map<string, number>()
  for (const name of [unbroken, words, short]) {
    const made = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name } })
    expect(made.ok(), await made.text()).toBe(true)
    ids.set(name, ((await made.json()) as { id: number }).id)
  }

  for (const [name, id] of ids) {
    await page.goto(pathTo(VARIETY_PRICES, { id }))
    const back = page.getByRole('button', { name: `‹ ${name}`, exact: true })
    await expect(back).toBeVisible()
    const title = page.getByText('Prices', { exact: true })
    await expect(title).toBeVisible()
    const titleTop = await title.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getBoundingClientRect().top
    })
    const drawn = await back.evaluate((element) => {
      const nodes: Text[] = []
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (node.textContent!.trim() !== '') nodes.push(node as Text)
      }
      const [sign, word] = [nodes[0]!, nodes[1]!]
      const rectsOf = (node: Text, from: number, to: number): DOMRect[] => {
        const range = document.createRange()
        range.setStart(node, from)
        range.setEnd(node, to)
        return [...range.getClientRects()]
      }
      const linesOf = (rects: DOMRect[]): number => new Set(rects.map((rect) => Math.round(rect.top))).size
      const signRects = rectsOf(sign, 0, sign.length)
      const wordRects = rectsOf(word, 0, word.length)
      const style = getComputedStyle(element)
      const box = element.getBoundingClientRect()
      return {
        signTop: signRects[0]!.top,
        firstLetterTop: rectsOf(word, 0, 1)[0]!.top,
        lines: linesOf(wordRects),
        brokenWords: [...word.data.matchAll(/\S+/g)]
          .filter((match) => linesOf(rectsOf(word, match.index, match.index + match[0].length)) > 1)
          .map((match) => match[0]),
        textBottom: Math.max(...wordRects.map((rect) => rect.bottom)),
        textWidth: Math.max(...wordRects.map((rect) => rect.right)) - signRects[0]!.left,
        width: box.width,
        height: box.height,
        layoutHeight: box.height + parseFloat(style.marginTop) + parseFloat(style.marginBottom),
      }
    })

    expect(Math.abs(drawn.signTop - drawn.firstLetterTop), `${name}: the ‹ on another line`).toBeLessThanOrEqual(1)
    expect(drawn.textBottom, `${name}: over the title`).toBeLessThanOrEqual(titleTop + TOLERANCE)
    expect(drawn.width, `${name}: target width`).toBeGreaterThanOrEqual(TARGET - TOLERANCE)
    expect(drawn.height, `${name}: target height`).toBeGreaterThanOrEqual(TARGET - TOLERANCE)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `${name}: sideways overflow`).toBeLessThanOrEqual(0)
    if (name === unbroken) expect(drawn.lines, 'the unbroken name: lines').toBeGreaterThan(1)
    if (name === words) {
      expect(drawn.lines, 'several words: lines').toBeGreaterThan(1)
      expect(drawn.brokenWords, 'several words: broken inside a word').toEqual([])
    }
    if (name === short) {
      expect(drawn.height, 'one line: height').toBeCloseTo(TARGET, 0)
      expect(drawn.layoutHeight, 'one line: layout height').toBeCloseTo(ARROW_LINE, 0)
      expect(drawn.textWidth, 'the short arrow’s text must be narrower than the target').toBeLessThan(TARGET)
    }
  }
})
