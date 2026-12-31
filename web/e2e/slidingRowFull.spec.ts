/**
 * The full slide of a debtor's row in Customers on the phone (`sliding-row.md`, "El deslizamiento
 * entero"), with real touch through the DevTools protocol: what a release past the row's point
 * opens, what opens nothing, the way back from the form, and where "Collect" stands before the
 * release. Every case that opens Record payment reads 0 Payments from the API. The captures taken
 * here are the ones committed in `docs/evidence/GH-2499/`.
 *
 * The row's signal (`data-full-slide`) is only read. Only Chromium runs this: it has no system
 * Back gesture and stretches no scroller, so the Back case proves what the row does with a drag on
 * its left strip, and no case proves what a real iPhone does.
 */

import type { Locator, Page, TestInfo } from '@playwright/test'
import { PNG } from 'pngjs'
import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { CUSTOMER_PAYMENT, CUSTOMERS } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { OWING, businessToday, seedSale } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import {
  type HeldTouch,
  bringRowIntoView,
  collectLink,
  expectRowClosed,
  holdRowTouch,
  settledBox,
  slideAndCollect,
  slideRowOpen,
  withTouch,
} from './helpers/slideRow.js'
import { uniqueTag } from './helpers/unique.js'
import { expectPath } from './helpers/url.js'

const DEBTOR = 'Beto Deudor'
/** Enough debtors for the page to scroll. */
const LONG_LIST = Array.from({ length: 12 }, (_, index) => `Deudora ${String(index + 1).padStart(2, '0')}`)
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390]
const HEIGHT = 844
/** Shares of the row's width, measured from closed: the signal turns on at 0.6 and off below 0.55. */
const POINT = 0.6
const PAST_POINT = 0.65
const JUST_PAST_POINT = 0.62
const UNDER_POINT = 0.5
const SIGNAL = 'data-full-slide'

interface Debtor {
  name: string
  id: number
}

interface Rows {
  row: Locator
  rowLink: Locator
  collect: Locator
}

const rowsOf = (page: Page, name: string): Rows => {
  const collect = collectLink(page, name)
  return {
    collect,
    row: page.locator('[data-list-row]', { has: collect }),
    rowLink: page.getByRole('region', { name: 'Owed to you' }).getByRole('link', { name: new RegExp(`^${name}`) }),
  }
}

/** A new business where each name owes one sale of $ 2.000, on Customers > "Owed to you". */
async function openDebtors(page: Page, names: readonly string[]): Promise<Debtor[]> {
  await signUpNewBusiness(page, {
    businessName: `Flores del Deslizar ${uniqueTag()}`,
    email: `duena-deslizar-${uniqueTag()}@example.com`,
  })
  const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Rosa' } })
  expect(registered.ok(), await registered.text()).toBe(true)
  const product: { id: number } = await registered.json()
  const priced = await page.request.post(`/api/products/${String(product.id)}/prices`, {
    headers: FRONT_HEADER,
    data: { effective_from: await businessToday(page), list_price: 1000 },
  })
  expect(priced.ok(), await priced.text()).toBe(true)

  const debtors: Debtor[] = []
  for (const name of names) {
    const made = await page.request.post('/customers', { headers: FRONT_HEADER, data: { name } })
    expect(made.ok(), await made.text()).toBe(true)
    const { id }: { id: number } = await made.json()
    await seedSale(page, { customerId: id, lines: [{ product: 'Rosa', quantity: '2' }], payment: OWING })
    debtors.push({ name, id })
  }
  await page.goto(CUSTOMERS)
  return debtors
}

/** The one debtor of `openDebtors`, on a phone of that width, with the row on screen. */
async function openDebtor(page: Page, width = 390): Promise<Debtor & Rows> {
  await page.setViewportSize({ width, height: HEIGHT })
  const [debtor] = await openDebtors(page, [DEBTOR])
  if (debtor === undefined) throw new Error('no debtor seeded')
  const rows = rowsOf(page, DEBTOR)
  await expect(rows.rowLink).toBeVisible()
  return { ...debtor, ...rows }
}

