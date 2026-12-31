/**
 * What is above Collect keeps its height while the total loads, arrives, goes or fails
 * (`docs/product/collect-button.md`). jsdom sees no layout, so this is what proves that the space is
 * held. The pricing read of a date is held, released or failed with `page.route`, and every
 * measurement comes after an assertion that only its state satisfies.
 *
 * Each state is one step that reaches the state and then measures it with `measure`.
 *
 * A failed save's message has its place above Collect, so the button, and on a phone what is above it,
 * also stay put while a sale saves, fails, is retried and has its message cleared; each `POST /sales`
 * is held with `page.route`.
 *
 * A phone with the keyboard open draws that place at the top of the sheet instead. The keyboard is
 * made as Android makes it: a field takes the focus and then the window gets shorter.
 */

import type { Locator, Page, Route } from '@playwright/test'
import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { SALE_NEW } from '../src/routes.js'
import { choosePaymentMethod, expect, test } from './fixtures.js'
import { settleFocusScroll } from './helpers/focusScroll.js'
import {
  collectDialog,
  expectNewSaleOpen,
  fillSaleLine,
  isComputerLayout,
  openCollect,
  setSaleDate,
  setShipping,
} from './helpers/sale.js'
import { businessToday } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
]

const FAILED_PHONE = 'Something went wrong. Try again.'
const FAILED_COMPUTER = 'The products could not load. Reload this screen to try again.'

