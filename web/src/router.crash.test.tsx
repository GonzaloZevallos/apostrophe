/**
 * Every route of the singleton `router` shows the crash card when what it draws throws, and no
 * dead pane stays behind it. Real screen and layout modules are mocked to throw on demand, so the
 * app under test is the shipped route table under `<App />`.
 */

import { act, render, screen } from '@testing-library/react'
import { isValidElement, type ReactNode } from 'react'
import type { RouteObject } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest'
import App from './App'
import CrashScreen from './components/CrashScreen'
import { queryClient } from './queryClient'
import { router } from './router'
import css from './styles/app.css?raw'
import {
  ANALYSIS,
  CUSTOMERS,
  CUSTOMER_NEW,
  CUSTOMER_PAYMENT,
  EXPENSES,
  HOME,
  LOGIN,
  ONBOARDING,
  SETTINGS,
  STOCK_ENTRY_NEW,
  VARIETIES,
  VARIETY_NEW,
  VARIETY_PRICE_NEW,
  pathTo,
  type Viewport,
} from './routes'
import { stubViewport } from './test-viewport'
import { aProduct } from './test/products'

const crash = vi.hoisted(() => {
  const throwing = new Set<string>()
  /** What a mocked module throws, so a test can prove the card shows none of it. */
  const message = 'thrown-by-a-mocked-module'
  return {
    message,
    throwing,
    /** `component`, throwing while it draws for as long as `name` is in `throwing`. */
    on<Props>(name: string, component: (props: Props) => ReactNode) {
      return (props: Props) => {
        if (throwing.has(name)) throw new Error(message)
        return component(props)
      }
    },
  }
})

vi.mock('./screens/Gastos', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/Gastos')>()
  return { ...original, default: crash.on('Gastos', original.default) }
})
vi.mock('./screens/Analisis', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/Analisis')>()
  return { ...original, default: crash.on('Analisis', original.default) }
})
vi.mock('./screens/Inicio', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/Inicio')>()
  return { ...original, default: crash.on('Inicio', original.default) }
})
vi.mock('./screens/Entrar', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/Entrar')>()
  return { ...original, default: crash.on('Entrar', original.default) }
})
vi.mock('./screens/inicio/HomeLayout', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/inicio/HomeLayout')>()
  return { ...original, default: crash.on('HomeLayout', original.default) }
})
vi.mock('./screens/settings/SettingsLayout', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/settings/SettingsLayout')>()
  return { ...original, default: crash.on('SettingsLayout', original.default) }
})
vi.mock('./screens/varieties/VarietiesLayout', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/varieties/VarietiesLayout')>()
  return { ...original, default: crash.on('VarietiesLayout', original.default) }
})
vi.mock('./screens/clientes/ClientesLayout', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/clientes/ClientesLayout')>()
  return { ...original, default: crash.on('ClientesLayout', original.default) }
})
vi.mock('./shell/Shell', async (importOriginal) => {
  const original = await importOriginal<typeof import('./shell/Shell')>()
  return { ...original, default: crash.on('Shell', original.default) }
})
vi.mock('./shell/GatedLayout', async (importOriginal) => {
  const original = await importOriginal<typeof import('./shell/GatedLayout')>()
  return { ...original, default: crash.on('GatedLayout', original.default) }
})
vi.mock('./Root', async (importOriginal) => {
  const original = await importOriginal<typeof import('./Root')>()
  return { ...original, default: crash.on('Root', original.default) }
})
vi.mock('./screens/onboarding/OnboardingLayout', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/onboarding/OnboardingLayout')>()
  return { ...original, default: crash.on('OnboardingLayout', original.default) }
})
vi.mock('./screens/varieties/VarietyNew', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/varieties/VarietyNew')>()
  return { ...original, default: crash.on('VarietyNew', original.default) }
})
vi.mock('./screens/clientes/ClienteForm', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/clientes/ClienteForm')>()
  return { ...original, default: crash.on('ClienteForm', original.default) }
})
vi.mock('./screens/EntradaStock', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/EntradaStock')>()
  return { ...original, default: crash.on('EntradaStock', original.default) }
})
vi.mock('./screens/varieties/PriceNew', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/varieties/PriceNew')>()
  return { ...original, default: crash.on('PriceNew', original.default) }
})
vi.mock('./screens/clientes/CobroRoute', async (importOriginal) => {
  const original = await importOriginal<typeof import('./screens/clientes/CobroRoute')>()
  return { ...original, default: crash.on('CobroRoute', original.default) }
})

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

