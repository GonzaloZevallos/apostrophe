/**
 * `Shell` at the screen seam, under a memory *data* router: every screen of the registry is
 * mounted as a stub that only says its title, so what the shell draws is the registry's answer
 * for that screen's kind and place, and nothing else (no pathname, no history decides it).
 *
 * The bar is Inicio, Ventas, Clientes and Variedades; the rail is the first four, a
 * divider, Gastos and Análisis, and the Settings gear. "+ Nueva venta" is fixed,
 * apart from the tabs, and a root and a card show it. A card also shows the bar and a
 * "‹ parent" arrow; a form shows none of the three. jsdom lays nothing out, so each surface is checked through its markup and
 * `useViewport` is mocked per case for the viewport (its own test owns `matchMedia`).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider, useLocation, type RouteObject } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { FirstRunAnswer } from '../api/firstRun'
import type { Me } from '../api/me'
import { SHOWN_EN } from '../test/shownLanguage'
import { expectIconAndTextRule, iconAndTextProblems } from '../test/iconAndTextRule'
import { inAppState } from '../components/inAppState'
import { isInApp } from '../components/useBackOr'
import InAppLink from '../components/InAppLink'
import SettingsAvatar from '../components/SettingsAvatar'
import {
  ANALYSIS,
  CATALOG,
  CUSTOMER,
  CUSTOMERS,
  EXPENSES,
  EXPENSE_NEW,
  HOME,
  SALE,
  SALE_NEW,
  SALES,
  SCREENS,
  SETTINGS,
  SETTINGS_USERS,
  VARIETIES,
  VARIETY,
  VARIETY_PRICE_NEW,
  pathTo,
  type Screen,
} from '../routes'
import { chooseTheme } from '../theme'
import { describeNewSale } from '../copy/readers/newSaleDescription'
import { OTHER_RECORDS } from '../sales/otherRecords'
import Shell from './Shell'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

const BAR = ['Home', 'Sales', 'Customers', 'Products']
const PLUS_NAME = 'Vender'
const RAIL = ['Home', 'Sales', 'Customers', 'Products', 'Expenses', 'Analysis']

const viewport = vi.hoisted(() => ({ current: 'phone' as 'phone' | 'computer' }))

vi.mock('./useViewport', () => ({ useViewport: () => viewport.current }))

/** The tabs only, in the order they render: drops "New sale", the + (it has no text) and the Settings gear. */
function tabNames(nav: HTMLElement): string[] {
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent)
    .filter(
      (name): name is string =>
        name !== null && name !== '' && !name.startsWith('New sale') && name !== 'Settings',
    )
}

function Landed() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  return (
    <>
      <div>{`en ${location.pathname} inApp=${String(isInApp(location.state))}`}</div>
      <div>{`from ${String(from)}`}</div>
    </>
  )
}

/** A stand-in for Inicio: the real Settings avatar of its header and a teaser, an in-app link into a customer's card. */
function Teaser() {
  return (
    <>
      <SettingsAvatar />
      <InAppLink to={pathTo(CUSTOMER, { id: 3 })}>Collect from Ana</InAppLink>
    </>
  )
}

/** Every registered screen as a leaf; Inicio holds the teaser. */
function leaf(entry: Screen): RouteObject {
  const element =
    entry.id === 'home' ? (
      <Teaser />
    ) : (
      <Landed />
    )
  return { path: entry.path, element, handle: { screen: entry.id } }
}


/** What the stubbed `GET /first-run` answers; a failed read when it is `undefined`. */
function stubFirstRun(answer: FirstRunAnswer | 'pending' | undefined): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      if (!String(input).includes('/first-run')) return Promise.reject(new Error('unexpected fetch'))
      if (answer === 'pending') return new Promise<Response>(() => undefined)
      if (answer === undefined) return Promise.reject(new Error('network error'))
      return Promise.resolve(
        new Response(JSON.stringify(answer), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      )
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  chooseTheme('claro')
})

