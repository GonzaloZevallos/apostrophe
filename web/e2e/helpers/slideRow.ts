/**
 * A phone's slide on a customer's debtor row, and the tap on the "Collect" it reveals
 * (`sliding-row.md`), with real touch through the DevTools protocol. A spec never clicks or taps
 * a phone "Collect" through its locator: Playwright scrolls an off-screen link into view first,
 * so a click passes with the slide broken.
 *
 * The slide never scrolls the page or the row. A page scroll closes an open row, so a caller whose
 * row may be out of view calls `bringRowIntoView` before the slide, never after it.
 */

import type { CDPSession, Locator, Page } from '@playwright/test'
import { expect } from '../fixtures.js'

/** A person lifts the finger before the next touch: a tap right on a swipe's heels makes no click. */
const AFTER_SWIPE_MS = 700
/** How long the tap's click may take to reach "Collect". */
const TAP_CLICK_MS = 5_000
/** The row's left band left to the phone's Back gesture: its `--margen-pantalla`. A swipe starts past it. */
const BACK_STRIP_PX = 24
const SWIPE_STEPS = 6
/** A slide that opens a row: past its action, and short of the point where a full slide runs it. */
const SWIPE_PX = 120

interface Point {
  x: number
  y: number
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** The element's box once it is the same in two consecutive frames. Scrolls nothing. */
export function settledBox(target: Locator): Promise<Box> {
  return target.evaluate(
    (element) =>
      new Promise<Box>((resolve) => {
        let last = ''
        const frame = (): void => {
          const { x, y, width, height } = element.getBoundingClientRect()
          const now = [x, y, width, height].join()
          if (now === last) return resolve({ x, y, width, height })
          last = now
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }),
  )
}

/** Scrolls the page so the row is in the middle of it. Takes the row's own link, never "Collect". */
export async function bringRowIntoView(rowLink: Locator): Promise<void> {
  await rowLink.evaluate((link) => link.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  await settledBox(rowLink)
}

/** Runs `gesture` with touch on, turned on here only if the page had none, and then off again. */
export async function withTouch(page: Page, gesture: (client: CDPSession) => Promise<void>): Promise<void> {
  const client = await page.context().newCDPSession(page)
  const turnedOn = (await page.evaluate(() => navigator.maxTouchPoints)) === 0
  try {
    if (turnedOn) await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    await gesture(client)
  } finally {
    if (turnedOn) await client.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await client.detach()
  }
}

/** Moves the finger that is down from `from` to `to`, in steps. */
async function moveTouch(client: CDPSession, from: Point, to: Point): Promise<void> {
  for (let step = 1; step <= SWIPE_STEPS; step += 1) {
    const x = from.x + ((to.x - from.x) * step) / SWIPE_STEPS
    const y = from.y + ((to.y - from.y) * step) / SWIPE_STEPS
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
  }
}

async function swipe(client: CDPSession, from: Point, to: Point): Promise<void> {
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
  await moveTouch(client, from, to)
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function expectFingerOnRow(row: Locator, point: Point, what: string): Promise<void> {
  expect(await row.evaluate((element, at) => element.contains(document.elementFromPoint(at.x, at.y)), point), what).toBe(true)
}

export function collectLink(page: Page, name: string): Locator {
  return page.getByRole('link', { name: `Collect from ${name}`, exact: true })
}

/** Swipes the customer's closed, on-screen row to the left and waits until it rests open. */
async function swipeOpen(page: Page, client: CDPSession, name: string): Promise<void> {
  const collect = collectLink(page, name)
  await expect(collect).toHaveCount(1)
  const row = page.locator('[data-list-row]', { has: collect })
  const box = await settledBox(row)
  const screen = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight, scrollY: window.scrollY }))

  expect(box.x, `${name}'s row starts inside the screen`).toBeGreaterThanOrEqual(-0.5)
  expect(box.x + box.width, `${name}'s row ends inside the screen`).toBeLessThanOrEqual(screen.width + 0.5)
  expect(box.y, `${name}'s row is below the screen's top`).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height, `${name}'s row is above the screen's bottom`).toBeLessThanOrEqual(screen.height)

  const y = box.y + box.height / 2
  const from = { x: box.x + box.width - BACK_STRIP_PX, y }
  const to = { x: from.x - SWIPE_PX, y }
  await expectFingerOnRow(row, from, `a finger at the swipe's start lands on ${name}'s row`)
  expect(await row.evaluate((element) => element.scrollLeft), `${name}'s row is closed`).toBe(0)
  expect((await settledBox(collect)).x, `nothing of ${name}'s "Collect" shows`).toBeGreaterThanOrEqual(screen.width - 0.5)