/** The Customer's account, read from the API: the sale still owed whole, and 0 Payments. */
async function expectNoPayment(page: Page, id: number): Promise<void> {
  const response = await page.request.get(`/customers/${String(id)}/account`, { headers: FRONT_HEADER })
  expect(response.ok(), await response.text()).toBe(true)
  const account: { balance: number | string; rows: { kind: string }[] } = await response.json()
  expect(account.rows.map((entry) => entry.kind), 'the account holds the sale and no Payment').toEqual(['sale'])
  expect(Number(account.balance), 'the balance is unchanged').toBe(2000)
}

async function expectRecordPayment(page: Page, name: string): Promise<void> {
  await expectPath(page, CUSTOMER_PAYMENT)
  await expect(page.getByRole('dialog', { name: 'Record payment' }).getByText(`${name} · owes you $ 2.000`)).toBeVisible()
}

const historyLength = (page: Page): Promise<number> => page.evaluate(() => window.history.length)

/** Still on the list, with no step added to the history, no dialog and no Payment. */
async function expectNothingOpened(page: Page, id: number, steps: number): Promise<void> {
  await expectPath(page, CUSTOMERS)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await historyLength(page), 'no step was added to the history').toBe(steps)
  await expectNoPayment(page, id)
}

const scrollLeftOf = (row: Locator): Promise<number> => row.evaluate((element) => element.scrollLeft)

/** Lets the page draw that many frames. */
async function frames(page: Page, count: number): Promise<void> {
  await page.evaluate(
    (left) =>
      new Promise<void>((resolve) => {
        const frame = (remaining: number): void => {
          if (remaining === 0) return resolve()
          requestAnimationFrame(() => frame(remaining - 1))
        }
        frame(left)
      }),
    count,
  )
}

/** The row's scroll position once it is the same for a few frames. */
function restingScrollLeft(row: Locator): Promise<number> {
  return row.evaluate(
    (element) =>
      new Promise<number>((resolve) => {
        let last = Number.NaN
        let same = 0
        const frame = (): void => {
          same = element.scrollLeft === last ? same + 1 : 0
          last = element.scrollLeft
          if (same === 4) return resolve(last)
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }),
  )
}

/** Takes the held finger to wherever leaves the row scrolled that share of its width: the row does
 * not travel what the finger does, since Chromium keeps the first pixels to tell a tap apart. */
async function rowSlider(finger: HeldTouch, row: Locator): Promise<(share: number) => Promise<void>> {
  const width = await row.evaluate((element) => element.clientWidth)
  let distance: number | null = null
  let sent: number | null = null
  return async (share) => {
    const target = width * share
    distance ??= target - (await scrollLeftOf(row))
    let at = Number.NaN
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const before = await scrollLeftOf(row)
      const moves = distance !== sent
      sent = distance
      await finger.slideTo(distance)
      // A position read before the scroll applies would correct twice and overshoot the target.
      if (moves) await expect.poll(() => scrollLeftOf(row), { message: 'the row followed the finger' }).not.toBe(before)
      at = await restingScrollLeft(row)
      if (Math.abs(at - target) <= 2) return
      distance += target - at
    }
    expect(Math.abs(at - target), `the row is at ${String(at)}, not ${String(target)}`).toBeLessThanOrEqual(2)
  }
}

const expectSignal = (row: Locator, on: boolean): Promise<void> =>
  on ? expect(row).toHaveAttribute(SIGNAL) : expect(row).not.toHaveAttribute(SIGNAL)

const finishAnimations = (action: Locator): Promise<void> =>
  action.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
  })

/** Where "Collect", its icon and its word stand, beside what the row's content shows. */
async function readLook(action: Locator, rowLink: Locator) {
  const figures = [rowLink.getByText('$ 2.000', { exact: true }), rowLink.getByText(/^owes you since /)]
  const figureRights: number[] = []
  for (const figure of figures) {
    figureRights.push(
      await figure.evaluate((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        return range.getBoundingClientRect().right
      }),
    )
  }
  const contentRight = await rowLink.evaluate((link) => link.parentElement?.getBoundingClientRect().right ?? Number.NaN)
  const button = await action.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const word = walker.nextNode()
    const icon = element.querySelector('svg')
    if (word === null || icon === null) throw new Error('the action has no icon or no word')
    const range = document.createRange()
    range.selectNodeContents(word)
    const boxOf = (rect: DOMRect) => ({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom })
    /** Whether what is painted on top at the box's middle is the action's own. */
    const onTop = (rect: DOMRect) =>
      element.contains(document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2))
    const iconRect = icon.getBoundingClientRect()
    const wordRect = range.getBoundingClientRect()
    return {
      text: word.textContent,
      box: boxOf(element.getBoundingClientRect()),
      icon: boxOf(iconRect),
      word: boxOf(wordRect),
      uncovered: onTop(iconRect) && onTop(wordRect),
      fill: getComputedStyle(element).backgroundColor,
      screen: window.innerWidth,
    }
  })
  return { ...button, contentRight, figuresRight: Math.max(...figureRights) }
}

