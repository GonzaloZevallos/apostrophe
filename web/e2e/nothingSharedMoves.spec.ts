/**
 * Nothing shared moves (GH-2138): on a phone, the Settings avatar, the title or date, the header
 * row and the bottom bar with its + have the same place on every Tab root, and on each one while it
 * loads, fails, is empty, has data or is offline. Measured in a real browser: jsdom lays nothing out.
 *
 * The header is found through the avatar: its parent is the row and the row's first child is the
 * title or date. Every tab and state starts with a fresh `page.goto` (moving by the bar would reuse
 * the query cache), and a state is proved reached before anything is measured in it.
 */

import { stripVTControlCharacters } from 'node:util'
import type { BrowserContext, Page, Request } from '@playwright/test'
import { CONTENT_AREA } from '../src/mobile-standard/contentArea.js'
import { SCREENS, kindOf } from '../src/routes.js'
import { expect, test, withToastRecorder } from './fixtures.js'
import { bottomBar, newSaleEntry } from './helpers/chrome.js'
import { seedRecords, signUp } from './helpers/seed.js'
import { holdApi, stubReads, type Undo } from './mobile/network.js'

const TABS = SCREENS.filter((entry) => kindOf(entry, 'phone') === 'root')
type Tab = (typeof TABS)[number]

const STATES = ['loading', 'error', 'empty', 'data', 'offline'] as const
type State = (typeof STATES)[number]

const WIDTHS = [320, 390]
const HEIGHT = 844
const TOLERANCE = 0.5
/** At least twice the longest measured duration (the rule in `playwright.config.ts`): a width, and
 * the seed, each took under 35 s alone on a 16-core box. */
const TEST_TIMEOUT_MS = 300_000
const SEED_TIMEOUT_MS = 300_000

const SESSION_PATH = '/auth/me'
const EVERY_READ_BUT_THE_SESSION = /^(?!\/auth\/me$)/

/** The shared elements of one tab in one state: each measure's name and its value in px. */
interface Sample {
  tab: string
  state: State
  values: Record<string, number>
}

/** One line per measure that differs, between two tabs in one state or two states of one tab. */
function differences(width: number, samples: readonly Sample[]): string[] {
  return samples.flatMap((one, index) =>
    samples.slice(index + 1).flatMap((other) => {
      if (one.state !== other.state && one.tab !== other.tab) return []
      const states = one.state === other.state ? `state ${one.state}` : `states ${one.state} vs ${other.state}`
      return Object.entries(one.values).flatMap(([measure, value]) => {
        const against = other.values[measure]
        if (against === undefined) return []
        const gap = Math.abs(value - against)
        if (gap <= TOLERANCE) return []
        return [`${width} px, ${states}, ${measure}: ${one.tab} vs ${other.tab} differ by ${gap.toFixed(2)} px`]
      })
    }),
  )
}

/** The page's reads: every GET fetch or xhr but the session's. Listen before the `goto`. */
function watchReads(page: Page) {
  const pending = new Set<Request>()
  const seen = { ok: 0, serverErrors: 0, failed: 0, inFlight: () => pending.size }
  page.on('request', (request) => {
    if (request.method() !== 'GET' || !['fetch', 'xhr'].includes(request.resourceType())) return
    if (new URL(request.url()).pathname === SESSION_PATH) return
    pending.add(request)
  })
  page.on('response', (response) => {
    if (!pending.has(response.request())) return
    if (response.ok()) seen.ok += 1
    else seen.failed += 1
    if (response.status() === 500) seen.serverErrors += 1
  })
  page.on('requestfinished', (request) => pending.delete(request))
  page.on('requestfailed', (request) => {
    if (pending.delete(request)) seen.failed += 1
  })
  return seen
}

function offlineNotice(page: Page) {
  return page.getByRole('status').filter({ hasText: "You're offline" })
}