function renderShell(
  entries: string[],
  options: { computer?: boolean; index?: number; firstRun?: FirstRunAnswer | 'pending' } = {},
) {
  stubFirstRun(options.firstRun)
  viewport.current = options.computer === true ? 'computer' : 'phone'
  const router = createMemoryRouter(
    [{ element: <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>, children: [{ element: <Shell />, children: SCREENS.map(leaf) }] }],
    { initialEntries: entries, initialIndex: options.index ?? entries.length - 1 },
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, ...view }
}

function bar(container: HTMLElement): HTMLElement {
  return container.querySelector('.bar-inferior') as HTMLElement
}

function rail(container: HTMLElement): HTMLElement {
  return container.querySelector('.riel-lateral') as HTMLElement
}

/** "New sale" is in the rail and nowhere outside it (the rail is in the markup on a phone too). */
function expectNewSaleOnlyInRail(): void {
  const inRail = within(sideRail()).getByRole('link', { name: 'New sale' })
  expect(screen.getAllByRole('link', { name: /New sale/ })).toEqual([inRail])
}

/** The rail by its role: the first navigation, ahead of the bar. */
function sideRail(): HTMLElement {
  return screen.getAllByRole('navigation', { name: 'Navigation' })[0] as HTMLElement
}

/** The entries a surface marks as the current page. */
function current(nav: HTMLElement): string[] {
  return [...nav.querySelectorAll('[aria-current="page"]')].map((link) => link.textContent ?? '')
}

test('the bar is Inicio, Ventas, Clientes and Variedades, with no Stock', () => {
  const { container } = renderShell([HOME])

  expect(container.querySelectorAll('nav')).toHaveLength(2)
  expect(tabNames(bar(container))).toEqual(BAR)
  expect(within(bar(container)).queryByText('Stock')).not.toBeInTheDocument()
})

test('every bar tab draws an icon and a visible label', () => {
  const { container } = renderShell([HOME])

  const tabs = within(bar(container)).getAllByRole('link').filter((link) => link.getAttribute('aria-label') !== PLUS_NAME)
  expect(tabs).toHaveLength(4)
  for (const link of tabs) {
    expect(link.querySelector('svg')).not.toBeNull()
    expect(link.querySelector('span')?.textContent).not.toBe('')
  }
})

test('the bar has five slots in order: Home, Sales, the +, Customers, Products', () => {
  const { container } = renderShell([HOME])

  const names = within(bar(container))
    .getAllByRole('link')
    .map((link) => link.getAttribute('aria-label') ?? link.textContent)
  expect(names).toEqual(['Home', 'Sales', PLUS_NAME, 'Customers', 'Products'])
})

test('the rail is "New sale", four tabs, a divider, Gastos and Análisis, then the Settings gear', () => {
  const { container } = renderShell([HOME], { computer: true })

  const entries = [...rail(container).children].map((child) =>
    child.getAttribute('role') === 'separator' ? '---' : (child.textContent ?? ''),
  )
  expect(entries).toEqual([
    'apostrophe’',
    'New sale',
    'Home',
    'Sales',
    'Customers',
    'Products',
    '---',
    'Expenses',
    'Analysis',
    'Settings',
  ])
  expect(tabNames(rail(container))).toEqual(RAIL)
})

test('the + and the rail\'s "New sale" are apart from the tabs and go straight to the sale form', () => {
  renderShell([HOME])

  expect(screen.getAllByRole('link', { name: /New sale/ })).toHaveLength(1)
  for (const name of [PLUS_NAME, 'New sale']) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', SALE_NEW)
  }
})

test.each([
  ['the bar\'s +', PLUS_NAME, HOME],
  ['the bar\'s +', PLUS_NAME, SALES],
  ['the bar\'s +', PLUS_NAME, CUSTOMERS],
  ['the rail', 'New sale', HOME],
  ['the rail', 'New sale', SALES],
  ['the rail', 'New sale', CUSTOMERS],
])('"New sale" from %s on %s opens the form as an in-app entry, so Close goes back through history', async (_where, name, root) => {
  renderShell([root])

  await userEvent.click(screen.getByRole('link', { name }))

  expect(await screen.findByText(`en ${SALE_NEW} inApp=true`)).toBeInTheDocument()
  expect(screen.getByText(`from ${root}`)).toBeInTheDocument()
})