/** The icon and word are right beside the content, whole and clear of the figures. */
async function expectBesideContent(action: Locator, rowLink: Locator): Promise<void> {
  const look = await readLook(action, rowLink)
  expect(look.text).toBe('Collect')
  expect(Math.abs(look.box.left - look.contentRight), 'Collect starts where the content ends').toBeLessThanOrEqual(1)
  for (const [what, part] of Object.entries({ icon: look.icon, word: look.word })) {
    expect(part.left, `the ${what} starts inside Collect`).toBeGreaterThanOrEqual(look.box.left - 0.5)
    expect(part.right, `the ${what} ends inside Collect`).toBeLessThanOrEqual(look.box.right + 0.5)
    expect(part.top, `the ${what} is whole at the top`).toBeGreaterThanOrEqual(look.box.top - 0.5)
    expect(part.bottom, `the ${what} is whole at the bottom`).toBeLessThanOrEqual(look.box.bottom + 0.5)
    expect(part.right, `the ${what} is on the screen`).toBeLessThanOrEqual(look.screen + 0.5)
    expect(part.left, `the ${what} is clear of the figures`).toBeGreaterThan(look.figuresRight)
  }
  expect(look.uncovered, 'nothing is painted over the icon or the word').toBe(true)
}

/** The icon and word are at the screen's edge: no further from it than the open action's width. */
async function expectAtEdge(action: Locator, rowLink: Locator, openWidth: number): Promise<void> {
  const look = await readLook(action, rowLink)
  expect(Math.abs(look.box.right - look.screen), 'Collect ends at the screen edge').toBeLessThanOrEqual(1)
  expect(look.screen - look.icon.left, 'the icon is at the edge').toBeLessThanOrEqual(openWidth + 1)
  expect(look.screen - look.word.left, 'the word is at the edge').toBeLessThanOrEqual(openWidth + 1)
}

/** Every pixel from Collect's right edge to the screen edge, at its mid-height, is its fill. */
async function expectFillPastTheButton(page: Page, action: Locator, rowLink: Locator): Promise<void> {
  const { box, fill, screen } = await readLook(action, rowLink)
  const shot = PNG.sync.read(await page.screenshot({ scale: 'css' }))
  const middle = Math.floor((box.top + box.bottom) / 2)
  const strip: string[] = []
  for (let x = Math.ceil(box.right); x < screen; x += 1) {
    const at = (middle * shot.width + x) * 4
    strip.push(`rgb(${String(shot.data[at])}, ${String(shot.data[at + 1])}, ${String(shot.data[at + 2])})`)
  }
  expect(strip.length, 'there is a strip past the button').toBeGreaterThan(0)
  expect([...new Set(strip)], 'the strip past the button is its fill').toEqual([fill])
}

async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const file = testInfo.outputPath(`${name}.png`)
  await page.screenshot({ path: file, animations: 'disabled' })
  await testInfo.attach(name, { path: file, contentType: 'image/png' })
}

/** Puts the link in `:active` while `during` runs: no Chromium build tried sets it for a held
 * DevTools touch, as in `customerRowPress.spec.ts`. */
async function forcedActive(page: Page, link: Locator, during: () => Promise<void>): Promise<void> {
  await withTouch(page, async (client) => {
    await client.send('DOM.enable')
    await client.send('CSS.enable')
    await link.evaluate((element) => element.setAttribute('data-forced-press', ''))
    const { root } = await client.send('DOM.getDocument')
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-forced-press]' })
    try {
      await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] })
      await during()
    } finally {
      await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
      await link.evaluate((element) => element.removeAttribute('data-forced-press'))
    }
  })
}