/** The screen finished loading and nothing went wrong on the way. */
async function expectLoaded(page: Page, reads: ReturnType<typeof watchReads>): Promise<void> {
  await page.waitForLoadState('networkidle')
  await expect.poll(() => reads.ok, 'no 2xx read').toBeGreaterThan(0)
  await expect.poll(reads.inFlight, 'a read is still in flight').toBe(0)
  expect(reads.failed, 'a read failed').toBe(0)
  await expect(page.locator('[aria-busy="true"]'), 'something is still busy').toHaveCount(0)
  await expect(page.getByRole('alert'), 'an alert is shown').toHaveCount(0)
  await expect(offlineNotice(page), 'the offline notice is shown').toHaveCount(0)
}

interface Entered {
  page: Page
  /** Why the state was not reached; undefined when it was, and only then is the page measured. */
  refusal?: string
  /** Undoes the hold, stub or offline and closes the page. */
  leave: () => Promise<void>
}

/** Opens `tab` on a fresh page of `context` and brings it to `state`. */
async function enter(context: BrowserContext, state: State, tab: Tab, width: number): Promise<Entered> {
  const page = await context.newPage()
  let undo: Undo | undefined
  const leave = async (): Promise<void> => {
    try {
      await undo?.()
    } finally {
      await page.close()
    }
  }
  try {
    await page.setViewportSize({ width, height: HEIGHT })
    const reads = watchReads(page)
    if (state === 'loading') {
      const held = await holdApi(context)
      undo = held.release
      await page.goto(tab.path)
      await expect.poll(held.count, 'no read is held').toBeGreaterThan(0)
      await expect(page.locator(`${CONTENT_AREA.any}[aria-busy="true"]`), 'the content area is not busy').not.toHaveCount(0)
    } else if (state === 'error') {
      undo = await stubReads(context, [{ path: EVERY_READ_BUT_THE_SESSION, status: 500 }])
      await page.goto(tab.path)
      await expect(page.getByRole('alert').first(), 'no alert notice').toBeVisible()
      await expect.poll(reads.inFlight, 'a read is still in flight').toBe(0)
      expect(reads.serverErrors, 'no read answered 500').toBeGreaterThan(0)
    } else {
      await page.goto(tab.path)
      await expectLoaded(page, reads)
      if (state === 'offline') {
        undo = () => context.setOffline(false)
        await context.setOffline(true)
        await expect(offlineNotice(page), 'no offline notice').toBeVisible()
      }
    }
    return { page, leave }
  } catch (error) {
    const why = stripVTControlCharacters(String(error)).split('\n')[0]
    return { page, leave, refusal: `${width} px, state ${state} not reached on tab ${tab.id}: ${why}` }
  }
}

