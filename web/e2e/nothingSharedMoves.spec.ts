/**
 * Nothing shared moves (GH-2138; the computer half is GH-2196): on a phone, the Settings avatar,
 * the title or date, the header row and the bottom bar with its + have the same place on every Tab
 * root, and on each one while it loads, fails, is empty, has data or is offline. Measured in a real
 * browser: jsdom lays nothing out.
 *
 * The phone's header is found through the avatar: its parent is the row and the row's first child is
 * the title or date. Every tab and state starts with a fresh `page.goto` (moving by the bar would
 * reuse the query cache), and a state is proved reached before anything is measured in it.
 *
 * On a computer, at 1280 px and with data only, the side rail and the page titles of the computer
 * roots stay in place between tabs: the two layouts share no element, so the computer has its own
 * opener, measures and comparison. Titles share their left edge and, apart from the named entries of
 * `TITLE_TOP_OFFSETS`, their top edge.
 */

import { stripVTControlCharacters } from 'node:util'
import type { BrowserContext, Locator, Page, Request } from '@playwright/test'
import { CONTENT_AREA } from '../src/mobile-standard/contentArea.js'
import { NO_PRICE_HINT } from '../src/copy/sales.js'
import { SCREENS, VARIETY, kindOf, type ScreenId } from '../src/routes.js'
import { expect, test, withToastRecorder } from './fixtures.js'
import { bottomBar, newSaleEntry, railSettingsLink } from './helpers/chrome.js'
import { seedRecords, signUp } from './helpers/seed.js'
import { expectPath } from './helpers/url.js'
import { holdApi, stubReads, type Undo } from './mobile/network.js'

const TABS = SCREENS.filter((entry) => kindOf(entry, 'phone') === 'root')
type Tab = (typeof TABS)[number]

const COMPUTER_TABS = SCREENS.filter((entry) => kindOf(entry, 'computer') === 'root')
type ComputerTab = (typeof COMPUTER_TABS)[number]

const STATES = ['loading', 'error', 'empty', 'data', 'offline'] as const
type State = (typeof STATES)[number]

const WIDTHS = [320, 390]
const COMPUTER_WIDTH = 1280
const HEIGHT = 844
const TOLERANCE = 0.5
/** At least twice the longest measured duration (the rule in `playwright.config.ts`): a width, and
 * the seed, each took under 35 s alone on a 16-core box. */
const TEST_TIMEOUT_MS = 300_000
const SEED_TIMEOUT_MS = 300_000
/** `waitForResponse` has no ceiling in the test runner: without one, a tab that never asks would
 * end as a test timeout that names no tab. Longer than `expect`'s ceiling, never shorter. */
const FIRST_RUN_TIMEOUT_MS = 60_000

const SESSION_PATH = '/auth/me'
const FIRST_RUN_PATH = '/first-run'
const EVERY_READ_BUT_THE_SESSION = /^(?!\/auth\/me$)/
const EVERY_READ_BUT_THE_SESSION_AND_FIRST_RUN = /^(?!\/(auth\/me|first-run)$)/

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

/** The shared elements of one computer tab: each element's measures in px. */
interface ComputerSample {
  tab: ScreenId
  elements: Record<string, Record<string, number>>
}

/** What a tab's title top is allowed to sit below (or above) Analysis's, and why. */
type TitleOffsets = Partial<Record<ScreenId, { px: number; reason: string }>>

/**
 * The only measure a computer tab may differ in: its title's top edge, `top(tab) - top(analysis)`,
 * signed; a tab with no entry is 0. A left edge or the rail is fixed in the CSS, never excepted.
 */
const TITLE_TOP_OFFSETS: TitleOffsets = {
  home: { px: 18, reason: 'the Business name is drawn above the title (permanent)' },
  customers: { px: 7, reason: 'the 30 px title is centred in the 44 px row it shares with New customer' },
  varieties: { px: 31, reason: 'the open Product draws its back arrow, 31 px tall, above both panes' },
  expenses: { px: 1, reason: 'the 42 px title is centred in the 44 px row it shares with the month and Add expense' },
}

/** The elements every computer tab draws; its rail links are read from the page. */
const COMPUTER_ELEMENTS = ['rail', 'gear', 'title']
const LINK = 'link '

/**
 * The computer's comparison. Unlike `differences()`, which skips a measure one sample lacks, it
 * works over the union of the elements of all tabs, so a rail link one tab lacks is its own
 * failure. A pair's title tops are expected to differ by their offsets; nothing else may differ.
 */
