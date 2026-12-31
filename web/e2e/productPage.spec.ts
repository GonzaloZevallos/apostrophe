/**
 * The Product page in a real phone browser (GH-850): at the three phone sizes and in both themes,
 * the state block and the actions show whole without scrolling, active and archived. Reached the
 * way the seller does: tapping the Product's name in Products, and "Blue Dream" through Archived.
 * The block sits at or below the phone header's bottom (the back arrow lives there) and the
 * actions end at or above the bottom navigation's top.
 *
 * The Product description (GH-2312), stubbed at its 500-character limit: on a 320px phone and on a
 * computer, in both themes, it is the last row of "In the catalog", whole, as wide as the list and
 * with its line breaks, and the page never scrolls sideways.
 *
 * The Product's photo (GH-2581), its route stubbed to hold, answer a JPEG or answer 404: the area
 * is 240 px tall and as wide as the card's content in every state, the photo is shown whole, and
 * nothing below it moves.
 */

import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'
import { expect, gateTest as test, withToastRecorder } from './fixtures.js'
import { mobileBaseUrl, MOBILE_STATE_FILE } from './env.js'
import { newCell, PINNED_INSTANT, THEMES, type Theme } from './mobile/cells.js'
import { guardWrites, stubReads } from './mobile/network.js'
import { settle } from './mobile/walk.js'
import { expectNoSidewaysOverflow, TEXT_SCALE } from './helpers/textScale.js'
import { ARCHIVED_VARIETIES, VARIETIES } from '../src/routes.ts'
import { LONG_DESCRIPTION } from '../src/mobile-standard/statesRecords.ts'

const SIZES = ['320x568', '375x812', '430x932'] as const

interface Margins {
  scrollY: number
  blockTop: number
  headerBottom: number
  actionsBottom: number
  navTop: number
}

/** The geometry the fit is judged on, read once the page settled. `actions` names the last action. */
async function measure(page: Page, back: string, lastAction: string): Promise<Margins> {
  const title = page.getByRole('heading', { level: 1 })
  const block = page.getByRole('main').getByRole('list').first()
  const arrow = page.getByRole('button', { name: back })
  const action = page.getByRole('main').getByRole('link', { name: lastAction }).or(page.getByRole('main').getByRole('button', { name: lastAction }))
  const nav = page.getByRole('navigation', { name: 'Navigation' })
  await expect(title).toBeVisible()
  await expect(block).toBeVisible()
  await expect(block).not.toHaveAttribute('aria-busy', 'true')
  const [blockBox, arrowBox, actionBox, navBox] = await Promise.all([
    block.boundingBox(),
    arrow.boundingBox(),
    action.first().boundingBox(),
    nav.boundingBox(),
  ])
  if (blockBox === null || arrowBox === null || actionBox === null || navBox === null) throw new Error('a measured element has no box')
  return {
    scrollY: await page.evaluate(() => window.scrollY),
    blockTop: blockBox.y,
    headerBottom: arrowBox.y + arrowBox.height,
    actionsBottom: actionBox.y + actionBox.height,
    navTop: navBox.y,
  }
}

function expectFits(margins: Margins, where: string): void {
  expect(margins.scrollY, `${where}: not scrolled`).toBe(0)
  expect(margins.blockTop, `${where}: block below the header`).toBeGreaterThanOrEqual(margins.headerBottom)
  expect(margins.actionsBottom, `${where}: actions above the bottom navigation`).toBeLessThanOrEqual(margins.navTop)
}

for (const theme of THEMES) {
  for (const size of SIZES) {
    test(`an active Product shows its block and actions without scrolling at ${size}, ${theme}`, async ({ browser }, info) => {
      const context = await newCell(browser, size, theme as Theme, MOBILE_STATE_FILE)
      await guardWrites(context)
      const page = await context.newPage()
      await page.goto(VARIETIES)
      await settle(page)
      await page.getByRole('main').getByRole('link', { name: /Golden Cookies/ }).first().click()
      await settle(page)
      const margins = await measure(page, '‹ Products', 'Take from stock')
      info.annotations.push({ type: 'margins', description: JSON.stringify(margins) })
      expectFits(margins, `active ${size} ${theme}`)
      await context.close()
    })

    test(`an archived Product shows its block and Restore without scrolling at ${size}, ${theme}`, async ({ browser }, info) => {
      const context = await newCell(browser, size, theme as Theme, MOBILE_STATE_FILE)
      await guardWrites(context)
      const page = await context.newPage()
      await page.goto(ARCHIVED_VARIETIES)
      await settle(page)
      await page.getByRole('main').getByRole('link', { name: /Blue Dream/ }).first().click()
      await settle(page)
      const margins = await measure(page, '‹ Archived', 'Restore')
      info.annotations.push({ type: 'margins', description: JSON.stringify(margins) })
      expectFits(margins, `archived ${size} ${theme}`)
      await context.close()
    })
  }
}