const daysBefore = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)
const dayAndMonth = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`
const isSales = (url: URL) => url.pathname === '/sales'
const isProductsOn = (date: string) => (url: URL) => url.pathname === '/api/products' && url.searchParams.get('on') === date

interface Box {
  x: number
  y: number
  width: number
  height: number
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('no box')
  return box
}

/** A Product at $ 1.000 from a month ago and at $ 2.000 from today, so a past date re-prices the sale. */
async function addRepricedProduct(page: Page, today: string): Promise<void> {
  const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Rosa' } })
  expect(registered.ok(), await registered.text()).toBe(true)
  const product: { id: number } = await registered.json()
  for (const [from, price] of [[daysBefore(today, 30), 1000], [today, 2000]] as const) {
    const priced = await page.request.post(`/api/products/${product.id}/prices`, {
      headers: FRONT_HEADER,
      data: { effective_from: from, list_price: price },
    })
    expect(priced.ok(), await priced.text()).toBe(true)
  }
}

/** The parts of Collect the measurements and their assertions read. */
function partsOf(page: Page) {
  const dialog = collectDialog(page)
  return {
    dialog,
    button: dialog.locator('button[type="submit"]'),
    total: dialog.getByText('Total', { exact: true }).locator('..'),
    received: dialog.getByLabel('Received', { exact: true }),
    // Empty, the Change row has no words to be found by, and a save's Offline notice is a status too.
    change: dialog.locator('.cobro__vuelto'),
  }
}

/** The loading mark in the Total row: hidden from readers, so it is found by that and by the row's words. */
async function expectLoadingMark(total: Locator): Promise<void> {
  await expect(total.locator('[aria-hidden="true"]')).toHaveCount(1)
  await expect(total).toHaveText(/^Total\s*$/)
}

/** The scroll of every box the button sits in, the dialog's own among them. */
async function scrollOf(button: Locator): Promise<number[]> {
  return button.evaluate((element) => {
    const offsets: number[] = []
    for (let node = element.parentElement; node !== null; node = node.parentElement) offsets.push(node.scrollTop)
    return offsets
  })
}

async function scrollToTop(button: Locator): Promise<void> {
  await button.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) node.scrollTop = 0
  })
}

async function measure(page: Page, computer: boolean) {
  const { button, total, received, change } = partsOf(page)
  await settleFocusScroll(page)
  const totalHeight = (await boxOf(total)).height
  if (computer) return { totalHeight, button: await boxOf(button), scroll: await scrollOf(button), phone: null }
  // The foot is sticky on a phone, so the button alone proves nothing: what is above it is read from the top.
  await scrollToTop(button)
  const changeBox = await boxOf(change)
  return {
    totalHeight,
    button: await boxOf(button),
    scroll: null,
    phone: {
      received: await boxOf(received),
      changeBottom: changeBox.y + changeBox.height,
      footTop: (await boxOf(button.locator('..'))).y,
    },
  }
}

const SAVE_FAILURES = {
  offline: { role: 'status', words: "You're offline", answer: (save: Route) => save.abort() },
  notSaved: {
    role: 'alert',
    words: 'The sale was not saved. Your lines are kept, so try again.',
    answer: (save: Route) => save.fulfill({ status: 500, json: {} }),
  },
  alreadySaved: {
    role: 'alert',
    words: 'This sale was already saved. Check it in Sales.',
    answer: (save: Route) => save.fulfill({ status: 409, json: { code: 'sale.key_already_used' } }),
  },
} as const

const total = (offsets: readonly number[]): number => offsets.reduce((sum, offset) => sum + offset, 0)

/**
 * A save that fails, is retried and is cleared: on a computer the button keeps `expected`'s box
 * throughout, and on a phone every position `measure` reads equals `expected`.
 */
async function saveAndFail(page: Page, computer: boolean, expected: Awaited<ReturnType<typeof measure>>): Promise<void> {
  const { button } = partsOf(page)
  // What sits right before the button: the place kept for the messages.
  const place = button.locator('xpath=preceding-sibling::*[1]')
  const messages = place.getByRole('status').or(place.getByRole('alert'))
  const rowGap = await button.locator('..').evaluate((form) => Number.parseFloat(getComputedStyle(form).rowGap))
  const held: Route[] = []
  await page.route(
    isSales,
    async (route) => {
      if (route.request().method() === 'POST') held.push(route)
      else await route.fallback()
    },
  )

  let expectStill: (state: string) => Promise<void>
  if (computer) {
    // The button may start below the fold. The seller scrolls to it before tapping, so the test does that
    // once, here, and allows for that one scroll only: from now on neither the box nor the scroll may
    // change, so a scroll the app makes when a message appears or goes fails like a moved button.
    await settleFocusScroll(page)
    await button.scrollIntoViewIfNeeded()
    const resting = await boxOf(button)
    const restingScroll = await scrollOf(button)
    const scrolled = total(restingScroll) - total(expected.scroll ?? [])
    expect({ ...resting, y: resting.y + scrolled }, 'the button, scrolled to').toEqual(expected.button)

    expectStill = async (state) => {
      await settleFocusScroll(page)
      expect(await boxOf(button), state).toEqual(resting)
      expect(await scrollOf(button), `the scroll, ${state}`).toEqual(restingScroll)
    }
  } else {
    expectStill = async (state) => expect(await measure(page, false), state).toEqual(expected)
  }

  /** Taps Collect, measures while it saves, and then answers the save as `failure` does. */
  const fail = async (failure: keyof typeof SAVE_FAILURES): Promise<void> => {
    const { role, words, answer } = SAVE_FAILURES[failure]
    await button.click()
    await expect.poll(() => held.length, 'a save is held').toBe(1)
    await expect(button).toHaveText('Saving…')
    await expect(messages).toHaveCount(0)
    await expectStill(`saving, before ${failure}`)
    for (const save of held.splice(0)) await answer(save)

    const message = place.getByRole(role)
    await expect(message).toContainText(words)
    await expect(message).toBeVisible()
    await expect(messages).toHaveCount(1)
    await expectStill(failure)
    const shown = await boxOf(message)
    expect((await boxOf(button)).y - (shown.y + shown.height), `the gap under ${failure}`).toBeCloseTo(rowGap, 0)
  }

  await fail('offline')
  await fail('notSaved')
  await fail('alreadySaved')
  await fail('offline')

  await choosePaymentMethod(page, 'Transfer')
  await expect(messages).toHaveCount(0)
  await expectStill('the message cleared by another method')
  await fail('notSaved')
  await choosePaymentMethod(page, 'Cash')
  await expect(messages).toHaveCount(0)
  await expectStill('the message cleared by the first method')
}

for (const viewport of VIEWPORTS) {
  test.describe(`Collect at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    test('the button and what is above it stay put while the total loads, arrives, goes and fails', async ({ page }) => {
      await signUpNewBusiness(page)
      const today = await businessToday(page)
      const dateA = daysBefore(today, 2)
      const dateB = daysBefore(today, 3)
      await addRepricedProduct(page, today)
      await page.goto(SALE_NEW)
      await expectNewSaleOpen(page)
      await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
      const computer = await isComputerLayout(page)
      const failure = page.getByText(computer ? FAILED_COMPUTER : FAILED_PHONE, { exact: true })
      const { dialog, button, total, received, change } = partsOf(page)
      const notice = dialog.getByText(`Prices updated for ${dayAndMonth(dateA)}`, { exact: true })

      await test.step('set-up: today, Received typed and the date row open', async () => {
        await openCollect(page)
        await expect(total).toContainText('$ 4.000')
        // The saving steps need a method.
        await choosePaymentMethod(page, 'Cash')
        await received.fill('5000')
        await expect(change).toContainText('Change')
        await dialog.getByRole('button', { name: /^Date, shipping and note/ }).click()
        await expect(dialog.getByLabel('Date', { exact: true })).toBeVisible()
      })

      const loading = await test.step('loading', async () => {
        let release: () => void = () => undefined
        const released = new Promise<void>((resolve) => (release = resolve))
        let asked: () => void = () => undefined
        const held = new Promise<void>((resolve) => (asked = resolve))
        await page.route(isProductsOn(dateA), async (route) => {
          asked()
          await released
          await route.continue()
        })
        await setSaleDate(page, dateA)
        await held
        await expectLoadingMark(total)
        await expect(change).toBeEmpty()
        await expect(failure).toHaveCount(0)
        return { measured: await measure(page, computer), release }
      })

      const arrived = await test.step('arrived', async () => {
        loading.release()
        await expect(total).toContainText('$ 2.000')
        await expect(change).toContainText('$ 3.000')
        await expect(notice).toBeVisible()
        const measured = await measure(page, computer)
        const row = await boxOf(change)
        const label = await boxOf(change.getByText('Change', { exact: true }))
        const figure = await boxOf(change.getByText('$ 3.000', { exact: true }))
        expect(Math.abs(label.x - row.x)).toBeLessThanOrEqual(1)
        expect(Math.abs(figure.x + figure.width - (row.x + row.width))).toBeLessThanOrEqual(1)
        return measured
      })

      await test.step('a save fails, is retried and is cleared', async () => {
        await saveAndFail(page, computer, loading.measured)
        await page.unroute(isSales)
      })

      const toFix = await test.step('something to fix: a refused Shipping charged', async () => {
        await setShipping(page, '-5')
        // Back to the field the other states are measured from, so the dialog's scroll is comparable.
        await dialog.getByLabel('Date', { exact: true }).focus()
        await expect(dialog.getByRole('alert')).toContainText('Shipping cannot be negative')
        await expect(total).toHaveText(/^Total\s*$/)
        await expect(total.locator('[aria-hidden="true"]')).toHaveCount(0)
        const measured = await measure(page, computer)
        await setShipping(page, '0')
        await expect(total).toContainText('$ 2.000')
        return measured
      })

      const failed = await test.step('failed', async () => {
        await page.route(isProductsOn(dateB), (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
        await setSaleDate(page, dateB)
        await expect(failure).toBeVisible()
        await expectLoadingMark(total)
        await expect(change).toBeEmpty()
        return measure(page, computer)
      })

      expect(arrived, 'arrived against loading').toEqual(loading.measured)
      expect(failed, 'failed against loading').toEqual(loading.measured)
      expect(toFix.totalHeight, 'the Total row with neither mark nor figure').toBe(loading.measured.totalHeight)
      // The refusal may move the fields, and on a computer the centred dialog with them; never the button's size.
      if (computer) {
        expect({ width: toFix.button.width, height: toFix.button.height }).toEqual({
          width: loading.measured.button.width,
          height: loading.measured.button.height,
        })
        expect(toFix.scroll).toEqual(loading.measured.scroll)
      } else {
        expect(toFix.button).toEqual(loading.measured.button)
      }
      await expect(button).toBeVisible()
    })
  })
}

