/**
 * `Settings`, the list of groups, mounted through the real route table (`router.routes`)
 * under a memory router, so the test also proves what `router.tsx` registers: which chrome
 * the list and a group get, and which groups exist. `useViewport` is mocked per case since
 * jsdom lays nothing out: the list's back arrow reads the viewport. On a computer the list is
 * `SettingsLayout`'s column (`SettingsNav`); the phone home is covered by `SettingsHome.test.tsx`.
 */

import { HOME, SALES, SETTINGS, SETTINGS_ACCOUNT, SETTINGS_APPEARANCE, SETTINGS_BUSINESS, SETTINGS_CATALOG_MESSAGE, SETTINGS_INTEGRATIONS, SETTINGS_PAYMENTS, SETTINGS_PRICES, SETTINGS_USERS } from '../../routes'
import { inAppState } from '../../components/inAppState'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { queryClient } from '../../queryClient'
import { router as appRouter } from '../../router'
import { testT } from '../../i18n/testing'
import { SETTINGS_ROWS } from './settingsRows'

const GROUPS = [
  ['Business', SETTINGS_BUSINESS],
  ['Users', SETTINGS_USERS],
  ['Prices', SETTINGS_PRICES],
  ['Payments and expenses', SETTINGS_PAYMENTS],
  ['Integrations', SETTINGS_INTEGRATIONS],
  ['Catalog message', SETTINGS_CATALOG_MESSAGE],
  ['Appearance', SETTINGS_APPEARANCE],
  ['Your account', SETTINGS_ACCOUNT],
] as const

const viewport = vi.hoisted(() => ({ current: 'phone' as 'phone' | 'computer' }))

vi.mock('../../shell/useViewport', () => ({ useViewport: () => viewport.current }))

function stubComputer(isComputer: boolean) {
  viewport.current = isComputer ? 'computer' : 'phone'
}

function renderApp(entries: string[], index?: number) {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }
  const answered = json(ME)
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const path = String(input)
      // The computer's list column reads the business and the pricing switches beside `me`.
      const computer = viewport.current === 'computer'
      if (computer && path.endsWith('/business')) return Promise.resolve(json({ users: [], selectable_languages: ['en', 'es'] }))
      if (computer && path.endsWith('/pricing-settings')) return Promise.resolve(json({ is_vip_customers: true, is_bulk_pricing: true }))
      return Promise.resolve(computer ? json(ME) : answered)
    }),
  )
  const router = createMemoryRouter(appRouter.routes, {
    initialEntries: entries,
    initialIndex: index ?? entries.length - 1,
  })
  const view = render(
    <QueryClientProvider client={queryClient}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  return { router, ...view }
}

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
})

test('on a computer /settings shows the prompt beside the list, whose rows are the registry\'s', async () => {
  stubComputer(true)
  renderApp([SETTINGS])

  expect(await screen.findByText('Choose a setting')).toBeInTheDocument()
  const rows = await screen.findAllByRole('link', { name: new RegExp(`^${testT(SETTINGS_ROWS[0]?.labelKey ?? 'common:settings')}`) })
  expect(rows.length).toBeGreaterThan(0)
  expect(screen.queryByRole('navigation', { name: 'Settings' })).not.toBeInTheDocument()
})

test('shows the bar with its + (Vender), and "New sale" in the rail alone', async () => {
  stubComputer(false)
  const { container } = renderApp([SETTINGS])

  await screen.findByRole('heading', { level: 1, name: 'Settings' })

  expect(container.querySelector('.bar-inferior')).not.toBeNull()
  expect(screen.getByRole('link', { name: 'Vender' })).toBeInTheDocument()
  // The rail is in the markup on a phone too (CSS hides it): it is the first navigation.
  const [rail] = screen.getAllByRole('navigation', { name: 'Navigation' })
  expect(screen.getAllByRole('link', { name: /New sale/ })).toEqual([within(rail as HTMLElement).getByRole('link', { name: 'New sale' })])
})

test('a group route shows no bar and no + (Vender)', async () => {
  stubComputer(false)
  const { container } = renderApp([SETTINGS_BUSINESS])

  await screen.findByRole('button', { name: 'Close' })

  expect(container.querySelector('.bar-inferior')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Vender' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /New sale/ })).not.toBeInTheDocument()
})

test.each(SETTINGS_ROWS.filter((row) => row.isShown({ selectableLanguages: ['en', 'es'], isCustomerTypesOn: true })))(
  'the $key row opens its page, marking the entry as in-app and as entered from Settings',
  async (row) => {
    stubComputer(true)
    const user = userEvent.setup()
    const { router } = renderApp([SETTINGS])

    await user.click(await screen.findByRole('link', { name: `${testT(row.labelKey)} ${testT(row.descriptionKey)}` }))

    expect(router.state.location.pathname).toBe(row.to)
    expect(router.state.location.state).toEqual(inAppState({ pathname: SETTINGS }, { enteredFrom: 'settings' }))
  },
)

test('every group route exists and closes with "Close"', async () => {
  stubComputer(false)
  for (const [, path] of GROUPS) {
    const { unmount } = renderApp([path])
    expect(await screen.findByRole('button', { name: 'Close' })).toBeInTheDocument()
    unmount()
  }
})

test('opened from Home (the avatar), back returns to Home', async () => {
  stubComputer(false)
  const user = userEvent.setup()
  const { router } = renderApp([HOME])
  await act(() => router.navigate(SETTINGS, { state: inAppState({ pathname: HOME }) }))

  await user.click(await screen.findByRole('button', { name: /^‹ / }))

  expect(router.state.location.pathname).toBe(HOME)
  expect(router.state.historyAction).toBe('POP')
})

test('reached directly on a computer, back says "‹ Home" and goes to Inicio', async () => {
  stubComputer(true)
  const user = userEvent.setup()
  const { router } = renderApp(['/otro', SETTINGS], 1)

  await user.click(await screen.findByRole('button', { name: '‹ Home' }))

  expect(router.state.location.pathname).toBe(HOME)
})

test('reached by an in-app link, back goes back in history', async () => {
  stubComputer(false)
  const user = userEvent.setup()
  const { router } = renderApp([SALES])
  await act(() => router.navigate(SETTINGS, { state: inAppState({ pathname: SALES }) }))

  await user.click(await screen.findByRole('button', { name: '‹ Home' }))

  expect(router.state.location.pathname).toBe(SALES)
})

test("opened with no in-app state, back from Settings' list goes to Home", async () => {
  stubComputer(false)
  const user = userEvent.setup()
  const { router } = renderApp([SETTINGS])

  await user.click(await screen.findByRole('button', { name: '‹ Home' }))

  expect(router.state.location.pathname).toBe(HOME)
  expect(await screen.findByRole('group', { name: 'Home view' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Settings' })).not.toBeInTheDocument()
})

test("opened with no in-app state, Close from a group goes to Settings' list", async () => {
  stubComputer(true)
  const user = userEvent.setup()
  const { router } = renderApp([SETTINGS_ACCOUNT])

  await user.click(await screen.findByRole('button', { name: 'Close' }))

  expect(router.state.location.pathname).toBe(SETTINGS)
  expect(await screen.findByText('Choose a setting')).toBeInTheDocument()
})