test.each([
  ['a root', HOME, true, true, false],
  ['a root: Análisis', ANALYSIS, true, true, false],
  // Gastos draws its own back in its title row (`backInTitleRow`), so the shell draws none.
  ['a card on the phone: Gastos', EXPENSES, true, true, false],
  ['a card: a sale', pathTo(SALE, { id: 7 }), true, true, true],
  ['a card: a customer', pathTo(CUSTOMER, { id: 3 }), true, true, true],
  // A variety's back names the loaded record, so it shows no arrow until its screen declares one.
  ['a card: a variety', pathTo(VARIETY, { id: 2 }), true, true, false],
  ['a card: Configuración', SETTINGS, true, true, true],
  ['a form: the sale', SALE_NEW, false, false, false],
  ['a form: a Configuración group', SETTINGS_USERS, false, false, false],
  ['a form: the expense', EXPENSE_NEW, false, false, false],
])(
  '%s: bar %s, the + %s, arrow %s, from the leaf screen\'s kind alone',
  (_kind, path, hasBar, hasButton, hasArrow) => {
    const { container } = renderShell([path])

    expect(container.querySelector('.bar-inferior') !== null).toBe(hasBar)
    expect(screen.queryByRole('link', { name: PLUS_NAME }) !== null).toBe(hasButton)
    expect(screen.queryAllByRole('link', { name: PLUS_NAME }).length).toBeLessThanOrEqual(1)
    expect(screen.queryAllByRole('button', { name: /^‹ / }).length > 0).toBe(hasArrow)
    expect(container.querySelector('.riel-lateral')).not.toBeNull()
  },
)

test.each([
  ['a root', HOME, true],
  ['a card: a sale', pathTo(SALE, { id: 7 }), true],
  ['a card: a customer, the detail pane of Clientes', pathTo(CUSTOMER, { id: 3 }), true],
  ['a card: a variety, the detail pane of Variedades', pathTo(VARIETY, { id: 2 }), true],
  ['a root: Clientes', CUSTOMERS, true],
  ['a root: Variedades', VARIETIES, true],
  ['a root on a computer: Gastos', EXPENSES, true],
  ['a card: Configuración', SETTINGS, true],
  ['a form: the sale', SALE_NEW, false],
])('%s: the rail shows "New sale" %s, by the screen\'s kind alone', (_kind, path, inRail) => {
  const { container } = renderShell([path], { computer: true })

  expect(within(rail(container)).queryAllByRole('link', { name: /New sale/ }).length > 0).toBe(inRail)
})

test('a form: the sale, at computer width, draws no "+ New sale" and no bar +', () => {
  renderShell([SALE_NEW], { computer: true })

  expect(screen.queryAllByRole('link', { name: PLUS_NAME })).toEqual([])
  expect(screen.queryAllByRole('link', { name: /New sale/ })).toEqual([])
})