function computerDifferences(samples: readonly ComputerSample[], offsets: TitleOffsets): string[] {
  const elements = new Set([...COMPUTER_ELEMENTS, ...samples.flatMap((sample) => Object.getOwnPropertyNames(sample.elements))])
  const missing = [...elements].flatMap((element) =>
    samples
      .filter((sample) => sample.elements[element] === undefined)
      .map((sample) => `${COMPUTER_WIDTH} px, ${element}: missing on tab ${sample.tab}`),
  )
  const unlinked = samples
    .filter((sample) => !Object.getOwnPropertyNames(sample.elements).some((element) => element.startsWith(LINK)))
    .map((sample) => `${COMPUTER_WIDTH} px, no rail link above the gear on tab ${sample.tab}`)
  const moved = samples.flatMap((one, index) =>
    samples.slice(index + 1).flatMap((other) =>
      Object.entries(one.elements).flatMap(([element, measures]) =>
        Object.entries(measures).flatMap(([measure, value]) => {
          const against = other.elements[element]?.[measure]
          if (against === undefined) return []
          const expected =
            element === 'title' && measure === 'top' ? (offsets[one.tab]?.px ?? 0) - (offsets[other.tab]?.px ?? 0) : 0
          const difference = value - against
          if (Math.abs(difference - expected) <= TOLERANCE) return []
          return [
            `${COMPUTER_WIDTH} px, ${element} ${measure}: ${one.tab} vs ${other.tab} differ by ` +
              `${difference.toFixed(2)} px, expected ${expected.toFixed(2)} px`,
          ]
        }),
      ),
    ),
  )
  return [...missing, ...unlinked, ...moved]
}

/** What is wrong with the tables of exceptions themselves: they name computer roots only. */
function tableFaults(roots: readonly ScreenId[], ready: Partial<Record<ScreenId, unknown>>, offsets: TitleOffsets): string[] {
  const isRoot = (id: string): boolean => roots.some((root) => root === id)
  return [
    ...Object.getOwnPropertyNames(ready)
      .filter((id) => !isRoot(id))
      .map((id) => `ready entry ${id}: not a computer root`),
    ...Object.entries(offsets).flatMap(([id, { px }]) => [
      ...(isRoot(id) ? [] : [`title offset ${id}: not a computer root`]),
      ...(Math.abs(px) > TOLERANCE ? [] : [`title offset ${id}: ${px} px excepts nothing`]),
    ]),
  ]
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

/**
 * What a computer tab needs before it has its data, beyond its reads. Exceptions only.
 * Products opens its first Product: the back arrow draws once that has loaded, and it pushes the
 * page down.
 */
const COMPUTER_READY: Partial<Record<ScreenId, (page: Page) => Promise<void>>> = {
  varieties: async (page) => {
    await expectPath(page, VARIETY)
    await expect(page.getByRole('button', { name: '‹ Products', exact: true }), 'no back arrow').toBeVisible()
  },
}

/** The side rail, by the name `Shell` gives its navs: on a computer the phone's bar is not drawn. */
function sideRail(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Navigation', exact: true })
}

/** The boxes of the computer's shared elements as the page has them now; null when not drawn once. */
async function readBoxes(page: Page) {
  const boxOf = async (locator: Locator) => ((await locator.count()) === 1 ? locator.boundingBox() : null)
  const links = []
  for (const [nth, link] of (await sideRail(page).getByRole('link').all()).entries()) {
    // The gear is measured on its own: it sits at the foot, under every other link.
    if ((await link.and(railSettingsLink(page)).count()) > 0) continue
    links.push({ nth, name: (await link.innerText()).trim(), box: await link.boundingBox() })
  }
  return {
    rail: await boxOf(sideRail(page)),
    layout: await boxOf(page.locator('.disposicion')),
    gear: await boxOf(railSettingsLink(page)),
    title: await boxOf(page.locator('.columna-principal .encabezado__titulo').filter({ visible: true }).first()),
    links,
  }
}

/** Fonts ready, scroll at 0, then two equal consecutive readings, an absent element included. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  let last = ''
  await expect
    .poll(async () => {
      const reading = JSON.stringify(await readBoxes(page))
      const settled = reading === last
      last = reading
      return settled
    }, 'the boxes did not settle')
    .toBe(true)
}

/**
 * Opens `tab` on a fresh computer-width page of `context` and waits until it shows its data. No
 * step waits for a rail link or the gear: a tab that lacks one is reached, and reported as lacking it.
 */
async function openComputer(context: BrowserContext, tab: ComputerTab): Promise<Entered> {
  const page = await context.newPage()
  const leave = (): Promise<void> => page.close()
  try {
    await page.setViewportSize({ width: COMPUTER_WIDTH, height: HEIGHT })
    const reads = watchReads(page)
    // The missing-price hint arrives with this answer and can push the rail's links down.
    const [firstRun] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === FIRST_RUN_PATH, {
        timeout: FIRST_RUN_TIMEOUT_MS,
      }),
      page.goto(tab.path),
    ])
    expect(firstRun.ok(), `${FIRST_RUN_PATH} answered ${firstRun.status()}`).toBe(true)
    await COMPUTER_READY[tab.id]?.(page)
    await expectLoaded(page, reads)
    await expect(sideRail(page).getByText(NO_PRICE_HINT), 'the missing-price hint is shown').toHaveCount(0)
    await settle(page)
    return { page, leave }
  } catch (error) {
    const why = stripVTControlCharacters(String(error)).split('\n')[0]
    return { page, leave, refusal: `${COMPUTER_WIDTH} px, not reached on tab ${tab.id}: ${why}` }
  }
}

