/**
 * `SettingsHome`, the phone Settings home, mounted through the real route table under a memory
 * router with `fetch` faked: the Business card (name, initial, count slot), the composed first
 * paint while both reads are held, and the one-tap walk to every row's page and back. Names,
 * headings and addresses come from the registry and the copy, never from a literal here.
 */

import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { testT } from '../../i18n/testing'
import { queryClient } from '../../queryClient'
import App from '../../App'
import { router } from '../../router'
import { HOME, kindOf, SCREENS, SETTINGS } from '../../routes'
import { stubViewport } from '../../test-viewport'
import {
  SETTINGS_GROUP_LABEL_KEYS,
  SETTINGS_GROUPS,
  SETTINGS_ROWS,
  SHORTCUTS,
  shortcutTarget,
  shownRowsByGroup,
  type SettingsRow,
} from './settingsRows'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }

/** A read that stays pending until the test releases it with a body and a status. */
class Gate {
  readonly response: Promise<Response>
  private settle: (response: Response) => void = () => undefined

  constructor() {
    this.response = new Promise((resolve) => {
      this.settle = resolve
    })
  }

  release(body: unknown, status = 200): void {
    this.settle(json(body, status))
  }
}

type Read = 'held' | 'failed' | Gate | object

interface Served {
  readonly business: Read
  readonly pricing: Read
  readonly me?: object
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function answer(read: Read): Promise<Response> {
  if (read === 'held') return new Promise(() => undefined)
  if (read instanceof Gate) return read.response
  if (read === 'failed') return Promise.resolve(json({ detail: 'boom' }, 500))
  return Promise.resolve(json(read))
}

function users(count: number) {
  return { users: Array.from({ length: count }, (_, index) => ({ email: `u${index}@x.com` })), selectable_languages: ['en'] }
}

async function open(served: Served, path = SETTINGS) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/auth/me')) return Promise.resolve(json(served.me ?? ME))
      if (url.includes('/pricing-settings')) return answer(served.pricing)
      if (url.includes('/business')) return answer(served.business)
      if (url.includes('/pinned-catalog')) return Promise.resolve(json({ token_saved_on: null, own_chat: null, channel_chat: null }))
      return Promise.resolve(json([]))
    }),
  )
  await act(() => router.navigate(path))
  render(<App />)
  return router
}

/** The card: the nearest `div` around the business name. It has no role to find it by. */
async function card(name: string = ME.business_name): Promise<HTMLElement> {
  const holder = (await screen.findByText(name)).closest('div')
  if (holder === null) throw new Error('no card around the business name')
  return holder
}

/** Every link inside a group's section: the rows, not the shortcuts nor the shell's. */
function rowLinksUnderHeadings(): HTMLElement[] {
  return screen.getAllByRole('heading', { level: 2 }).flatMap((heading) => {
    const region = heading.closest('section')
    if (region === null) throw new Error('no section around a group heading')
    return within(region).getAllByRole('link')
  })
}

function nameOf(row: SettingsRow): string {
  return `${testT(row.labelKey)} ${testT(row.descriptionKey)}`
}

function rowOf(key: SettingsRow['key']): SettingsRow {
  const found = SETTINGS_ROWS.find((candidate) => candidate.key === key)
  if (found === undefined) throw new Error(`no row ${key}`)
  return found
}

/**
 * How a row's page hands the seller back to Settings home. Only a card shows "‹ Settings"
 * (`chrome.ts`: `backArrow` is `kind === 'card'`); a form shows "Close", which goes back through
 * history, so it lands on the same place.
 */
function leaveButtonName(row: SettingsRow): string {
  const screen = SCREENS.find((candidate) => candidate.path === row.to)
  if (screen === undefined) throw new Error(`no screen at ${row.to}`)
  return kindOf(screen, 'phone') === 'card' ? BACK_TO_SETTINGS : 'Close'
}

const BACK_TO_SETTINGS = `‹ ${testT('settings:home.title')}`

beforeEach(() => stubViewport('phone'))

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  queryClient.clear()
  await act(() => router.navigate(HOME))
})

