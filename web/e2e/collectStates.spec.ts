/**
 * Collect's three states in a real browser (`docs/product/collect-total.md`): the button keeps its size and
 * place while it goes from ready to waiting and back and on to fix, the unavailable look stays readable
 * in both themes, and on the narrowest phone several warnings stacked under Total are whole and leave the
 * form's last row reachable, nothing of a focused field shows around the pinned title or Collect, and
 * focus is drawn by the app. jsdom sees no layout and no colour; what is sent is the component tests'.
 */

import type { Locator, Page } from '@playwright/test'
import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { SALE_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { effectiveRatio, ink } from './helpers/ink.js'
import {
  collectDialog,
  collectSubmit,
  expectNewSaleOpen,
  fillSaleLine,
  howTheyPayField,
  isComputerLayout,
  openCollect,
  setSaleDate,
  setShipping,
} from './helpers/sale.js'
import { businessToday } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
]

const daysBefore = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/** A Product with one price from a month ago, so a date within the month costs the same as today. */
async function addProduct(page: Page, today: string): Promise<void> {
  const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name: 'Rosa' } })
  expect(registered.ok(), await registered.text()).toBe(true)
  const product: { id: number } = await registered.json()
  const priced = await page.request.post(`/api/products/${product.id}/prices`, {
    headers: FRONT_HEADER,
    data: { effective_from: daysBefore(today, 30), list_price: 1000 },
  })
  expect(priced.ok(), await priced.text()).toBe(true)
}

async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('no box')
  return box
}

/**
 * The button's size and place inside the Sheet's actions, and its place on the screen. The actions are the
 * button's parent on a phone. A computer has no such element (`SheetActions`): there the parent is the whole
 * form, so the actions start where the content before the button ends. The date row's summary and a refusal
 * grow that content and move the button down the form, which is not a change of its place in the actions.
 * The scroll a focused field gets (`shell/keepFocusVisible.ts`) is made to happen first, and then undone.
 */
async function measure(page: Page, computer: boolean) {
  const button = collectSubmit(page)
  await page.evaluate(() => window.visualViewport?.dispatchEvent(new Event('resize')))
  await button.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) node.scrollTop = 0
  })
  const own = await boxOf(button)
  const parent = await boxOf(button.locator('..'))
  const above = computer ? await boxOf(button.locator('xpath=preceding-sibling::*[1]')) : null
  const top = above === null ? parent.y : above.y + above.height
  return {
    inActions: { x: own.x - parent.x, y: own.y - top, width: own.width, height: own.height },
    onScreen: { x: own.x, y: own.y },
  }
}

/** The fill the button rests on: the first one painted by an ancestor. */
async function backdropOf(button: Locator): Promise<string> {
  return button.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      const { backgroundColor } = getComputedStyle(node)
      if (backgroundColor !== 'rgba(0, 0, 0, 0)') return backgroundColor
    }
    throw new Error('nothing is painted under the button')
  })
}

async function expectReady(button: Locator): Promise<void> {
  await expect(button).toHaveAccessibleName('Collect $ 2.000')
  await expect(button).not.toHaveAttribute('aria-disabled')
  await expect(button).toHaveAttribute('aria-busy', 'false')
}