/** A computer-wide context: `newCell` is a phone only. */
async function newComputer(browser: Browser, theme: Theme): Promise<BrowserContext> {
  const context = await withToastRecorder(browser.newContext({
    baseURL: mobileBaseUrl(),
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
    storageState: MOBILE_STATE_FILE,
    colorScheme: 'light',
  }))
  await context.clock.setFixedTime(PINNED_INSTANT)
  if (theme === 'oscuro') {
    await context.addInitScript(() => {
      localStorage.setItem('tema', 'oscuro')
    })
  }
  return context
}

const ATTRIBUTES = { shown: true, emoji: '🍪', indica_share: 70, aroma: 'Vanilla', description: LONG_DESCRIPTION }

const DESCRIBED = [
  {
    kind: 'live',
    list: VARIETIES,
    name: 'Golden Cookies',
    path: /^\/catalog$/,
    answer: (id: number) => ({ text: null, header: '', footer: '', products: [{ ...ATTRIBUTES, product_id: id, name: 'Golden Cookies', state: 'in' }] }),
  },
  {
    kind: 'archived',
    list: ARCHIVED_VARIETIES,
    name: 'Blue Dream',
    path: /^\/catalog\/archived$/,
    answer: (id: number) => [{ ...ATTRIBUTES, product_id: id, name: 'Blue Dream' }],
  },
]

for (const theme of THEMES) {
  for (const width of [320, 1280] as const) {
    for (const product of DESCRIBED) {
      test(`the ${product.kind} Product page shows the whole description at ${width}px, ${theme}`, async ({ browser }) => {
        const context = width === 320 ? await newCell(browser, '320x568', theme as Theme, MOBILE_STATE_FILE) : await newComputer(browser, theme as Theme)
        await guardWrites(context)
        const page = await context.newPage()
        await page.goto(product.list)
        await settle(page)
        await page.getByRole('main').getByRole('link', { name: new RegExp(product.name) }).first().click()
        await settle(page)
        const id = Number(new URL(page.url()).pathname.split('/').pop())
        await stubReads(context, [{ path: product.path, status: 200, body: product.answer(id) }])
        await page.reload()
        await settle(page)
        const text = page.getByRole('definition').filter({ hasText: 'Sweet and earthy' })
        await expect(text).toBeVisible()
        const drawn = await text.evaluate((definition) => {
          const row = definition.parentElement
          const list = row?.parentElement
          if (!row || !list) throw new Error('the description is not in a row of a list')
          return {
            text: definition.textContent,
            whiteSpace: getComputedStyle(definition).whiteSpace,
            isLast: list.lastElementChild === row,
            rowWidth: row.getBoundingClientRect().width,
            listWidth: list.getBoundingClientRect().width,
            pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          }
        })
        expect(drawn.pageOverflow, 'no sideways scroll').toBeLessThanOrEqual(0)
        expect(drawn.text).toBe(LONG_DESCRIPTION)
        expect(drawn.whiteSpace).toBe('pre-wrap')
        expect(drawn.isLast, 'the last row').toBe(true)
        expect(drawn.rowWidth, 'as wide as the list').toBeCloseTo(drawn.listWidth, 0)
        await context.close()
      })
    }
  }
}

const PHOTO_VERSION = 'e2e-photo'
const PHOTO_PATH = new RegExp(`/api/products/\\d+/photo/${PHOTO_VERSION}$`)
const PHOTO_AREA_HEIGHT = 240
const SHAPES = { wide: { width: 1600, height: 400 }, tall: { width: 400, height: 1600 } } as const
type Shape = keyof typeof SHAPES