describe('the Business card', () => {
  test('while /business is held it shows the name and the initial, no digit, and the area is busy', async () => {
    await open({ business: 'held', pricing: 'held' })

    const view = await card()

    expect(within(view).getByText(ME.business_name)).toBeInTheDocument()
    expect(within(view).getByText(ME.business_name.charAt(0))).toBeInTheDocument()
    expect(view.textContent).not.toMatch(/\d/)
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
  })

  test.each([1, 3])('shows the user count for %i', async (count) => {
    await open({ business: users(count), pricing: { is_bulk_pricing: false, is_vip_customers: false } })

    const view = await card()

    expect(await within(view).findByText(testT('settings:card.users', { count }))).toBeInTheDocument()
  })

  test('a failed /business read shows no count and no error', async () => {
    await open({ business: 'failed', pricing: { is_bulk_pricing: false, is_vip_customers: false } })
    const view = await card()

    await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('aria-busy'))

    expect(view.textContent).toBe(`${ME.business_name.charAt(0)}${ME.business_name}`)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('an emoji is one initial, and the name is trimmed first', async () => {
    const name = '  🌿 Flores'
    await open({ business: 'held', pricing: 'held', me: { ...ME, business_name: name } })

    const view = await card(name.trim())

    expect(within(view).getByText('🌿', { selector: 'span' })).toBeInTheDocument()
    expect(view.textContent?.startsWith('🌿')).toBe(true)
  })

  test('holds no link and no button', async () => {
    await open({ business: users(2), pricing: { is_bulk_pricing: false, is_vip_customers: true } })
    const view = await card()
    await within(view).findByText(testT('settings:card.users', { count: 2 }))

    expect(within(view).queryAllByRole('link')).toHaveLength(0)
    expect(within(view).queryAllByRole('button')).toHaveLength(0)
  })
})

describe('the page structure', () => {
  test('the frame holds the title, the card and the list in that order, with no row marked', async () => {
    await open({ business: users(2), pricing: { is_bulk_pricing: false, is_vip_customers: false } })
    const view = await card()
    const title = screen.getByRole('heading', { level: 1 })
    const list = screen.getByRole('link', { name: testT(SHORTCUTS[0].labelKey) }).closest('div')
    if (list === null) throw new Error('no list around the shortcuts')

    const frame = Array.from((title.parentElement ?? view).children)
    expect(frame).toEqual([title, expect.anything(), view, list])
    expect(frame[1]).toContainElement(screen.getByRole('searchbox'))
    expect(within(screen.getByRole('main')).queryByRole('link', { current: 'page' })).not.toBeInTheDocument()
  })
})

describe('the first paint while both reads are held', () => {
  test('lists the 11 unconditional rows under their headings, the three shortcuts and no conditional row', async () => {
    await open({ business: 'held', pricing: 'held' })
    await screen.findByRole('heading', { level: 1, name: testT('settings:home.title') })

    const unknown = { selectableLanguages: undefined, isCustomerTypesOn: undefined }
    const groups = shownRowsByGroup(unknown)
    expect(groups.map((group) => group.group)).toEqual(SETTINGS_GROUPS)
    expect(groups.flatMap((group) => group.rows)).toHaveLength(11)
    for (const group of groups) {
      const heading = screen.getByRole('heading', { level: 2, name: testT(SETTINGS_GROUP_LABEL_KEYS[group.group]) })
      const region = heading.closest('section')
      if (region === null) throw new Error('no section around a group heading')
      const links = within(region).getAllByRole('link')
      expect(links.map((link) => link.textContent)).toEqual(group.rows.map((row) => nameOf(row)))
      expect(links.map((link) => link.getAttribute('href'))).toEqual(group.rows.map((row) => row.to))
    }
    for (const shortcut of SHORTCUTS) {
      expect(screen.getByRole('link', { name: testT(shortcut.labelKey) })).toHaveAttribute(
        'href',
        shortcutTarget(shortcut),
      )
    }
    expect(screen.queryByRole('link', { name: nameOf(rowOf('language')) })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: nameOf(rowOf('customerTypes')) })).not.toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
  })

  test('with two languages the language row appears, so there are 12 rows', async () => {
    await open({
      business: { ...users(1), selectable_languages: ['en', 'es'] },
      pricing: { is_bulk_pricing: false, is_vip_customers: false },
    })

    expect(await screen.findByRole('link', { name: nameOf(rowOf('language')) })).toBeInTheDocument()
    expect(rowLinksUnderHeadings()).toHaveLength(12)
  })
})

const LOADED = {
  business: { ...users(1), selectable_languages: ['en'] },
  pricing: { is_bulk_pricing: false, is_vip_customers: false },
}