// The chrome rule by what the seller can find: "+ Nueva venta" on a tab root and on a card, a
// "‹ parent" arrow on a card, neither on a form. Controls are found by role and accessible name.
test.each([
  ['Home', HOME],
  ['Products', VARIETIES],
])('a root (%s) shows the "+ Nueva venta" control and no arrow', (_name, path) => {
  renderShell([path])

  expect(screen.getAllByRole('link', { name: /New sale/ }).length).toBeGreaterThan(0)
  expect(screen.getByRole('link', { name: PLUS_NAME })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
})

test.each([
  ['the catalog on a phone', CATALOG, false, '‹ Products'],
  ['the catalog on a computer', CATALOG, true, '‹ Products'],
])('a card (%s) shows its "‹ parent" arrow; it has the bar\'s + and the rail\'s "New sale"', (_name, path, computer, arrow) => {
  renderShell([path], { computer })

  expect(screen.getByRole('button', { name: arrow })).toBeInTheDocument()
  expectNewSaleOnlyInRail()
  // The bar stays in the markup on a computer (CSS hides it); the + is the phone's entry.
  expect(screen.getByRole('link', { name: PLUS_NAME })).toBeInTheDocument()
})

// A variety's back names the loaded record, so the shell shows no arrow for it until its screen
// declares one (never a bare '‹' or the registry's 'Product'); it shows the bar's + all the same.
test('a card that is a variety on a phone shows no arrow before its screen declares one, and has the bar\'s +', () => {
  renderShell([pathTo(VARIETY, { id: 2 })])

  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
  expectNewSaleOnlyInRail()
  expect(screen.getByRole('link', { name: PLUS_NAME })).toBeInTheDocument()
})

test.each([
  ['phone', false],
  ['computer', true],
])('the price form (a form) on a %s shows neither the bar, an arrow nor "+ Nueva venta"', (_name, computer) => {
  const { container } = renderShell([pathTo(VARIETY_PRICE_NEW, { id: 2 })], { computer })

  expect(container.querySelector('.bar-inferior')).toBeNull()
  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /New sale/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: PLUS_NAME })).not.toBeInTheDocument()
})

test('the price form on a computer draws no side rail, and on a phone the rail stays in the markup', () => {
  const computer = renderShell([pathTo(VARIETY_PRICE_NEW, { id: 2 })], { computer: true })
  expect(computer.container.querySelector('.riel-lateral')).toBeNull()
  computer.unmount()

  // The rail is hidden by CSS on a phone; every other form still renders it, so only the
  // price modal's route drops it.
  const other = renderShell([EXPENSE_NEW], { computer: true })
  expect(other.container.querySelector('.riel-lateral')).not.toBeNull()
})

test('on a phone a detail pane has the bar\'s + and no "New sale" link outside the rail', () => {
  renderShell([pathTo(VARIETY, { id: 2 })])

  expectNewSaleOnlyInRail()
  expect(screen.getAllByRole('link', { name: PLUS_NAME })).toHaveLength(1)
})

test.each([
  [HOME, 'Home', 'Home'],
  [SALES, 'Sales', 'Sales'],
  [CUSTOMERS, 'Customers', 'Customers'],
  [VARIETIES, 'Products', 'Products'],
  [pathTo(SALE, { id: 7 }), 'Sales', 'Sales'],
  [pathTo(CUSTOMER, { id: 3 }), 'Customers', 'Customers'],
  [pathTo(VARIETY, { id: 2 }), 'Products', 'Products'],
])('on %s each surface marks %s alone, with aria-current', (path, barEntry, railEntry) => {
  const { container } = renderShell([path])

  expect(current(bar(container))).toEqual([barEntry])
  expect(current(rail(container))).toEqual([railEntry])
})

test.each([
  [EXPENSES, 'Expenses'],
  [ANALYSIS, 'Analysis'],
])('on %s the phone marks Home and a computer marks its own entry, %s', (path, railEntry) => {
  const { container } = renderShell([path])

  expect(current(bar(container))).toEqual(['Home'])
  expect(current(rail(container))).toEqual([railEntry])
})

test.each([SETTINGS, SETTINGS_USERS])('%s marks the Settings gear on a computer', (path) => {
  const { container } = renderShell([path], { computer: true })

  const gear = within(rail(container)).getByRole('link', { name: 'Settings' })
  expect(gear).toHaveAttribute('aria-current', 'page')
  expect(gear.className).toMatch(/--activo/)
  expect(current(rail(container))).toEqual(['Settings'])
})

test('Configuración marks Home on the phone bar', () => {
  const { container } = renderShell([SETTINGS])

  expect(current(bar(container))).toEqual(['Home'])
})