/** One computer tab's sample, and what is wrong inside the tab itself. */
async function measureComputer(page: Page, tab: ScreenId): Promise<{ sample: ComputerSample; faults: string[] }> {
  const { rail, layout, gear, title, links } = await readBoxes(page)
  const elements: ComputerSample['elements'] = {}
  const faults: string[] = []
  const fault = (element: string, what: string) => faults.push(`${COMPUTER_WIDTH} px, ${element}: ${what} on tab ${tab}`)

  // Neither the rail's raw height nor the gear's raw top is compared: the rail stretches with the
  // document and the gear sits at its bottom, so this is the definition of the measure, not an
  // exception. The rail ends where the layout ends, and the gear keeps its distance to that end.
  if (rail !== null) {
    elements.rail = { left: rail.x, top: rail.y, width: rail.width }
    const bottom = rail.y + rail.height
    if (layout === null) fault('rail', 'there is no page layout to end with')
    else if (Math.abs(bottom - (layout.y + layout.height)) > TOLERANCE) {
      fault('rail', `its bottom differs from the page layout's by ${(bottom - (layout.y + layout.height)).toFixed(2)} px`)
    }
    if (gear !== null) {
      elements.gear = {
        left: gear.x,
        width: gear.width,
        height: gear.height,
        'distance to the rail bottom': bottom - (gear.y + gear.height),
      }
    }
  }
  if (title !== null) elements.title = { left: title.x, top: title.y }

  for (const { nth, name, box } of links) {
    const element = `${LINK}"${name}"`
    if (name === '') fault('rail', 'a link has no name')
    else if (elements[element] !== undefined) fault(element, 'repeated in the rail')
    else if (box !== null) {
      const named = await expect(sideRail(page).getByRole('link').nth(nth))
        .toHaveAccessibleName(name)
        .then(
          () => true,
          () => false,
        )
      if (!named) fault(element, 'its accessible name is another one')
      elements[element] = { left: box.x, top: box.y, width: box.width, height: box.height }
    }
  }
  return { sample: { tab, elements }, faults }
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

test.describe('nothing shared moves', () => {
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

  test(`at ${COMPUTER_WIDTH} px the side rail and the page titles stay in place between tabs`, async () => {
    test.setTimeout(TEST_TIMEOUT_MS)
    expect(COMPUTER_TABS.length, 'the registry has no computer tabs to compare').toBeGreaterThan(1)
    const roots = COMPUTER_TABS.map((tab) => tab.id)
    const failures = tableFaults(roots, COMPUTER_READY, TITLE_TOP_OFFSETS)
    const samples: ComputerSample[] = []

    for (const tab of COMPUTER_TABS) {
      const { page, refusal, leave } = await openComputer(seeded, tab)
      try {
        if (refusal !== undefined) {
          failures.push(refusal)
          continue
        }
        const { sample, faults } = await measureComputer(page, tab.id)
        failures.push(...faults)
        samples.push(sample)
      } finally {
        await leave()
      }
    }

    failures.push(...computerDifferences(samples, TITLE_TOP_OFFSETS))
    expect(failures.length, failures.join('\n')).toBe(0)
  })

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

  /** Why `openComputer` refuses the first computer root while `stub` answers its reads. */
  const refusalUnder = async (stub: Parameters<typeof stubReads>[1][number]): Promise<string | undefined> => {
    const [tab] = COMPUTER_TABS
    if (tab === undefined) throw new Error('the registry has no computer roots')
    const undo = await stubReads(seeded, [stub])
    try {
      const { refusal, leave } = await openComputer(seeded, tab)
      await leave()
      return refusal
    } finally {
      await undo()
    }
  }

  test('a computer tab whose reads fail is refused as not having reached its data', async () => {
    expect(await refusalUnder({ path: EVERY_READ_BUT_THE_SESSION, status: 500 })).toBe(
      '1280 px, not reached on tab home: Error: /first-run answered 500',
    )
    expect(await refusalUnder({ path: EVERY_READ_BUT_THE_SESSION_AND_FIRST_RUN, status: 500 })).toBe(
      '1280 px, not reached on tab home: Error: a read failed',
    )
  })

  test('a computer tab is refused while the rail hints at a missing price', async () => {
    const unpriced = {
      kind: 'checklist',
      checklist: [{ step: 'priced_variety', required: true, done: false }],
      import_notice: false,
      nothing_qualifies: false,
    }
    expect(await refusalUnder({ path: /^\/first-run$/, status: 200, body: unpriced })).toBe(
      '1280 px, not reached on tab home: Error: the missing-price hint is shown',
    )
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

/** A computer sample with a rail, a gear, a title at `top` and one rail link. */
function computerSample(tab: ScreenId, top = 26, left = 244): ComputerSample {
  return {
    tab,
    elements: {
      rail: { left: 0 },
      gear: { left: 16 },
      title: { left, top },
      'link "Sales"': { top: 120 },
    },
  }
}

const AN_OFFSET: TitleOffsets = { home: { px: 20, reason: 'the Business name is above the title' } }

test('the computer comparison accepts an expected title offset and refuses any other gap', () => {
  expect(computerDifferences([computerSample('home', 46), computerSample('analysis', 26.5)], AN_OFFSET)).toEqual([])
  expect(computerDifferences([computerSample('home', 47), computerSample('analysis')], AN_OFFSET)).toEqual([
    '1280 px, title top: home vs analysis differ by 21.00 px, expected 20.00 px',
  ])
  expect(computerDifferences([computerSample('analysis'), computerSample('home')], AN_OFFSET)).toEqual([
    '1280 px, title top: analysis vs home differ by 0.00 px, expected -20.00 px',
  ])
  // An offset excepts the title's top edge alone, never its left edge.
  expect(computerDifferences([computerSample('home', 46, 264), computerSample('analysis')], AN_OFFSET)).toEqual([
    '1280 px, title left: home vs analysis differ by 20.00 px, expected 0.00 px',
  ])
})

test('the computer comparison refuses a link one tab lacks, whichever side lacks it', () => {
  const without = (tab: ScreenId): ComputerSample => {
    const sample = computerSample(tab)
    return { tab, elements: { ...sample.elements, 'link "New sale"': { top: 80 } } }
  }
  expect(computerDifferences([without('sales'), computerSample('varieties')], {})).toEqual([
    '1280 px, link "New sale": missing on tab varieties',
  ])
  expect(computerDifferences([computerSample('varieties'), without('sales')], {})).toEqual([
    '1280 px, link "New sale": missing on tab varieties',
  ])
})

test('the computer comparison refuses a rail, gear, title or link that every tab lacks', () => {
  expect(computerDifferences([{ tab: 'home', elements: {} }], {})).toEqual([
    '1280 px, rail: missing on tab home',
    '1280 px, gear: missing on tab home',
    '1280 px, title: missing on tab home',
    '1280 px, no rail link above the gear on tab home',
  ])
})

test('the tables of computer exceptions are refused a key or an offset that excepts nothing', () => {
  expect(tableFaults(['home', 'analysis'], { home: undefined }, AN_OFFSET)).toEqual([])
  expect(
    tableFaults(['analysis'], { varieties: undefined }, { ...AN_OFFSET, analysis: { px: 0.5, reason: 'none' } }),
  ).toEqual([
    'ready entry varieties: not a computer root',
    'title offset home: not a computer root',
    'title offset analysis: 0.5 px excepts nothing',
  ])
})

test('a computer rail is refused a link with no name, a repeated one, another accessible name or a short foot', async ({
  page,
}) => {
  await page.setContent(`
    <div class="disposicion" style="display: flex; height: 400px">
      <nav aria-label="Navigation" style="height: 300px; align-self: flex-start">
        <a href="#" style="display: block">Sales</a>
        <a href="#" style="display: block">Sales</a>
        <a href="#" style="display: block; height: 20px"></a>
        <a href="#" style="display: block" aria-label="Elsewhere">Customers</a>
      </nav>
    </div>`)
  const { sample, faults } = await measureComputer(page, 'home')
  expect(faults).toEqual([
    '1280 px, rail: its bottom differs from the page layout\'s by -100.00 px on tab home',
    '1280 px, link "Sales": repeated in the rail on tab home',
    '1280 px, rail: a link has no name on tab home',
    '1280 px, link "Customers": its accessible name is another one on tab home',
  ])
  expect(Object.getOwnPropertyNames(sample.elements)).toEqual(['rail', 'link "Sales"', 'link "Customers"'])
})