for (const viewport of VIEWPORTS) {
  test.describe(`Collect's states at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    test('the button keeps its size and place through ready, waiting, ready and fix', async ({ page }) => {
      await signUpNewBusiness(page)
      const today = await businessToday(page)
      const past = daysBefore(today, 2)
      await addProduct(page, today)
      await page.goto(SALE_NEW)
      await expectNewSaleOpen(page)
      await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
      const computer = await isComputerLayout(page)
      const button = collectSubmit(page)

      await openCollect(page)
      await collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ }).click()
      await expectReady(button)
      const ready = await measure(page, computer)

      let release: () => void = () => undefined
      const released = new Promise<void>((resolve) => (release = resolve))
      await page.route(
        (url) => url.pathname === '/api/products' && url.searchParams.get('on') === past,
        async (route) => {
          await released
          await route.continue()
        },
      )
      await setSaleDate(page, past)
      await expect(button).toHaveAccessibleName('Getting total…')
      await expect(button).toHaveAttribute('aria-disabled', 'true')
      await expect(button).toHaveAttribute('aria-busy', 'true')
      const waiting = await measure(page, computer)
      for (const theme of ['claro', 'oscuro']) {
        await page.evaluate((value) => document.documentElement.setAttribute('data-tema', value), theme)
        const ratio = effectiveRatio(await ink(page, button), await backdropOf(button))
        expect(ratio, `waiting, ${theme}`).toBeGreaterThanOrEqual(4.5)
      }

      release()
      await expectReady(button)
      const again = await measure(page, computer)

      await setShipping(page, '-5')
      await expect(button).toHaveAccessibleName('Collect')
      await expect(button).toHaveAttribute('aria-disabled', 'true')
      await expect(button).toHaveAttribute('aria-busy', 'false')
      const fix = await measure(page, computer)

      expect(waiting.inActions, 'waiting against ready').toEqual(ready.inActions)
      expect(again.inActions, 'ready again against ready').toEqual(ready.inActions)
      expect(fix.inActions, 'fix against ready').toEqual(ready.inActions)
      if (!computer) {
        expect(waiting.onScreen, 'waiting on the screen').toEqual(ready.onScreen)
        expect(again.onScreen, 'ready again on the screen').toEqual(ready.onScreen)
      }
    })
  })
}

/** Sixty characters, the longest name a Product takes, with no space to wrap at. */
const LONG_NAME = 'Crisantemo'.repeat(6)

async function register(page: Page, name: string, pricedFrom: string): Promise<number> {
  const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name } })
  expect(registered.ok(), await registered.text()).toBe(true)
  const product: { id: number } = await registered.json()
  const priced = await page.request.post(`/api/products/${product.id}/prices`, {
    headers: FRONT_HEADER,
    data: { effective_from: pricedFrom, list_price: 1000 },
  })
  expect(priced.ok(), await priced.text()).toBe(true)
  return product.id
}

/** The warnings with text cut: a line of it past its own box or past the screen. */
async function cutWarnings(warnings: Locator): Promise<string[]> {
  return warnings.evaluateAll((boxes) =>
    boxes.flatMap((box) => {
      const own = box.getBoundingClientRect()
      const right = Math.min(own.right, window.innerWidth)
      const range = document.createRange()
      range.selectNodeContents(box)
      const past = Array.from(range.getClientRects()).some((line) => line.left < own.left - 0.5 || line.right > right + 0.5)
      return past || box.scrollWidth > box.clientWidth ? [box.textContent ?? ''] : []
    }),
  )
}

/** Whether `row`, scrolled to as far as it goes, is whole above `button` with nothing painted over its ends. */
async function isReachableAbove(row: Locator, button: Locator): Promise<boolean> {
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  const limit = (await boxOf(button)).y
  return row.evaluate((element, top) => {
    const { left, right, top: from, bottom, width } = element.getBoundingClientRect()
    const shows = (y: number): boolean => element.contains(document.elementFromPoint(left + Math.min(width, right - left) / 2, y))
    return from >= 0 && bottom <= top && shows(from + 1) && shows(bottom - 1)
  }, limit)
}

/**
 * Whether what is scrolled behind a pinned row (the title, the actions) paints anything in the row's band, from
 * one edge of the screen to the other: the band as it is against the band with the row's siblings hidden.
 */
async function showsAround(page: Page, pinned: Locator): Promise<boolean> {
  const { y, height } = await boxOf(pinned)
  const clip = { x: 0, y, width: 320, height }
  const painted = await page.screenshot({ clip })
  const setRest = (visibility: string) =>
    pinned.evaluate((element, value) => {
      for (const sibling of element.parentElement?.children ?? []) if (sibling !== element) (sibling as HTMLElement).style.visibility = value
    }, visibility)
  await setRest('hidden')
  const alone = await page.screenshot({ clip })
  await setRest('')
  return !painted.equals(alone)
}

/** Focuses `field` and has the scroll that gives it (`shell/keepFocusVisible.ts`) happen now, so it moves nothing later. */
async function focusAndSettle(page: Page, field: Locator): Promise<void> {
  await field.focus()
  await page.evaluate(() => window.visualViewport?.dispatchEvent(new Event('resize')))
}

/** Focuses `field` and scrolls the Sheet until the field's middle is the middle of the pinned row. */
async function focusBehind(page: Page, field: Locator, pinned: Locator): Promise<void> {
  await focusAndSettle(page, field)
  const behind = await boxOf(pinned)
  await field.evaluate((element, middle) => {
    const { top, height } = element.getBoundingClientRect()
    let scroller = element.parentElement
    while (scroller !== null && getComputedStyle(scroller).overflowY !== 'auto') scroller = scroller.parentElement
    scroller?.scrollBy(0, top + height / 2 - middle)
  }, behind.y + behind.height / 2)
  const { y, height } = await boxOf(field)
  expect(Math.abs(y + height / 2 - (behind.y + behind.height / 2)), 'the field is behind the pinned row').toBeLessThan(2)
  await expect(field).toBeFocused()
}

/** Whether `field`, focused and clear of the pinned actions, draws an outline along each third of its four sides, ending above them. */
async function isOutlinedAbove(page: Page, field: Locator, actions: Locator): Promise<boolean> {
  await field.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await focusAndSettle(page, field)
  const { x, y, width, height } = await boxOf(field)
  // The corners are round, so each side is measured between them.
  const corner = 14
  const tall = (height - 2 * corner) / 3
  const wide = (width - 2 * corner) / 3
  const strips = [0, 1, 2].flatMap((third) => {
    const down = { y: y + corner + third * tall, width: 2, height: tall }
    const across = { x: x + corner + third * wide, width: wide, height: 2 }
    return [{ x: x - 2, ...down }, { x: x + width, ...down }, { y: y - 2, ...across }, { y: y + height, ...across }]
  })
  const painted = async (): Promise<Buffer[]> => {
    const shots: Buffer[] = []
    for (const clip of strips) shots.push(await page.screenshot({ clip }))
    return shots
  }
  const focused = await painted()
  await field.blur()
  const blurred = await painted()
  return y + height + 2 <= (await boxOf(actions)).y && focused.every((strip, i) => !strip.equals(blurred[i]!))
}

/** Whether the focused control's outline, the date row's for its input, is the app's accent line, not the one the browser draws. */
async function isAppDrawnFocus(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('div'))
    probe.style.color = 'var(--acento)'
    const accent = getComputedStyle(probe).color
    probe.remove()
    const active = document.activeElement ?? document.body
    const { outlineStyle, outlineColor } = getComputedStyle(active.closest('.date-row') ?? active)
    return outlineStyle === 'solid' && outlineColor === accent
  })
}

/** The controls reached by Tab from `first` to `last` whose focus the browser draws. */
async function browserDrawnFocus(page: Page, first: Locator, last: Locator): Promise<string[]> {
  const drawn: string[] = []
  // A key first, so the scripted focus of `first` is shown as a keyboard's.
  await page.keyboard.press('Shift')
  await first.focus()
  for (let step = 0; step < 16; step++) {
    if (!(await isAppDrawnFocus(page))) drawn.push(await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120) ?? ''))
    if (await last.evaluate((element) => element === document.activeElement)) return drawn
    await page.keyboard.press('Tab')
  }
  throw new Error('the last control was not reached')
}

/** Whether the date row looks the same with its day, its month and its year focused: nothing marks the part itself. */
async function dateLooksTheSameOnEachPart(page: Page, row: Locator, field: Locator): Promise<boolean> {
  await field.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await field.blur()
  await focusAndSettle(page, field)
  const { x, y, width, height } = await boxOf(row)
  const inside = { x: x + 4, y: y + 4, width: width - 8, height: height - 8 }
  const shots: Buffer[] = []
  for (let part = 0; part < 3; part++) {
    shots.push(await page.screenshot({ clip: inside }))
    await page.keyboard.press('Tab')
  }
  await expect(field, 'still inside the date after the three parts').toBeFocused()
  return shots.every((shot) => shot.equals(shots[0]!))
}

test.describe('several warnings on the narrowest phone', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('each is whole, a name with no spaces included, and the last row scrolls above Collect', async ({ page }) => {
    await signUpNewBusiness(page)
    const today = await businessToday(page)
    const past = daysBefore(today, 2)
    await register(page, LONG_NAME, today)
    const rosa = await register(page, 'Rosa', today)
    const dalia = await register(page, 'Dalia', daysBefore(today, 30))
    await page.goto(SALE_NEW)
    await expectNewSaleOpen(page)
    await fillSaleLine(page, 1, { variety: LONG_NAME, grams: '2' })
    await fillSaleLine(page, 2, { variety: 'Rosa', grams: '1.5' })
    await fillSaleLine(page, 3, { variety: 'Dalia', grams: '2' })
    await openCollect(page)

    // Changed elsewhere while Collect is up, and read with the new date's Products: Rosa no longer takes
    // decimals and Dalia is archived.
    const whole = await page.request.patch(`/api/products/${rosa}`, { headers: FRONT_HEADER, data: { name: 'Rosa', unit: 'unit' } })
    expect(whole.ok(), await whole.text()).toBe(true)
    const archived = await page.request.post(`/api/products/${dalia}/archive`, { headers: FRONT_HEADER })
    expect(archived.ok(), await archived.text()).toBe(true)
    await setSaleDate(page, past)
    await collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ }).click()

    const list = collectDialog(page).getByRole('status').filter({ hasText: 'has no price on' })
    const warnings = list.locator(':scope > *')
    const onDate = `has no price on ${past.slice(8, 10)}/${past.slice(5, 7)}`
    await expect(warnings).toHaveText([
      `${LONG_NAME} ${onDate}`,
      'Rosa: Units take whole numbers only.',
      `Rosa ${onDate}`,
      `Dalia ${onDate}`,
    ])
    const button = collectSubmit(page)
    await expect(button).toHaveAccessibleName('Collect')

    for (const theme of ['claro', 'oscuro']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-tema', value), theme)
      expect(await cutWarnings(warnings), theme).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth), theme).toBeLessThanOrEqual(320)
      for (const row of await warnings.all()) expect(await isReachableAbove(row, button), theme).toBe(true)
      const lastRow = collectDialog(page).getByText("Type what they hand over to see the change. It isn't saved.")
      expect(await isReachableAbove(lastRow, button), `last row, ${theme}`).toBe(true)
      expect(await isReachableAbove(howTheyPayField(page), button), `How they pay, ${theme}`).toBe(true)
    }

    // A field's focus outline is drawn outside it: behind the pinned actions or title none of it shows, and clear of them all of it does.
    await collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ }).click()
    const dateField = collectDialog(page).getByLabel('Date', { exact: true })
    const dateRow = collectDialog(page).locator('.date-row')
    const actions = button.locator('..')
    const header = collectDialog(page).getByRole('button', { name: 'Close', exact: true }).locator('..')
    for (const theme of ['claro', 'oscuro']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-tema', value), theme)
      const close = collectDialog(page).getByRole('button', { name: 'Close', exact: true })
      const toggle = collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ })
      expect(await browserDrawnFocus(page, close, close), `Close, ${theme}`).toEqual([])
      expect(await browserDrawnFocus(page, toggle, button), `from the date row to Collect, ${theme}`).toEqual([])
      await focusBehind(page, dateField, actions)
      expect(await showsAround(page, actions), `Date behind Collect, ${theme}`).toBe(false)
      await focusBehind(page, dateField, header)
      expect(await showsAround(page, header), `Date behind the title, ${theme}`).toBe(false)
      expect(await isOutlinedAbove(page, dateField, actions), `Date above Collect, ${theme}`).toBe(true)
      expect(await dateLooksTheSameOnEachPart(page, dateRow, dateField), `the parts of the Date, ${theme}`).toBe(true)
      // The rows of the list "How they pay" opens, and its Close.
      await howTheyPayField(page).focus()
      await page.keyboard.press('Enter')
      const rows = page.locator('.selector-lista__fila')
      await expect(page.locator('.selector-lista__fila:focus')).toHaveCount(1)
      expect(await isAppDrawnFocus(page), `a row of How they pay, ${theme}`).toBe(true)
      await page.keyboard.press('Shift+Tab')
      await expect(page.locator('.selector-lista .boton-icono')).toBeFocused()
      expect(await isAppDrawnFocus(page), `the list's Close, ${theme}`).toBe(true)
      await page.keyboard.press('Enter')
      await expect(rows).toHaveCount(0)
    }
    // With the parts painted, the browser marks the one being typed, and the measure sees it.
    // Through the object model: the page's policy refuses an added style element.
    const unhidden = await page.evaluate(() => {
      const sheet = document.styleSheets[0]!
      return sheet.insertRule('.date-row__input::-webkit-datetime-edit { opacity: 1 !important; }', sheet.cssRules.length)
    })
    expect(await dateLooksTheSameOnEachPart(page, dateRow, dateField)).toBe(false)
    await page.evaluate((index) => document.styleSheets[0]!.deleteRule(index), unhidden)
    // Without the paper past their sides, the outline does show beside each row.
    for (const pinned of [actions, header]) {
      await pinned.evaluate((element) => (element.style.boxShadow = 'none'))
      await focusBehind(page, dateField, pinned)
      expect(await showsAround(page, pinned)).toBe(true)
      await pinned.evaluate((element) => (element.style.boxShadow = ''))
    }
    // Both focus measures can fail: the browser's own ring is told apart, and a covered side is not seen whole.
    await dateRow.evaluate((element) => ((element as HTMLElement).style.outline = '-webkit-focus-ring-color auto 1px'))
    await dateField.focus()
    expect(await isAppDrawnFocus(page)).toBe(false)
    await dateRow.evaluate((element) => ((element as HTMLElement).style.outline = ''))
    await dateRow.evaluate((element) => ((element as HTMLElement).style.clipPath = 'inset(2px -8px -8px -8px)'))
    expect(await isOutlinedAbove(page, dateField, actions)).toBe(false)
    await dateRow.evaluate((element) => ((element as HTMLElement).style.clipPath = ''))
    await collectDialog(page).getByRole('button', { name: /^Date, shipping and note/ }).click()

    // The other measures can fail too: a name kept on one line is cut, and a row covered or pushed under Collect is not reachable.
    await warnings.first().evaluate((element) => ((element as HTMLElement).style.whiteSpace = 'nowrap'))
    expect(await cutWarnings(warnings)).toHaveLength(1)
    await page.evaluate(() => {
      const cover = document.createElement('div')
      cover.id = 'cover'
      cover.style.cssText = 'position: fixed; inset: 0; z-index: 999'
      document.body.append(cover)
    })
    expect(await isReachableAbove(warnings.last(), button)).toBe(false)
    await page.evaluate(() => document.getElementById('cover')?.remove())
    await warnings.last().evaluate((element) => {
      const row = element as HTMLElement
      row.style.position = 'fixed'
      row.style.bottom = '0'
    })
    expect(await isReachableAbove(warnings.last(), button)).toBe(false)
  })
})