test('the Settings gear is marked on no other screen', () => {
  const { container } = renderShell([HOME], { computer: true })

  const gear = within(rail(container)).getByRole('link', { name: 'Settings' })
  expect(gear).not.toHaveAttribute('aria-current')
  expect(gear.className).not.toMatch(/--activo/)
})

test('a customer card marks Clientes however it was reached: from Inicio, after a reload, from a saved link', async () => {
  const user = userEvent.setup()
  const card = pathTo(CUSTOMER, { id: 3 })
  const fromHome = renderShell([HOME])
  await user.click(screen.getByRole('link', { name: 'Collect from Ana' }))
  expect(fromHome.router.state.location.pathname).toBe(card)
  expect(current(bar(fromHome.container))).toEqual(['Customers'])
  expect(current(rail(fromHome.container))).toEqual(['Customers'])
  fromHome.unmount()

  // A reload keeps the entry but loses nothing the mark reads: only the leaf screen.
  const reloaded = renderShell([card])
  expect(current(bar(reloaded.container))).toEqual(['Customers'])
  reloaded.unmount()

  // A saved link opens with a history that holds something unrelated before it.
  const saved = renderShell([SALES, card], { index: 1 })
  expect(current(bar(saved.container))).toEqual(['Customers'])
})

test('the active mark is more than color: aria-current, a distinct class and nothing on the rest', () => {
  renderShell([HOME])

  for (const link of screen.getAllByRole('link', { name: 'Home' })) {
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(link.className).toMatch(/--activo/)
  }
  for (const link of screen.getAllByRole('link', { name: 'Customers' })) {
    expect(link).not.toHaveAttribute('aria-current')
    expect(link.className).not.toMatch(/--activo/)
  }
})