type ScrollRecorder = Window & { scrolledIntoView: Element[] }

/** Every `scrollIntoView` still happens, and the element it was called on is recorded. */
async function recordScrollIntoView(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = Element.prototype.scrollIntoView
    const calls: Element[] = []
    Object.assign(window, { scrolledIntoView: calls })
    Element.prototype.scrollIntoView = function (this: Element, options?: boolean | ScrollIntoViewOptions) {
      calls.push(this)
      original.call(this, options)
    }
  })
}

/** Focuses `field` and waits for the scroll the app gives it (`shell/keepFocusVisible.ts`). */
async function focusAndAwaitScroll(field: Locator): Promise<void> {
  const calls = () =>
    field.evaluate((element) => (window as unknown as ScrollRecorder).scrolledIntoView.filter((one) => one === element).length)
  const before = await calls()
  await field.focus()
  await expect.poll(calls, 'the focused field is scrolled to').toBeGreaterThan(before)
}

const bottomOf = (box: Box): number => box.y + box.height

test.describe('Collect with the keyboard open', () => {
  const TALL = { width: 320, height: 568 }
  const SHORT = { width: 320, height: 300 }
  test.use({ viewport: TALL })

  test('the field and Collect stay in view, and a failure shows at the top of the sheet', async ({ page }, testInfo) => {
    await recordScrollIntoView(page)
    await signUpNewBusiness(page)
    await addRepricedProduct(page, await businessToday(page))
    await page.goto(SALE_NEW)
    await expectNewSaleOpen(page)
    await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
    await openCollect(page)

    const { dialog, button, received, change } = partsOf(page)
    const sheet = dialog.locator('..')
    const close = dialog.getByRole('button', { name: 'Close', exact: true })
    const titleRow = close.locator('..')
    const place = button.locator('xpath=preceding-sibling::*[1]')
    const message = place.getByRole('alert')
    await choosePaymentMethod(page, 'Cash')
    await dialog.getByRole('button', { name: /^Date, shipping and note/ }).click()
    const fields = [
      ['Shipping charged', dialog.getByLabel('Shipping charged', { exact: true })],
      ['Note', dialog.getByLabel('Note', { exact: true })],
      ['Received', received],
    ] as const

    const openKeyboard = async (): Promise<void> => {
      // The focus comes first: a window that is already short when a field takes it reports no keyboard.
      await focusAndAwaitScroll(received)
      await page.setViewportSize(SHORT)
      await expect(sheet).toHaveAttribute('data-teclado', 'abierto')
    }
    const closeKeyboard = async (): Promise<void> => {
      await page.setViewportSize(TALL)
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await expect(sheet).not.toHaveAttribute('data-teclado')
    }
    const openBox = async (locator: Locator): Promise<Box> => {
      await expect(sheet).toHaveAttribute('data-teclado', 'abierto')
      return boxOf(locator)
    }

    /** `--espacio-sm`: from a refusal's text to its backing's line, and clear under that line. */
    const clearance = (): Promise<number> =>
      sheet.evaluate((element) => Number.parseFloat(getComputedStyle(element).getPropertyValue('--espacio-sm')))

    /** The top scroll padding of the sheet's scrolling box, which the fields are inside. */
    const topPadding = async (): Promise<number> => {
      await expect(sheet).toHaveAttribute('data-teclado', 'abierto')
      return received.evaluate((element) => {
        let scroller = element.parentElement
        while (scroller !== null && getComputedStyle(scroller).overflowY !== 'auto') scroller = scroller.parentElement
        return scroller === null ? Number.NaN : Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop)
      })
    }

    /** Where a refusal's line ends: the backing and its line are the `::before` of the message's wrapper. */
    const lineBottom = async (): Promise<number> => {
      await expect(sheet).toHaveAttribute('data-teclado', 'abierto')
      return message.locator('..').evaluate((wrapper) => {
        const backing = getComputedStyle(wrapper, '::before')
        return wrapper.getBoundingClientRect().top + Number.parseFloat(backing.top) + Number.parseFloat(backing.height)
      })
    }

    /**
     * Moves through the fields; each must end wholly between the top area and Collect. The top area ends
     * where a refusal's line may lie, the lower of the title row and one clearance under the message's
     * place, and one more clearance stays free below it.
     */
    const expectFieldsInView = async (state: string): Promise<void> => {
      const clear = await clearance()
      for (const [name, field] of fields) {
        await focusAndAwaitScroll(field)
        const box = await openBox(field)
        const line = Math.max(bottomOf(await openBox(titleRow)), bottomOf(await openBox(place)) + clear)
        expect(box.y, `${name} clear under the title row and the message's area, ${state}`).toBeGreaterThanOrEqual(line + clear)
        expect(await topPadding(), `the scroll padding keeps that room for ${name}, ${state}`).toBeGreaterThanOrEqual(
          line + clear,
        )
        expect(bottomOf(box), `${name} above Collect, ${state}`).toBeLessThanOrEqual((await openBox(button)).y)
      }
    }

    /** The message sits one gap above Collect, in the place kept for it. */
    const expectAboveButton = async (): Promise<void> => {
      await expect(sheet).not.toHaveAttribute('data-teclado')
      await expect(message).toContainText(SAVE_FAILURES.notSaved.words)
      const gap = await button.locator('..').evaluate((foot) => Number.parseFloat(getComputedStyle(foot).rowGap))
      expect((await boxOf(button)).y - bottomOf(await boxOf(message))).toBeCloseTo(gap, 0)
      expect((await boxOf(button)).y - bottomOf(await boxOf(place))).toBeCloseTo(gap, 0)
    }

    const resting = await test.step('the keyboard opens', async () => {
      await openKeyboard()
      await expectFieldsInView('with no message')
      const padding = await button.locator('..').evaluate((foot) => Number.parseFloat(getComputedStyle(foot).paddingBottom))
      const box = await openBox(button)
      expect(SHORT.height - bottomOf(box), 'Collect at its own padding above the keyboard').toBeCloseTo(padding, 0)
      await expect(change).toBeEmpty()
      await received.fill('5000')
      await expect(change).toContainText('Change')
      expect(await openBox(button), 'Collect when Change appears').toEqual(box)
      return box
    })

    await test.step('a failed save with the keyboard closed shows above Collect', async () => {
      await closeKeyboard()
      await page.route(isSales, (route) =>
        route.request().method() === 'POST' ? SAVE_FAILURES.notSaved.answer(route) : route.fallback(),
      )
      await button.click()
      await expectAboveButton()
    })

    await test.step('with the keyboard open the message is at the top and covers no field', async () => {
      await openKeyboard()
      await expectFieldsInView('with a message')
      expect(await openBox(button), 'Collect has not moved').toEqual(resting)
      await expect(message).toBeVisible()
      await expect(place.getByRole('status').or(place.getByRole('alert'))).toHaveCount(1)

      const field = await openBox(received)
      const shown = await openBox(message)
      const title = await openBox(titleRow)
      const collectBox = await openBox(button)
      await testInfo.attach('collect-keyboard-320x300', {
        body: JSON.stringify({ titleBottom: bottomOf(title), messageBottom: bottomOf(shown), field, buttonTop: collectBox.y }),
        contentType: 'application/json',
      })
      expect(shown.y, 'the message is painted over the title row').toBeLessThan(bottomOf(title))
      expect(shown.y, 'the message is at the top of the sheet').toBeLessThan(title.y + title.height / 2)
      expect(field.y, 'the message does not cover the focused field').toBeGreaterThanOrEqual(bottomOf(shown))

      const line = await lineBottom()
      const clear = await clearance()
      expect(line - bottomOf(shown), 'the line is clear of the text').toBeGreaterThanOrEqual(clear)
      expect(field.y - line, 'the focused field is clear of the line').toBeGreaterThanOrEqual(clear)

      // A tap goes through the message, so pointer events are turned on for the hit test alone.
      await expect(sheet).toHaveAttribute('data-teclado', 'abierto')
      const hit = await message.evaluate((element) => {
        const box = element.getBoundingClientRect()
        element.style.pointerEvents = 'auto'
        const found = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        element.style.pointerEvents = ''
        return element.contains(found)
      })
      expect(hit, 'the message is painted over the title row, not under it').toBe(true)

      // A refusal that reaches past the title row, as larger system text makes it: the line follows the text.
      await message.evaluate((element) => {
        element.style.paddingBottom = '48px'
      })
      const tallBottom = bottomOf(await openBox(message))
      expect((await lineBottom()) - tallBottom, 'the line is clear of a tall refusal').toBeCloseTo(clear, 0)
      await message.evaluate((element) => {
        element.style.paddingBottom = ''
      })
    })

    await test.step('the keyboard closes and the place returns above Collect', async () => {
      await closeKeyboard()
      await expectAboveButton()
    })

    for (const failure of ['offline', 'alreadySaved'] as const) {
      await test.step(`with the keyboard open ${failure} is at the top too`, async () => {
        const { role, words, answer } = SAVE_FAILURES[failure]
        await page.unroute(isSales)
        await page.route(isSales, (route) => (route.request().method() === 'POST' ? answer(route) : route.fallback()))
        await button.click()
        const current = place.getByRole(role)
        await expect(current).toContainText(words)

        await openKeyboard()
        // A field focused while the window was tall was not scrolled for the short one: each is focused again.
        await expectFieldsInView(`with ${failure}`)
        const shown = await openBox(current)
        expect(shown.y, 'the message is painted over the title row').toBeLessThan(bottomOf(await openBox(titleRow)))
        expect(await openBox(button), 'Collect has not moved').toEqual(resting)
        await closeKeyboard()
      })
    }

    await test.step('Close works under the message', async () => {
      await openKeyboard()
      const closeBox = await openBox(close)
      const shown = await openBox(message)
      expect(bottomOf(shown), 'the message lies over Close').toBeGreaterThan(closeBox.y)
      await close.click()
      await expect(dialog).toBeHidden()
    })
  })
})