/** A JPEG drawn on a canvas of the test page: no binary is committed. */
async function drawJpeg(page: Page, shape: Shape): Promise<Buffer> {
  const url = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const pen = canvas.getContext('2d')
    if (pen === null) throw new Error('no 2d context')
    pen.fillStyle = '#c0352b'
    pen.fillRect(0, 0, width, height)
    pen.fillStyle = '#4c7fd0'
    pen.fillRect(width / 4, height / 4, width / 2, height / 2)
    return canvas.toDataURL('image/jpeg')
  }, SHAPES[shape])
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
}

const PHOTOGRAPHED = [
  { kind: 'active', list: VARIETIES, name: 'Golden Cookies' },
  { kind: 'archived', list: ARCHIVED_VARIETIES, name: 'Blue Dream' },
] as const

/**
 * Opens the seeded Product's page by tapping through from its list, its real answer given a photo
 * and the photo's request held until `answer` says what it gets. Never a `goto` or a `reload` of
 * the page itself: its load event would wait for the held image.
 */
async function openHeldPhoto(context: BrowserContext, product: (typeof PHOTOGRAPHED)[number]) {
  await guardWrites(context)
  let answer: (body: Buffer | null) => void = () => {}
  const answered = new Promise<Buffer | null>((resolve) => {
    answer = resolve
  })
  const page = await context.newPage()
  await page.goto(product.list)
  await settle(page)
  await context.route(/\/api\/products\/\d+$/, async (route) => {
    const response = await route.fetch()
    const body = (await response.json()) as Record<string, unknown>
    await route.fulfill({ response, json: { ...body, photo_version: PHOTO_VERSION } })
  })
  await context.route(PHOTO_PATH, async (route) => {
    const body = await answered
    await route.fulfill(body === null ? { status: 404 } : { status: 200, contentType: 'image/jpeg', body })
  })
  await page.getByRole('main').getByRole('link', { name: new RegExp(product.name) }).first().click()
  const section = page.getByRole('main').getByRole('region', { name: 'Photo' })
  await expect(section.getByRole('img', { name: `Photo of ${product.name}` })).toBeAttached()
  await expect(page.getByRole('main').getByRole('heading', { level: 2, name: 'Stock and entries' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return { page, section, answer }
}

/** The box of the area (the parent of `inside`), the card's content width, and where Prices starts. */
async function measurePhoto(page: Page, section: Locator, inside: Locator) {
  const main = page.getByRole('main')
  const prices = main.getByRole('heading', { level: 2, name: 'Prices', exact: true })
  await expect(prices).toBeVisible()
  await expect(main.getByRole('heading', { level: 2, name: 'Stock and entries' })).toBeVisible()
  const area = await inside.evaluate((node) => {
    const box = node.parentElement?.getBoundingClientRect()
    if (box === undefined) throw new Error('no area around the node')
    return { x: box.x, y: box.y + window.scrollY, width: box.width, height: box.height }
  })
  const cardWidth = await section.evaluate((card) => {
    const style = getComputedStyle(card)
    return card.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  })
  const pricesTop = await prices.evaluate((heading) => heading.getBoundingClientRect().top + window.scrollY)
  return { area, cardWidth, pricesTop }
}

function expectArea(measured: Awaited<ReturnType<typeof measurePhoto>>, where: string): void {
  expect(measured.area.height, `${where}: area height`).toBeCloseTo(PHOTO_AREA_HEIGHT, 0)
  expect(measured.area.width, `${where}: as wide as the card's content`).toBeCloseTo(measured.cardWidth, 0)
  expect(measured.pricesTop, `${where}: Prices below the area`).toBeGreaterThanOrEqual(measured.area.y + measured.area.height)
}

/**
 * The parts of the failed notice that reach outside the area, its parent, on any side. The text is
 * measured by its own box: the paragraph fills the area, so its box says nothing of where the text sits.
 */
async function outsideArea(sentence: Locator): Promise<string[]> {
  return sentence.evaluate((notice) => {
    const area = notice.parentElement?.getBoundingClientRect()
    const icon = notice.querySelector('svg')
    const text = [...notice.childNodes].find((node) => node.nodeType === Node.TEXT_NODE)
    if (area === undefined || icon === null || text === undefined) throw new Error('not the failed notice')
    const range = document.createRange()
    range.selectNodeContents(text)
    return Object.entries({ icon: icon.getBoundingClientRect(), text: range.getBoundingClientRect() })
      .filter(([, box]) => box.left < area.left - 0.5 || box.right > area.right + 0.5 || box.top < area.top - 0.5 || box.bottom > area.bottom + 0.5)
      .map(([part]) => part)
  })
}

/** One Product in one context: held, then loaded with `shape`, or failed when `shape` is null. */
async function checkPhoto(context: BrowserContext, product: (typeof PHOTOGRAPHED)[number], shape: Shape | null, width: number, where: string) {
  const { page, section, answer } = await openHeldPhoto(context, product)
  const image = section.getByRole('img', { name: `Photo of ${product.name}` })

  const held = await measurePhoto(page, section, image)
  expectArea(held, `${where} held`)
  expect(await image.evaluate((node) => getComputedStyle(node).color), `${where}: alt text not painted`).toBe('rgba(0, 0, 0, 0)')

  answer(shape === null ? null : await drawJpeg(page, shape))

  const sentence = section.getByText('The photo did not load.')
  if (shape === null) {
    await expect(sentence).toBeVisible()
    await expect(section.locator('img')).toHaveCount(0)
  } else {
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth), `${where}: the photo loaded`).toBeGreaterThan(0)
  }
  const done = await measurePhoto(page, section, shape === null ? sentence : image)
  expectArea(done, `${where} done`)
  expect(done.pricesTop, `${where}: nothing below moved`).toBeCloseTo(held.pricesTop, 0)

  if (shape === null) {
    expect(await outsideArea(sentence), `${where}: inside the area`).toEqual([])
    // The canary: a notice moved below the area, its paragraph untouched in size, is reported.
    await sentence.evaluate((notice, down) => {
      notice.style.transform = `translateY(${down}px)`
    }, PHOTO_AREA_HEIGHT)
    expect(await outsideArea(sentence), `${where}: a displaced notice`).toEqual(['icon', 'text'])
    await sentence.evaluate((notice) => {
      notice.style.transform = ''
    })
  } else {
    expect(await image.evaluate((node) => getComputedStyle(node).objectFit)).toBe('contain')
    const box = await image.boundingBox()
    if (box === null) throw new Error('no box')
    expect(box.width, `${where}: image as wide as the area`).toBeCloseTo(done.area.width, 0)
    expect(box.height, `${where}: image as tall as the area`).toBeCloseTo(done.area.height, 0)
  }
  if (width === 320) {
    await expectNoSidewaysOverflow(page, where, TEXT_SCALE)
    if (shape === null) expect(await outsideArea(sentence), `${where}: inside the area, larger text`).toEqual([])
  }
  await context.close()
}

const [ACTIVE, ARCHIVED] = PHOTOGRAPHED
const LOADED_CASES = [
  { product: ACTIVE, size: '320x568', shape: 'wide' },
  { product: ACTIVE, size: '246x437', shape: 'tall' },
  { product: ARCHIVED, size: '320x568', shape: 'tall' },
] as const

for (const { product, size, shape } of LOADED_CASES) {
  test(`the ${product.kind} Product page shows a ${shape} photo whole at ${size}`, async ({ browser }) => {
    const context = await newCell(browser, size, 'claro' as Theme, MOBILE_STATE_FILE)
    await checkPhoto(context, product, shape, Number(size.split('x')[0]), `${product.kind} ${shape} ${size}`)
  })
}

for (const theme of THEMES) {
  for (const product of PHOTOGRAPHED) {
    for (const size of product.kind === 'active' ? (['320x568', '246x437'] as const) : (['320x568'] as const)) {
      test(`the ${product.kind} Product page says the photo did not load at ${size}, ${theme}`, async ({ browser }) => {
        const context = await newCell(browser, size, theme as Theme, MOBILE_STATE_FILE)
        await checkPhoto(context, product, null, Number(size.split('x')[0]), `${product.kind} failed ${size} ${theme}`)
      })
    }
  }
}

test('a computer shows the photo in the same area', async ({ browser }) => {
  const context = await newComputer(browser, 'claro' as Theme)
  await checkPhoto(context, ACTIVE, 'wide', 1280, 'computer')
})