test('the Settings gear is the one link named Settings, in the sidebar, and opens Configuración carrying inApp, one tap from Inicio', async () => {
  const { container } = renderShell([HOME], { computer: true })

  const gears = screen.getAllByRole('link', { name: 'Settings' })
  expect(gears).toHaveLength(1)
  const gear = within(rail(container)).getByRole('link', { name: 'Settings' })
  expect(gears[0]).toBe(gear)
  expect(gear).toHaveAttribute('href', SETTINGS)
  expect(gear).toHaveTextContent('Settings')
  expect(gear.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(rail(container).lastElementChild).toBe(gear)
  await userEvent.click(gear)

  expect(screen.getByText(`en ${SETTINGS} inApp=true`)).toBeInTheDocument()
})

test('the sidebar draws neither the business name nor its initials', () => {
  const { container } = renderShell([HOME], { computer: true })

  expect(within(rail(container)).queryByText('La Huerta')).not.toBeInTheDocument()
  expect(within(rail(container)).queryByText('LH')).not.toBeInTheDocument()
})

test('the phone reaches Configuración in one tap: the Settings avatar in the header', async () => {
  renderShell([HOME])

  // jsdom draws no CSS, so the sidebar's gear is in the DOM too (the stylesheet hides it on a phone).
  const avatar = screen.getAllByRole('link', { name: 'Settings' }).find((link) => link.closest('nav') === null)
  await userEvent.click(avatar as HTMLElement)

  expect(screen.getByText(`en ${SETTINGS} inApp=true`)).toBeInTheDocument()
})

test('a computer draws no Settings avatar: its way to Configuración is the sidebar gear', () => {
  const { container } = renderShell([HOME], { computer: true })

  expect(screen.getAllByRole('link', { name: 'Settings' })).toEqual([
    within(rail(container)).getByRole('link', { name: 'Settings' }),
  ])
})

test('Inicio\'s teaser opens the card with inApp state; the card reads "‹ Customers" and Back lands on Inicio', async () => {
  const user = userEvent.setup()
  const { router } = renderShell([HOME])

  await user.click(screen.getByRole('link', { name: 'Collect from Ana' }))
  expect(router.state.location.state).toEqual(inAppState({ pathname: HOME }))
  await user.click(screen.getByRole('button', { name: '‹ Customers' }))

  expect(router.state.location.pathname).toBe(HOME)
})

test('a card opened from Clientes reads "‹ Customers" and Back lands on Clientes', async () => {
  const user = userEvent.setup()
  const { router } = renderShell([CUSTOMERS])
  await act(() => router.navigate(pathTo(CUSTOMER, { id: 3 }), { state: inAppState({ pathname: HOME }) }))

  await user.click(screen.getByRole('button', { name: '‹ Customers' }))

  expect(router.state.location.pathname).toBe(CUSTOMERS)
})

test('a card opened directly reads "‹ Customers" and Back goes to Clientes, replacing the entry', async () => {
  const user = userEvent.setup()
  const { router } = renderShell([SALES, pathTo(CUSTOMER, { id: 3 })], { index: 1 })

  await user.click(screen.getByRole('button', { name: '‹ Customers' }))

  expect(router.state.location.pathname).toBe(CUSTOMERS)
  expect(router.state.historyAction).toBe('REPLACE')
})

test('a sale reads "‹ Sales"; a variety, whose word is the record\'s, shows no back until declared', () => {
  const sale = renderShell([pathTo(SALE, { id: 7 })])
  expect(screen.getByRole('button', { name: '‹ Sales' })).toBeInTheDocument()
  sale.unmount()

  renderShell([pathTo(VARIETY, { id: 2 })])
  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
})

test('Configuración\'s list opened directly reads "‹ Home" on the phone and on a computer', () => {
  const phone = renderShell([SETTINGS])
  expect(screen.getByRole('button', { name: '‹ Home' })).toBeInTheDocument()
  phone.unmount()

  renderShell([SETTINGS], { computer: true })
  expect(screen.getByRole('button', { name: '‹ Home' })).toBeInTheDocument()
})

test('the shell draws no back arrow for Gastos on the phone (its title row draws it) nor on a computer', () => {
  const phone = renderShell([EXPENSES])
  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
  phone.unmount()

  renderShell([EXPENSES], { computer: true })
  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
})

test('a root has no arrow', () => {
  renderShell([CUSTOMERS])
  expect(screen.queryByRole('button', { name: /^‹ / })).not.toBeInTheDocument()
})

test('the bar is a menu of icon + text tabs, none sharing an icon (icon and text rule)', () => {
  const { container } = renderShell([HOME])

  expect(bar(container)).toHaveAttribute('data-menu')
  // The + is the one icon-only entry (no visible text by design, named "Vender"): it is not a tab,
  // so the rule runs on the four tabs, and the + is checked for its name and icon below.
  const tabsOnly = bar(container).cloneNode(true) as HTMLElement
  tabsOnly.querySelector(`[aria-label="${PLUS_NAME}"]`)?.remove()
  expectIconAndTextRule(tabsOnly)
  const plus = within(bar(container)).getByRole('link', { name: PLUS_NAME })
  expect(plus.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('the rail is a menu too, and no two of its entries share an icon', () => {
  const { container } = renderShell([HOME], { computer: true })

  expect(rail(container)).toHaveAttribute('data-menu')
  // Every entry draws its icon, Gastos, Análisis and the Settings gear included.
  expect(iconAndTextProblems(rail(container))).toEqual([])
})

test('a bar that repeats an icon is rejected by the rule', () => {
  const { container } = render(
    <nav data-menu>
      <a href="/a">
        <svg aria-hidden="true">
          <path d="M1 1" />
        </svg>
        <span>Uno</span>
      </a>
      <a href="/b">
        <svg aria-hidden="true">
          <path d="M1 1" />
        </svg>
        <span>Dos</span>
      </a>
    </nav>,
  )
  expect(iconAndTextProblems(container)).toEqual([expect.stringContaining('shares its icon with "Uno"')])
})

const MISSING_LINE = 'Add a price to a product so you can sell'

function checklist(pricedDone: boolean): FirstRunAnswer {
  return {
    kind: 'checklist',
    checklist: [
      { step: 'priced_variety', required: true, done: pricedDone },
      { step: 'stock_entry', required: true, done: false },
      { step: 'published', required: false, done: false },
      { step: 'second_user', required: false, done: false },
    ],
    import_notice: false,
    nothing_qualifies: true,
  }
}

for (const theme of ['claro', 'oscuro'] as const) {
  test(`computer: while the checklist shows with no priced variety, the rail's "New sale" stays a link and says what is missing (${theme})`, async () => {
    chooseTheme(theme)
    renderShell([HOME], { computer: true, firstRun: checklist(false) })

    const lines = await screen.findAllByText(MISSING_LINE)
    expect(lines.length).toBeGreaterThan(0)
    const links = screen.getAllByRole('link', { name: /New sale/ })
    expect(links).toHaveLength(1)
    for (const link of links) expect(link).toHaveAttribute('href', SALE_NEW)
    for (const link of links) {
      const describedBy = link.getAttribute('aria-describedby')
      expect(describedBy === null ? null : document.getElementById(describedBy)?.textContent).toBe(MISSING_LINE)
    }
  })

  test(`computer: a card says it too, the rail's "New sale" tied to the line (${theme})`, async () => {
    chooseTheme(theme)
    renderShell([pathTo(VARIETY, { id: 2 })], { computer: true, firstRun: checklist(false) })

    const line = await within(sideRail()).findByText(MISSING_LINE)
    const link = within(sideRail()).getByRole('link', { name: 'New sale' })
    expect(line.id).not.toBe('')
    expect(link).toHaveAttribute('aria-describedby', line.id)
  })

  test(`phone: no missing line and no /first-run request, the + says nothing of it (${theme})`, async () => {
    chooseTheme(theme)
    renderShell([HOME], { firstRun: checklist(false) })

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText(MISSING_LINE)).not.toBeInTheDocument()
    expect(vi.mocked(fetch)).not.toHaveBeenCalled()
  })
}

test.each([
  ['the priced-variety step is done', checklist(true)],
  ['the first-run slot is something else', { ...checklist(false), kind: 'start_varieties' as const, checklist: [] }],
  ['no first-run element shows', { ...checklist(false), kind: 'none' as const, checklist: [] }],
])('no missing line when %s', async (_name, answer) => {
  renderShell([HOME], { computer: true, firstRun: answer })

  await act(async () => {
    await Promise.resolve()
  })
  await screen.findAllByRole('link', { name: /New sale/ })
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.queryByText(MISSING_LINE)).not.toBeInTheDocument()
})

test.each([
  ['pending', 'pending' as const],
  ['failed', undefined],
])('while /first-run is %s, the rail\'s "New sale" draws normally, with no line', async (_name, firstRun) => {
  renderShell([HOME], { computer: true, firstRun })

  const links = screen.getAllByRole('link', { name: /New sale/ })
  expect(links).toHaveLength(1)
  for (const link of links) expect(link).not.toHaveAttribute('aria-describedby')
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.queryByText(MISSING_LINE)).not.toBeInTheDocument()
})

test('a form shows no "New sale", so it asks nothing of /first-run', async () => {
  renderShell([SALE_NEW], { firstRun: checklist(false) })

  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.queryByText(MISSING_LINE)).not.toBeInTheDocument()
  expect(vi.mocked(fetch)).not.toHaveBeenCalled()
})