/** A full slide from wherever the row is: past the point with the signal on, and released. */
async function slideFully(page: Page, row: Locator): Promise<void> {
  await holdRowTouch(page, row, async (finger) => {
    const slideTo = await rowSlider(finger, row)
    await slideTo(PAST_POINT)
    await expectSignal(row, true)
    await finger.lift()
  })
}

for (const start of ['closed', 'open'] as const) {
  test(`a full slide of a ${start} row opens Record payment as a tap does, and records nothing`, async ({ page }) => {
    const { name, id, row, rowLink, collect } = await openDebtor(page)
    await bringRowIntoView(rowLink)
    if (start === 'open') await slideRowOpen(page, name)
    const href = await collect.getAttribute('href')
    const steps = await historyLength(page)

    await slideFully(page, row)

    await expectRecordPayment(page, name)
    expect(page.url(), 'the same link as a tap').toBe(new URL(href ?? '', page.url()).href)
    expect(await historyLength(page), 'one step in the history').toBe(steps + 1)
    await expectNoPayment(page, id)
    await page.goBack()
    await expectPath(page, CUSTOMERS)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expectRowClosed(page, name)
  })
}

test('a slide taken past the point and back opens nothing', async ({ page }) => {
  const { id, row, rowLink, collect } = await openDebtor(page)
  await bringRowIntoView(rowLink)
  const steps = await historyLength(page)
  const open = (await settledBox(collect)).width

  await holdRowTouch(page, row, async (finger) => {
    const slideTo = await rowSlider(finger, row)
    await slideTo(PAST_POINT)
    await expectSignal(row, true)
    await slideTo(UNDER_POINT)
    await expectSignal(row, false)
    await finger.lift()
  })

  await expect.poll(() => scrollLeftOf(row), { message: 'the row rests open' }).toBeCloseTo(open, 0)
  await expectNothingOpened(page, id, steps)
})

test('a fast short flick opens nothing, also once the row stops', async ({ page }) => {
  const { id, row, rowLink } = await openDebtor(page)
  await bringRowIntoView(rowLink)
  const steps = await historyLength(page)
  const width = await row.evaluate((element) => element.clientWidth)
  await row.evaluate((element) => {
    element.addEventListener(
      'touchend',
      () => {
        ;(window as Window & { releasedAt?: number }).releasedAt = element.scrollLeft
      },
      { once: true },
    )
  })

  await holdRowTouch(page, row, async (finger) => {
    await finger.slideTo(120)
    await finger.lift()
  })

  await expect
    .poll(() => page.evaluate(() => (window as Window & { releasedAt?: number }).releasedAt), {
      message: 'the flick moved the row before its release',
    })
    .toBeGreaterThan(0)
  const releasedAt = await page.evaluate(() => (window as Window & { releasedAt?: number }).releasedAt)
  expect(releasedAt, 'the flick is short').toBeLessThan(width * POINT)
  await expectNothingOpened(page, id, steps)
  await restingScrollLeft(row)
  await expectSignal(row, false)
  await expectNothingOpened(page, id, steps)
})

test('a touch cancelled past the point opens nothing', async ({ page }) => {
  const { id, row, rowLink } = await openDebtor(page)
  await bringRowIntoView(rowLink)
  const steps = await historyLength(page)

  await holdRowTouch(page, row, async (finger) => {
    const slideTo = await rowSlider(finger, row)
    await slideTo(PAST_POINT)
    await expectSignal(row, true)
    await finger.cancel()
  })

  await expectSignal(row, false)
  await restingScrollLeft(row)
  await expectNothingOpened(page, id, steps)
})

test('a vertical scroll that starts on a row opens nothing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: HEIGHT })
  const debtors = await openDebtors(page, LONG_LIST)
  const debtor = debtors[3]
  if (debtor === undefined) throw new Error('no debtor seeded')
  const { row, rowLink } = rowsOf(page, debtor.name)
  await expect(rowLink).toBeVisible()
  const steps = await historyLength(page)
  const before = await page.evaluate(() => window.scrollY)

  await holdRowTouch(page, row, async (finger) => {
    await finger.slideTo(0, 200)
    await finger.lift()
  })

  await expect.poll(() => page.evaluate(() => window.scrollY), { message: 'the page scrolled' }).toBeGreaterThan(before)
  await expectSignal(row, false)
  await expectNothingOpened(page, debtor.id, steps)
})