  await swipe(client, from, to)
  /** The open row rests at its action's own width: not at the end of what scrolls, which a full
   * slide makes longer. */
  const open = (await settledBox(collect)).width
  expect(open, `${name}'s "Collect" has a width`).toBeGreaterThan(0)

  await expect
    .poll(
      () =>
        row.evaluate(
          (element, end) =>
            new Promise<boolean>((resolve) => {
              const first = element.scrollLeft
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  resolve(element.scrollLeft === first && Math.abs(first - end) <= 1)
                }),
              )
            }),
          open,
        ),
      { message: `${name}'s row rests at its open end` },
    )
    .toBe(true)
  expect(await page.evaluate(() => window.scrollY), 'the swipe does not move the page').toBe(screen.scrollY)
}

/** Slides the customer's row open and leaves it so. */
export async function slideRowOpen(page: Page, name: string): Promise<void> {
  await withTouch(page, (client) => swipeOpen(page, client, name))
}

/** Slides the customer's row open and taps its "Collect". The caller asserts where that lands, and
 * what the slide alone left behind through `beforeTap`. */
export async function slideAndCollect(page: Page, name: string, beforeTap?: () => Promise<void>): Promise<void> {
  await withTouch(page, async (client) => {
    await swipeOpen(page, client, name)
    await beforeTap?.()
    await page.waitForTimeout(AFTER_SWIPE_MS)

    const collect = collectLink(page, name)
    await collect.evaluate((action) => {
      const heardOn = window as Window & { collectTapped?: boolean }
      heardOn.collectTapped = false
      const hear = (event: Event): void => {
        if (!event.isTrusted || (event as MouseEvent).detail === 0) return
        heardOn.collectTapped = true
        action.removeEventListener('click', hear)
      }
      action.addEventListener('click', hear)
    })
    const box = await settledBox(collect)
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [centre] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect
      .poll(() => page.evaluate(() => (window as Window & { collectTapped?: boolean }).collectTapped), {
        message: 'the tap did not reach Collect',
        timeout: TAP_CLICK_MS,
      })
      .toBe(true)
  })
}

/** A real finger on a row, down from its first move until it lifts. */
export interface HeldTouch {
  /** Takes the finger to `distance` px left of where it goes down (a negative one is to its right)
   * and `up` px above it, putting it down first. */
  slideTo: (distance: number, up?: number) => Promise<void>
  lift: () => Promise<void>
  /** The phone takes the touch away: a `touchcancel`, after which there is nothing to lift. */
  cancel: () => Promise<void>
}

/** Runs `gesture` with a finger that it holds on the on-screen row, lifted at the end at the latest.
 * It goes down at the row's mid-height, `startAt` px from the row's left edge: by default near its
 * right edge. */
export async function holdRowTouch(
  page: Page,
  row: Locator,
  gesture: (finger: HeldTouch) => Promise<void>,
  startAt?: number,
): Promise<void> {
  await withTouch(page, async (client) => {
    const box = await settledBox(row)
    const from = { x: box.x + (startAt ?? box.width - BACK_STRIP_PX), y: box.y + box.height / 2 }
    /** Where the finger is, or `null` while it is up. */
    let held: Point | null = null
    const slideTo = async (distance: number, up = 0): Promise<void> => {
      if (held === null) {
        await expectFingerOnRow(row, from, 'the held finger lands on the row')
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
      }
      const to = { x: from.x - distance, y: from.y - up }
      await moveTouch(client, held ?? from, to)
      held = to
    }
    const lift = async (): Promise<void> => {
      if (held === null) return
      held = null
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const cancel = async (): Promise<void> => {
      if (held === null) return
      held = null
      await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    }
    try {
      await gesture({ slideTo, lift, cancel })
    } finally {
      await lift()
    }
  })
}

/** The customer's row rests closed: not scrolled, as wide as the screen, and "Collect" wholly past its edge. */
export async function expectRowClosed(page: Page, name: string): Promise<void> {
  const collect = collectLink(page, name)
  const row = page.locator('[data-list-row]', { has: collect })
  const screen = await page.evaluate(() => window.innerWidth)
  await expect.poll(() => row.evaluate((element) => element.scrollLeft), { message: `${name}'s row is closed` }).toBe(0)
  expect(await row.evaluate((element) => element.clientWidth), `${name}'s row is as wide as the screen`).toBe(screen)
  expect((await settledBox(collect)).x, `nothing of ${name}'s "Collect" shows`).toBeGreaterThanOrEqual(screen - 0.5)
}