// The bar's +: a link to a blank New sale (GH-727), never a tab, on every screen that shows the bar.
test('the + is a link named "Vender" to New sale, opens a dialog and is described by describeNewSale(OTHER_RECORDS)', () => {
  const { container } = renderShell([HOME])

  const plus = within(bar(container)).getByRole('link', { name: PLUS_NAME })
  expect(plus).toHaveAttribute('href', SALE_NEW)
  expect(plus).toHaveAttribute('aria-haspopup', 'dialog')
  expect(plus).not.toHaveAttribute('aria-current')
  expect(plus).toHaveTextContent('')
  expect(plus.querySelector('svg')).not.toBeNull()
  const description = describeNewSale(OTHER_RECORDS)
  expect(description).not.toBeNull()
  expect(plus).toHaveAccessibleDescription(description ?? '')
  const describedBy = plus.getAttribute('aria-describedby')
  expect(describedBy === null ? null : document.getElementById(describedBy)?.textContent).toBe(description)
})

test.each([
  ['a root', HOME],
  ['Analysis', ANALYSIS],
  ['Expenses', EXPENSES],
  ['a card: a sale', pathTo(SALE, { id: 7 }), ],
  ['a card: a customer', pathTo(CUSTOMER, { id: 3 })],
])('%s: the bar has exactly four tabs and the +, never marked, and nothing floats above it', (_kind, path) => {
  const { container } = renderShell([path])

  expect(within(bar(container)).getAllByRole('link')).toHaveLength(5)
  expect(tabNames(bar(container))).toEqual(BAR)
  expect(current(bar(container)).filter((name) => name === '')).toEqual([])
  expect(within(bar(container)).getByRole('link', { name: PLUS_NAME })).not.toHaveAttribute('aria-current')
  expect(screen.queryByText(MISSING_LINE)).not.toBeInTheDocument()
})