describe('the search field', () => {
  test('is one search input under the title with the field attributes, and focus alone does not open search', async () => {
    const user = userEvent.setup()
    await open(LOADED)

    const field = await screen.findByRole('searchbox', { name: testT('settings:search.label') })

    expect(field).toHaveAttribute('placeholder', testT('settings:search.placeholder'))
    expect(field).toHaveAttribute('type', 'search')
    expect(field).toHaveAttribute('autocomplete', 'off')
    expect(field).toHaveAttribute('enterkeyhint', 'search')
    await act(() => field.focus())
    expect(screen.queryByRole('button', { name: testT('common:cancel') })).not.toBeInTheDocument()
    await user.click(field)
    expect(screen.getByRole('button', { name: testT('common:cancel') })).toBeInTheDocument()
  })

  test('typing hides the card, shortcuts and groups', async () => {
    const user = userEvent.setup()
    await open(LOADED)

    await user.type(await screen.findByRole('searchbox'), testT(rowOf('businessName').labelKey))

    expect(screen.queryByText(ME.business_name)).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: testT(SHORTCUTS[0].labelKey) })).not.toBeInTheDocument()
  })

  test('text that matches nothing hides the groups and lists no result', async () => {
    const user = userEvent.setup()
    await open(LOADED)

    await user.type(await screen.findByRole('searchbox'), 'zzzz')

    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryAllByRole('link')).toHaveLength(0)
  })

  test('spaces alone keep the groups and the card', async () => {
    const user = userEvent.setup()
    await open(LOADED)

    await user.type(await screen.findByRole('searchbox'), '   ')

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(SETTINGS_GROUPS.length)
    expect(await card()).toBeInTheDocument()
  })

  test('Clear empties only the text, keeps focus and keeps search open', async () => {
    const user = userEvent.setup()
    await open(LOADED)
    const field = await screen.findByRole('searchbox')
    await user.type(field, 'pric')

    await user.click(screen.getByRole('button', { name: testT('settings:search.clear') }))

    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
    expect(screen.getByRole('button', { name: testT('common:cancel') })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(SETTINGS_GROUPS.length)
    expect(screen.queryByRole('button', { name: testT('settings:search.clear') })).not.toBeInTheDocument()
  })

  test('the field stays the same node while search opens and closes', async () => {
    const user = userEvent.setup()
    await open(LOADED)
    const field = await screen.findByRole('searchbox')

    await user.type(field, 'pric')
    await user.click(screen.getByRole('button', { name: testT('common:cancel') }))

    await waitFor(() => expect(field).toHaveValue(''))
    expect(screen.getByRole('searchbox')).toBe(field)
  })
})

/** A result's accessible name: the label, then the group's name. */
function resultName(row: SettingsRow): string {
  const group = shownRowsByGroup({ selectableLanguages: ['en', 'es'], isCustomerTypesOn: true }).find((entry) =>
    entry.rows.includes(row),
  )
  if (group === undefined) throw new Error(`no group for ${row.key}`)
  return `${testT(row.labelKey)}, ${testT(group.labelKey)}`
}

describe('the search results', () => {
  test('typing lists each matching row as a link to its page, with its group on a second line', async () => {
    const user = userEvent.setup()
    await open(LOADED)
    const row = rowOf('businessName')

    await user.type(await screen.findByRole('searchbox'), testT(row.labelKey).toUpperCase())

    const link = screen.getByRole('link', { name: resultName(row) })
    expect(link).toHaveAttribute('href', row.to)
    expect(within(link).getByText(testT(row.labelKey))).toBeInTheDocument()
    expect(within(link).getByText(resultName(row).slice(testT(row.labelKey).length + 2))).toBeInTheDocument()
  })

  test('while /business is held it lists the rows already shown', async () => {
    const user = userEvent.setup()
    await open({ business: 'held', pricing: 'held' })
    const row = rowOf('businessName')

    await user.type(await screen.findByRole('searchbox'), testT(row.labelKey))

    expect(screen.getByRole('link', { name: resultName(row) })).toBeInTheDocument()
  })

  test('a hidden row is never listed', async () => {
    const user = userEvent.setup()
    await open(LOADED)
    const hidden = rowOf('language')

    await user.type(await screen.findByRole('searchbox'), testT(hidden.labelKey))

    expect(within(screen.getByRole('main')).queryAllByRole('link')).toHaveLength(0)
  })

  test('emptying the field with Clear brings the card and the shortcuts back', async () => {
    const user = userEvent.setup()
    await open(LOADED)
    await user.type(await screen.findByRole('searchbox'), testT(rowOf('businessName').labelKey))
    expect(screen.queryByText(ME.business_name)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: testT('settings:search.clear') }))

    expect(await screen.findByText(ME.business_name)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: testT(SHORTCUTS[0].labelKey) })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: resultName(rowOf('businessName')) })).not.toBeInTheDocument()
  })
})

/** The heading slot: the one polite live region of the screen. It has no role, so it is found by that. */
function slot(): HTMLElement {
  const found = within(screen.getByRole('main')).getAllByText((_, element) => element?.getAttribute('aria-live') === 'polite')
  const [only, ...extra] = found
  if (only === undefined || extra.length > 0) throw new Error(`expected one polite live region, found ${found.length}`)
  return only
}