test('the Back gesture from the left strip of an open row does not drag it, and opens nothing', async ({ page }) => {
  const { name, id, row, rowLink } = await openDebtor(page)
  await bringRowIntoView(rowLink)
  await slideRowOpen(page, name)
  const steps = await historyLength(page)
  const open = await restingScrollLeft(row)
  const startAt = 8
  await row.evaluate((element, attribute) => {
    const heard = { onStrip: false, from: 0, to: 0, signalled: 0 }
    ;(window as Window & { backDrag?: typeof heard }).backDrag = heard
    const rowElement = element as HTMLElement
    // The strip is the row's first child.
    rowElement.addEventListener('touchstart', (event) => {
      heard.onStrip = event.target === element.firstElementChild
      heard.from = event.touches[0]?.clientX ?? 0
    })
    rowElement.addEventListener('touchmove', (event) => {
      heard.to = event.touches[0]?.clientX ?? 0
    })
    new MutationObserver((changes) => {
      heard.signalled += changes.length
    }).observe(element, { attributeFilter: [attribute] })
  }, SIGNAL)
  const readDrag = () =>
    page.evaluate(() => (window as Window & { backDrag?: { onStrip: boolean; from: number; to: number; signalled: number } }).backDrag)

  await holdRowTouch(
    page,
    row,
    async (finger) => {
      await finger.slideTo(-200)
      expect(await restingScrollLeft(row), 'the row does not move with the finger down').toBe(open)
      const drag = await readDrag()
      expect(drag?.onStrip, 'the finger landed on the left strip').toBe(true)
      expect((drag?.to ?? 0) - (drag?.from ?? 0), 'the finger went right').toBeGreaterThan(150)
      await finger.lift()
    },
    startAt,
  )

  // Chromium takes no touch away here, so the lift is a touch outside the action: it closes the row.
  expect(await restingScrollLeft(row), 'the lift closes the open row').toBe(0)
  expect((await readDrag())?.signalled, 'the signal never turned on').toBe(0)
  await expectNothingOpened(page, id, steps)
})

test('closing Record payment after a full slide leaves the list as after a tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: HEIGHT })
  const debtors = await openDebtors(page, LONG_LIST)
  const debtor = debtors[6]
  if (debtor === undefined) throw new Error('no debtor seeded')
  const { row, rowLink } = rowsOf(page, debtor.name)
  await expect(rowLink).toBeVisible()

  const ways = {
    'a tap': () => slideAndCollect(page, debtor.name),
    'a full slide': () => slideFully(page, row),
  }
  for (const [way, open] of Object.entries(ways)) {
    await test.step(way, async () => {
      await rowLink.blur()
      await bringRowIntoView(rowLink)
      const place = await page.evaluate(() => window.scrollY)
      expect(place, 'the list is scrolled before the slide').toBeGreaterThan(0)

      await open()
      await expectRecordPayment(page, debtor.name)
      await expectNoPayment(page, debtor.id)
      await page.getByRole('button', { name: 'Close' }).click()

      await expectPath(page, CUSTOMERS)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect
        .poll(() => page.evaluate((from) => Math.abs(window.scrollY - from), place), { message: `${way}: the same place` })
        .toBeLessThanOrEqual(2)
      await expectRowClosed(page, debtor.name)
      await expect(rowLink, `${way}: the focus is on the row's link`).toBeFocused()
    })
  }
})

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(`Collect goes beside the content past the point and back to the edge under it (${scheme}, ${String(width)} px)`, async ({
      page,
    }, testInfo) => {
      await page.emulateMedia({ colorScheme: scheme })
      const { name, row, rowLink, collect } = await openDebtor(page, width)
      const html = page.locator('html')
      if (scheme === 'dark') await expect(html).toHaveAttribute('data-tema', 'oscuro')
      else await expect(html).not.toHaveAttribute('data-tema')
      await bringRowIntoView(rowLink)
      const suffix = `${String(width)}-${scheme}`
      const openWidth = (await settledBox(collect)).width

      await holdRowTouch(page, row, async (finger) => {
        const slideTo = await rowSlider(finger, row)
        await slideTo(UNDER_POINT)
        await expectSignal(row, false)
        await finishAnimations(collect)
        await expectAtEdge(collect, rowLink, openWidth)
        await capture(page, testInfo, `half-way-${suffix}`)

        await slideTo(JUST_PAST_POINT)
        await expectSignal(row, true)
        await finishAnimations(collect)
        await expectBesideContent(collect, rowLink)
        await expectFillPastTheButton(page, collect, rowLink)
        await capture(page, testInfo, `past-point-${suffix}`)

        await slideTo(UNDER_POINT)
        await expectSignal(row, false)
        await finishAnimations(collect)
        await expectAtEdge(collect, rowLink, openWidth)

        // As far as the finger goes: from where it went down to the screen's left edge.
        const before = await scrollLeftOf(row)
        await finger.slideTo(width - 24)
        expect(await restingScrollLeft(row), 'the row went further').toBeGreaterThan(before)
        await expectSignal(row, true)
        await finishAnimations(collect)
        await expectBesideContent(collect, rowLink)
        await capture(page, testInfo, `end-${suffix}`)
        await finger.cancel()
      })

      if (width !== 390) return
      await page.goto(CUSTOMERS)
      await bringRowIntoView(rowLink)
      await slideRowOpen(page, name)
      await forcedActive(page, collect, async () => {
        expect(await collect.evaluate((element) => element.matches(':active')), 'Collect is pressed').toBe(true)
        expect(await restingScrollLeft(row), 'the row rests open').toBeCloseTo((await settledBox(collect)).width, 0)
        await capture(page, testInfo, `pressed-${suffix}`)
      })
    })
  }
}