test('a form shows no bar and so no +', () => {
  const { container } = renderShell([SALE_NEW])

  expect(container.querySelector('.bar-inferior')).toBeNull()
  expect(screen.queryByRole('link', { name: PLUS_NAME })).not.toBeInTheDocument()
})

test('the + never gets aria-current whichever tab is marked', () => {
  const { container } = renderShell([VARIETIES])

  expect(current(bar(container))).toEqual(['Products'])
  expect(screen.getByRole('link', { name: PLUS_NAME })).not.toHaveAttribute('aria-current')
})

class FakeVisualViewport extends EventTarget {
  offsetTop = 0
  height = 800
  scale = 1
}

test('the shell follows the keyboard without pinning the page: the flag shows, html--formulario-fijo does not', () => {
  const fake = new FakeVisualViewport()
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: fake })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
  try {
    const { container } = renderShell([CUSTOMERS])
    const layout = container.querySelector('.disposicion') as HTMLElement
    expect(layout).not.toHaveAttribute('data-teclado')
    expect(document.documentElement.classList.contains('html--formulario-fijo')).toBe(false)

    act(() => {
      fake.height = 450
      fake.dispatchEvent(new Event('resize'))
    })
    expect(layout).toHaveAttribute('data-teclado', 'abierto')
    expect(document.documentElement.classList.contains('html--formulario-fijo')).toBe(false)

    act(() => {
      fake.height = 800
      fake.dispatchEvent(new Event('resize'))
    })
    expect(layout).not.toHaveAttribute('data-teclado')
  } finally {
    Reflect.deleteProperty(window, 'visualViewport')
  }
})

test('a computer layout never reads the keyboard', () => {
  const fake = new FakeVisualViewport()
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: fake })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
  try {
    const { container } = renderShell([CUSTOMERS], { computer: true })
    act(() => {
      fake.height = 450
      fake.dispatchEvent(new Event('resize'))
    })
    expect(container.querySelector('.disposicion')).not.toHaveAttribute('data-teclado')
  } finally {
    Reflect.deleteProperty(window, 'visualViewport')
  }
})

test('the computer rail opens with the lockup named "apostrophe", above "New sale"', () => {
  const { container } = renderShell([HOME], { computer: true })

  const nav = within(rail(container))
  const lockup = nav.getByRole('img', { name: 'apostrophe' })
  expect(lockup).toHaveTextContent('apostrophe’')
  expect(rail(container).firstElementChild).toBe(lockup)
  expect(nav.getByRole('link', { name: 'New sale' })).toBeInTheDocument()
})

test('the bottom bar carries no brand', () => {
  const { container } = renderShell([HOME])

  expect(within(bar(container)).queryByRole('img', { name: 'apostrophe' })).not.toBeInTheDocument()
})