/** The shared elements' boxes, with the fonts loaded, at the top and with no text field focused. */
async function measure(page: Page): Promise<{ values: Record<string, number>; missing: string[] }> {
  await page.evaluate(async () => {
    await document.fonts.ready
    const focused = document.activeElement
    if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) focused.blur()
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  const avatar = page.getByRole('link', { name: 'Settings', exact: true })
  const row = avatar.locator('xpath=..')
  // A header that never draws its avatar is not waited for past the usual ceiling: it is reported missing below.
  await expect(avatar)
    .toBeVisible()
    .catch(() => undefined)

  const values: Record<string, number> = {}
  const missing: string[] = []
  const boxOf = async (element: string, locator: ReturnType<Page['locator']>) => {
    const box = (await locator.count()) === 1 ? await locator.boundingBox() : null
    if (box === null) missing.push(element)
    return box
  }
  const whole = async (element: string, locator: ReturnType<Page['locator']>) => {
    const box = await boxOf(element, locator)
    if (box === null) return
    values[`${element} left`] = box.x
    values[`${element} top`] = box.y
    values[`${element} width`] = box.width
    values[`${element} height`] = box.height
  }

  await whole('avatar', avatar)
  const title = await boxOf('title or date', row.locator('xpath=./*[1]'))
  if (title !== null) {
    values['title or date left'] = title.x
    values['title or date vertical centre'] = title.y + title.height / 2
  }
  const rowBox = await boxOf('row', row)
  if (rowBox !== null) values['row height'] = rowBox.height
  await whole('bottom bar', bottomBar(page))
  await whole('bar +', newSaleEntry(page))
  return { values, missing }
}

/** A computer-width context of `baseURL`: where the seed helpers run; a page narrows itself to measure. */
function openContext(browser: import('@playwright/test').Browser, baseURL: string): Promise<BrowserContext> {
  return withToastRecorder(browser.newContext({ baseURL, colorScheme: 'light' }))
}

test.describe('nothing shared moves on a phone', () => {
  let seeded: BrowserContext
  let justSignedUp: BrowserContext

  test.beforeAll(async ({ browser, workerServer }) => {
    test.setTimeout(SEED_TIMEOUT_MS)
    seeded = await openContext(browser, workerServer.url)
    justSignedUp = await openContext(browser, workerServer.url)

    const owner = await seeded.newPage()
    await signUp(owner, 'quietud')
    // One product, customer, sale dated today and stock movement: data on every tab.
    await seedRecords(owner, 'Ana Quieta')
    await owner.close()

    const newcomer = await justSignedUp.newPage()
    await signUp(newcomer, 'vacio')
    await newcomer.close()
  })

  test.afterAll(async () => {
    await seeded?.close()
    await justSignedUp?.close()
  })

  for (const width of WIDTHS) {
    test(`at ${width} px every tab and state keeps the shared elements in place`, async () => {
      test.setTimeout(TEST_TIMEOUT_MS)
      expect(TABS.length, 'the registry has no tabs to compare').toBeGreaterThan(1)
      const failures: string[] = []
      const samples: Sample[] = []

      for (const state of STATES) {
        for (const tab of TABS) {
          const { page, refusal, leave } = await enter(state === 'empty' ? justSignedUp : seeded, state, tab, width)
          try {
            if (refusal !== undefined) {
              failures.push(refusal)
              continue
            }
            const { values, missing } = await measure(page)
            failures.push(...missing.map((element) => `${width} px, state ${state}, ${element}: missing on tab ${tab.id}`))
            samples.push({ tab: tab.id, state, values })
          } finally {
            await leave()
          }
        }
      }

      failures.push(...differences(width, samples))
      expect(failures.length, failures.join('\n')).toBe(0)
    })
  }

  test('a tab whose reads fail is refused as not having reached its data', async () => {
    const [tab] = TABS
    if (tab === undefined) throw new Error('the registry has no tabs')
    const undo = await stubReads(seeded, [{ path: EVERY_READ_BUT_THE_SESSION, status: 500 }])
    try {
      const { refusal, leave } = await enter(seeded, 'data', tab, 390)
      await leave()
      expect(refusal).toBe(`390 px, state data not reached on tab ${tab.id}: Error: no 2xx read`)
    } finally {
      await undo()
    }
  })
})

test('the comparison refuses a gap over 0.5 px between tabs or states, and no other', () => {
  const sample = (tab: string, state: State, top: number): Sample => ({ tab, state, values: { 'avatar top': top } })
  expect(differences(320, [sample('home', 'data', 8), sample('sales', 'data', 8.5)])).toEqual([])
  expect(differences(320, [sample('home', 'data', 8), sample('sales', 'data', 8.51)])).toEqual([
    '320 px, state data, avatar top: home vs sales differ by 0.51 px',
  ])
  expect(differences(390, [sample('home', 'loading', 8), sample('home', 'data', 12)])).toEqual([
    '390 px, states loading vs data, avatar top: home vs home differ by 4.00 px',
  ])
  // Another tab in another state is not a pair: each is reached through one of the two above.
  expect(differences(390, [sample('home', 'loading', 8), sample('sales', 'data', 12)])).toEqual([])
})

test('a screen without the shared elements is refused one missing element at a time', async ({ page }) => {
  await page.setContent('<div><span>Today</span></div>')
  const { values, missing } = await measure(page)
  expect(missing).toEqual(['avatar', 'title or date', 'row', 'bottom bar', 'bar +'])
  expect(values).toEqual({})
})