test('with the finger resting on the point, Collect does not alternate', async ({ page }) => {
  const { row, rowLink, collect } = await openDebtor(page)
  await bringRowIntoView(rowLink)

  await holdRowTouch(page, row, async (finger) => {
    const slideTo = await rowSlider(finger, row)
    await slideTo(POINT + 0.01)
    await expectSignal(row, true)
    await finishAnimations(collect)
    await row.evaluate((element, attribute) => {
      const changed = window as Window & { signalChanges?: number }
      changed.signalChanges = 0
      new MutationObserver((changes) => {
        changed.signalChanges = (changed.signalChanges ?? 0) + changes.length
      }).observe(element, { attributeFilter: [attribute] })
    }, SIGNAL)

    await frames(page, 30)
    for (const share of [0.575, 0.56, 0.59, POINT + 0.01, 0.56]) {
      await slideTo(share)
      await expectSignal(row, true)
      await expectBesideContent(collect, rowLink)
    }
    expect(await page.evaluate(() => (window as Window & { signalChanges?: number }).signalChanges)).toBe(0)
    await finger.cancel()
  })
})

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`Collect changes place with an animation only without reduced motion (${motion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion })
    const { row, rowLink, collect } = await openDebtor(page)
    await bringRowIntoView(rowLink)
    await row.evaluate((element) => {
      const run = window as Window & { transitionsRun?: number }
      run.transitionsRun = 0
      element.addEventListener('transitionrun', () => {
        run.transitionsRun = (run.transitionsRun ?? 0) + 1
      })
    })
    const transitions = () => page.evaluate(() => (window as Window & { transitionsRun?: number }).transitionsRun ?? 0)

    await holdRowTouch(page, row, async (finger) => {
      const slideTo = await rowSlider(finger, row)
      await slideTo(PAST_POINT)
      await expectSignal(row, true)
      if (motion === 'reduce') {
        expect(await page.evaluate(() => document.getAnimations().length), 'nothing animates').toBe(0)
        await expectBesideContent(collect, rowLink)
      }
      await frames(page, 2)
      await finishAnimations(collect)
      await slideTo(UNDER_POINT)
      await expectSignal(row, false)
      await frames(page, 2)
      await finger.cancel()
    })

    if (motion === 'reduce') {
      expect(await transitions(), 'no transition ran').toBe(0)
      expect(await row.evaluate((element) => getComputedStyle(element).scrollBehavior), 'the row does not glide').toBe('auto')
    } else {
      expect(await transitions(), 'the change of place is a transition').toBeGreaterThan(0)
    }
  })
}