function listedLinks(): HTMLElement[] {
  return within(screen.getByRole('main')).queryAllByRole('link')
}

const ALL_ON = {
  business: { ...users(1), selectable_languages: ['en', 'es'] },
  pricing: { is_bulk_pricing: false, is_vip_customers: true },
}

describe('the heading slot', () => {
  test('on first render it is a polite live region, empty, and marked as taking no space', async () => {
    await open(LOADED)
    await screen.findByRole('searchbox')

    const heading = slot()

    expect(heading).toHaveAttribute('aria-live', 'polite')
    expect(heading).toBeEmptyDOMElement()
    expect(heading).toHaveClass('ajustes-inicio__encabezado--reposo')
  })

  test('typing removes the idle mark, and emptying the text puts it back', async () => {
    const user = userEvent.setup()
    await open(LOADED)
    const field = await screen.findByRole('searchbox')

    await user.type(field, 'er')
    expect(slot()).not.toHaveClass('ajustes-inicio__encabezado--reposo')
    await user.clear(field)

    expect(slot()).toHaveClass('ajustes-inicio__encabezado--reposo')
  })

  test('shows the plural count, equal to the number of listed results', async () => {
    const user = userEvent.setup()
    await open(ALL_ON)

    await user.type(await screen.findByRole('searchbox'), 'at')

    await waitFor(() => expect(slot()).not.toBeEmptyDOMElement())
    const count = listedLinks().length
    expect(count).toBeGreaterThan(1)
    expect(slot()).toHaveTextContent(testT('settings:search.results', { count }))
  })

  test('shows the singular count for one match', async () => {
    const user = userEvent.setup()
    await open(ALL_ON)

    await user.type(await screen.findByRole('searchbox'), testT(rowOf('businessName').labelKey))

    await waitFor(() => expect(slot()).toHaveTextContent(testT('settings:search.results', { count: 1 })))
    expect(listedLinks()).toHaveLength(1)
  })

  test('a row hidden by Customer types being off is not counted', async () => {
    const user = userEvent.setup()
    await open({ ...ALL_ON, pricing: { is_bulk_pricing: false, is_vip_customers: false } })

    await user.type(await screen.findByRole('searchbox'), 'er')

    await waitFor(() => expect(slot()).toHaveTextContent(testT('settings:search.results', { count: 1 })))
    expect(listedLinks()).toHaveLength(1)
    expect(screen.queryByRole('link', { name: resultName(rowOf('customerTypes')) })).not.toBeInTheDocument()
  })

  test('with Customer types on, the same text counts both rows', async () => {
    const user = userEvent.setup()
    await open(ALL_ON)

    await user.type(await screen.findByRole('searchbox'), 'er')

    await waitFor(() => expect(slot()).toHaveTextContent(testT('settings:search.results', { count: 2 })))
    expect(screen.getByRole('link', { name: resultName(rowOf('customerTypes')) })).toBeInTheDocument()
  })

  test('no match shows Nothing found, lists nothing and uses no icon or alert', async () => {
    const user = userEvent.setup()
    await open(LOADED)

    await user.type(await screen.findByRole('searchbox'), 'zzzz')

    await waitFor(() => expect(slot()).toHaveTextContent(testT('emptyStates:settingsNoMatch')))
    expect(slot()).toHaveTextContent(/^Nothing found$/)
    expect(listedLinks()).toHaveLength(0)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(slot().querySelector('svg')).toBeNull()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('while /business is held the rows are listed, the slot is empty with no digit and the area is busy', async () => {
    const user = userEvent.setup()
    await open({ business: 'held', pricing: 'held' })
    const row = rowOf('businessName')

    await user.type(await screen.findByRole('searchbox'), testT(row.labelKey))

    expect(screen.getByRole('link', { name: resultName(row) })).toBeInTheDocument()
    expect(slot().textContent).toBe('')
    expect(slot().textContent).not.toMatch(/\d/)
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
    expect(slot()).not.toHaveAttribute('aria-busy')
  })

  test('while a read is held and nothing matches, the slot and the area under it stay empty', async () => {
    const user = userEvent.setup()
    await open({ business: 'held', pricing: 'held' })

    await user.type(await screen.findByRole('searchbox'), 'zzzz')

    expect(slot().textContent).toBe('')
    expect(listedLinks()).toHaveLength(0)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  test('only /business answering does not fill the slot while /pricing-settings is held', async () => {
    const user = userEvent.setup()
    await open({ business: users(1), pricing: 'held' })

    await user.type(await screen.findByRole('searchbox'), 'zzzz')

    await waitFor(() => expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true'))
    expect(slot().textContent).toBe('')
  })

  test('the slot fills when /business fails with a 500, and shows the count of the rows on screen', async () => {
    const user = userEvent.setup()
    await open({ business: 'failed', pricing: { is_bulk_pricing: false, is_vip_customers: false } })

    await user.type(await screen.findByRole('searchbox'), testT(rowOf('businessName').labelKey))

    await waitFor(() => expect(slot()).toHaveTextContent(testT('settings:search.results', { count: 1 })))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('the slot fills with Nothing found when a read fails and nothing matches', async () => {
    const user = userEvent.setup()
    await open({ business: 'failed', pricing: { is_bulk_pricing: false, is_vip_customers: false } })

    await user.type(await screen.findByRole('searchbox'), 'zzzz')

    await waitFor(() => expect(slot()).toHaveTextContent(testT('emptyStates:settingsNoMatch')))
  })

  test('a held /business read: the slot is empty, then fills with the count once the read answers', async () => {
    const user = userEvent.setup()
    const gate = new Gate()
    await open({ business: gate, pricing: { is_bulk_pricing: false, is_vip_customers: false } })

    await user.type(await screen.findByRole('searchbox'), testT(rowOf('businessName').labelKey))

    expect(slot().textContent).toBe('')
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
    await act(async () => gate.release(users(1)))
    await waitFor(() => expect(slot()).toHaveTextContent(testT('settings:search.results', { count: 1 })))
    expect(listedLinks()).toHaveLength(1)
  })

  test('a held /business read that then fails with a 500 also fills the slot', async () => {
    const user = userEvent.setup()
    const gate = new Gate()
    await open({ business: gate, pricing: { is_bulk_pricing: false, is_vip_customers: false } })

    await user.type(await screen.findByRole('searchbox'), 'zzzz')

    expect(slot().textContent).toBe('')
    await act(async () => gate.release({ detail: 'boom' }, 500))
    await waitFor(() => expect(slot()).toHaveTextContent(testT('emptyStates:settingsNoMatch')))
  })

  test('the slot is the same node while empty and held, after it fills, and after the text is cleared', async () => {
    const user = userEvent.setup()
    const gate = new Gate()
    await open({ business: gate, pricing: { is_bulk_pricing: false, is_vip_customers: false } })
    const field = await screen.findByRole('searchbox')
    await user.type(field, 'er')
    const before = slot()
    expect(before).toBeEmptyDOMElement()

    await act(async () => gate.release({ ...users(1), selectable_languages: ['en'] }))
    await waitFor(() => expect(slot()).not.toBeEmptyDOMElement())

    expect(slot()).toBe(before)
    await user.clear(field)
    expect(slot()).toBe(before)
  })
})

describe('opening a page from Settings home', () => {
  test('Payment methods from its shortcut shows "‹ Settings", and tapping it lands on Settings home', async () => {
    const user = userEvent.setup()
    const router = await open({ business: users(1), pricing: { is_bulk_pricing: false, is_vip_customers: false } })
    const payment = SHORTCUTS.find((shortcut) => shortcut.row === 'paymentMethods')
    if (payment === undefined) throw new Error('no payment methods shortcut')

    await user.click(await screen.findByRole('link', { name: testT(payment.labelKey) }))
    expect(router.state.location.pathname).toBe(shortcutTarget(payment))
    await user.click(await screen.findByRole('button', { name: BACK_TO_SETTINGS }))

    expect(router.state.location.pathname).toBe(SETTINGS)
    expect(await screen.findByRole('heading', { level: 1, name: testT('settings:home.title') })).toBeInTheDocument()
  })

  test.each(SETTINGS_ROWS.map((row) => [row.key] as const))(
    'the %s row opens its page in one tap, and its way back returns to Settings home',
    async (key) => {
      const user = userEvent.setup()
      const router = await open({
        business: { ...users(1), selectable_languages: ['en', 'es'] },
        pricing: { is_bulk_pricing: false, is_vip_customers: true },
      })
      const row = rowOf(key)

      await user.click(await screen.findByRole('link', { name: nameOf(row) }))
      expect(router.state.location.pathname).toBe(row.to)
      await user.click(await screen.findByRole('button', { name: leaveButtonName(row) }))

      expect(router.state.location.pathname).toBe(SETTINGS)
      expect(await screen.findByRole('heading', { level: 1, name: testT('settings:home.title') })).toBeInTheDocument()
    },
    20_000,
  )
})