/** Answers the reads in `answers` and `/auth/me`; every other read stays pending. */
function answering(answers: Record<string, unknown> = {}) {
  const table: Record<string, unknown> = { '/auth/me': ME, ...answers }
  return vi.fn((input: RequestInfo | URL) => {
    const path = String(input)
    return path in table ? Promise.resolve(json(table[path])) : new Promise<Response>(() => undefined)
  })
}

/** Draws the app at `address`, with the module `name` throwing. */
async function openCrashing(name: string, address: string, viewport: Viewport, answers?: Record<string, unknown>) {
  crash.throwing.add(name)
  stubViewport(viewport)
  vi.stubGlobal('fetch', answering(answers))
  await act(() => router.navigate(address))
  render(<App />)
}

/** React and the router log every caught error; these tests throw on purpose. */
function silenceCaughtErrors(): void {
  let log: MockInstance
  beforeEach(() => {
    log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(async () => {
    crash.throwing.clear()
    vi.unstubAllGlobals()
    queryClient.clear()
    await act(() => router.navigate(HOME))
    log.mockRestore()
  })
}

/** The page says the crash sentence once, and neither the error nor the router's default page. */
async function expectTheCard(): Promise<HTMLElement> {
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(/^Something went wrong\.$/)
  expect(screen.getAllByRole('alert')).toHaveLength(1)
  expect(screen.getAllByText('Something went wrong.')).toHaveLength(1)
  expect(document.body).not.toHaveTextContent(crash.message)
  expect(document.body).not.toHaveTextContent('Unexpected Application Error')
  return alert
}


/** The routes of `routes` that draw something and would not draw the crash card if they threw. */
function crashProblems(routes: RouteObject[], parent = ''): string[] {
  return routes.flatMap((route, index) => {
    const name = `${parent}/${route.path ?? (route.index === true ? 'index' : `layout-${index}`)}`
    const draws = route.element !== undefined || route.Component !== undefined || route.lazy !== undefined
    const own: string[] = []
    if (draws && !isValidElement(route.errorElement)) own.push(`${name}: no error element`)
    else if (draws && isValidElement(route.errorElement) && route.errorElement.type !== CrashScreen) {
      own.push(`${name}: the error element is not CrashScreen`)
    }
    return [...own, ...crashProblems(route.children ?? [], name)]
  })
}

describe('the route table', () => {
  test('every route that draws something has the crash card as its error element', () => {
    expect(crashProblems(router.routes)).toEqual([])
  })

  test('refuses a route with no error element, and one whose error element is something else', () => {
    function Other() {
      return null
    }
    const fixture: RouteObject[] = [
      {
        element: <div />,
        errorElement: <CrashScreen />,
        children: [
          { path: 'bare', element: <div /> },
          { index: true, Component: Other, errorElement: <Other /> },
          { path: 'lazy', lazy: () => Promise.resolve({}), errorElement: <div><CrashScreen /></div> },
          { path: 'draws-nothing' },
        ],
      },
    ]

    expect(crashProblems(fixture)).toEqual([
      '/layout-0/bare: no error element',
      '/layout-0/index: the error element is not CrashScreen',
      '/layout-0/lazy: the error element is not CrashScreen',
    ])
  })
})

describe('a crash while drawing', () => {
  silenceCaughtErrors()

  test.each<[string, string, string, Viewport]>([
    ['a screen', 'Gastos', EXPENSES, 'computer'],
    ['Home', 'Inicio', HOME, 'phone'],
    ['the Home layout', 'HomeLayout', HOME, 'computer'],
    ['the Settings layout', 'SettingsLayout', SETTINGS, 'computer'],
    ['the Products layout', 'VarietiesLayout', VARIETIES, 'computer'],
    ['the Customers layout', 'ClientesLayout', CUSTOMERS, 'computer'],
  ])('of %s shows the card and keeps the Navigation', async (_, name, address, viewport) => {
    await openCrashing(name, address, viewport)

    await expectTheCard()
    // The computer's rail and the bar, which CSS hides there, share the name.
    expect(screen.queryAllByRole('navigation', { name: 'Navigation' })).not.toEqual([])
  })

  test.each<[string, string, string, Viewport]>([
    ['Sign in', 'Entrar', LOGIN, 'phone'],
    ['the Shell', 'Shell', HOME, 'computer'],
    ['the gated layout', 'GatedLayout', HOME, 'computer'],
    ['the root', 'Root', HOME, 'computer'],
    ['the Onboarding layout', 'OnboardingLayout', ONBOARDING, 'phone'],
  ])('of %s shows the card with no Navigation', async (_, name, address, viewport) => {
    await openCrashing(name, address, viewport)

    await expectTheCard()
    expect(screen.queryAllByRole('navigation', { name: 'Navigation' })).toEqual([])
  })

  test.each<[string, string, string, Viewport]>([
    ['a screen', 'Gastos', EXPENSES, 'phone'],
    ['Analysis', 'Analisis', ANALYSIS, 'computer'],
    ['an Onboarding address', 'OnboardingLayout', ONBOARDING, 'phone'],
  ])('of %s offers Reload and Go to Home', async (_, name, address, viewport) => {
    await openCrashing(name, address, viewport)

    await expectTheCard()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    // The exact name: the Navigation has its own "Home" link.
    expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', HOME)
  })

  test.each<[string, string, string, Viewport]>([
    ['Home', 'Inicio', HOME, 'phone'],
    ['Sign in', 'Entrar', LOGIN, 'phone'],
  ])('of %s offers Reload alone', async (_, name, address, viewport) => {
    await openCrashing(name, address, viewport)

    await expectTheCard()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Go to Home' })).not.toBeInTheDocument()
  })

  test('of New product on a computer leaves the product list present and usable', async () => {
    const product = aProduct({ id: 1, name: '24K Gold', archived: false, current_price: null })
    const row = { product_id: 1, unit: 'gram', quantity: 135, status: 'ok', sold_out_since: null, threshold: null, days_left: 270 }

    await openCrashing('VarietyNew', VARIETY_NEW, 'computer', {
      '/api/products': [product],
      '/stock': { total: 135, products: [row], entries: [] },
    })

    await expectTheCard()
    const listed = await screen.findByRole('link', { name: /24K Gold/ })
    expect(listed.closest('[inert]')).toBeNull()
  })
})

/** The stylesheet's selectors that react to the card, as written. */
const CARD_SELECTORS = css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('}')
  .flatMap((rule) => (rule.split('{').at(-2) ?? '').split(','))
  .map((selector) => selector.trim())
  .filter((selector) => selector.includes(':has(.crash-screen)'))

/** Every dead pane in `root`: what a crashed form can leave behind the card. */
const deadPanes = (root: ParentNode) => [...root.querySelectorAll('.behind-pane, [inert]')]

/** jsdom lays nothing out, so a pane is matched by each selector with its `:has` taken off. */
const rulesFor = (pane: Element) =>
  CARD_SELECTORS.filter((selector) => pane.matches(selector.replace(':has(.crash-screen)', '')))

describe('a crashed form over another screen', () => {
  silenceCaughtErrors()

  const BEHIND = '.columna-principal:has(.crash-screen) .behind-pane'
  const VARIETY_PANE = '.columna-principal:has(.crash-screen) .variedades-paneles > [inert]'
  const COBRO_PANE = '.columna-principal:has(.crash-screen) .cobro-paneles > [inert]'

  test('collects a behind-pane that is not inert, and finds no rule for an unknown inert pane', () => {
    const page = document.createElement('div')
    page.innerHTML = '<div class="columna-principal"><div class="behind-pane"></div><div inert></div></div>'

    expect(deadPanes(page).map(rulesFor)).toEqual([[BEHIND], []])
  })

  // Each pane lists the selectors that match it: New product's behind-pane is also a direct child
  // of the Products panes, so two do.
  test.each<[string, string, string, Viewport, string[][]]>([
    ['New product on a phone', 'VarietyNew', VARIETY_NEW, 'phone', [[BEHIND, VARIETY_PANE]]],
    ['New customer on a phone', 'ClienteForm', CUSTOMER_NEW, 'phone', [[BEHIND]]],
    ['New stock entry on a phone', 'EntradaStock', STOCK_ENTRY_NEW, 'phone', [[BEHIND]]],
    ['New price on a computer', 'PriceNew', pathTo(VARIETY_PRICE_NEW, { id: 1 }), 'computer', [[VARIETY_PANE], [VARIETY_PANE]]],
    ['Record payment on a computer', 'CobroRoute', pathTo(CUSTOMER_PAYMENT, { id: 1 }), 'computer', [[COBRO_PANE], [COBRO_PANE]]],
  ])('%s: the stylesheet matches every dead pane left behind the card', async (_, name, address, viewport, panes) => {
    await openCrashing(name, address, viewport)

    const alert = await expectTheCard()
    const dead = deadPanes(document)
    expect(dead).toHaveLength(panes.length)
    expect(dead.map(rulesFor)).toEqual(panes)
    for (const selector of panes.flat()) {
      const column = selector.slice(0, selector.indexOf(':has('))
      expect(alert.closest(column)).not.toBeNull()
    }
  })
})
