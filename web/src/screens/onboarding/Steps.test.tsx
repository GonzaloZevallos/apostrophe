/**
 * The six Onboarding steps at the screen seam (Testing Library, `fetch` faked): each step
 * saves through its owner's route first and only then sends the Onboarding write; a failed
 * save sends no pass and keeps what was typed; step 1 in price-only mode and after a
 * variety is named; step 2 aimed at the API's `stock_target` with "Add another product".
 * Nothing is written to the console or the browser's storage.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider, type RouteObject } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Catalog } from '../../api/catalog'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import { testT } from '../../i18n/testing'
import type { OnboardingProgress, StepSlug, StepState } from '../../api/onboarding'
import { expectIconAndTextRule, iconAndTextProblems } from '../../test/iconAndTextRule'
import { HEADER_TOO_LONG_MESSAGE, PREVIOUS_PIN_NOTICE, SETTINGS_TEXT } from '../../copy/settings'
import { stubViewport } from '../../test-viewport'
import Listo from './Listo'
import OnboardingLayout from './OnboardingLayout'
import { OnboardingEntry, OnboardingStepRoute } from './OnboardingRoutes'
import { HOME, ONBOARDING_BOT, ONBOARDING_CATALOG_MESSAGE, ONBOARDING_CATEGORIES, ONBOARDING_PARTNER, ONBOARDING_STOCK, ONBOARDING_VARIETY } from '../../routes'
import { CHECKLIST_DONE } from '../../copy/inicio'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { aProduct } from '../../test/products'
import { readyQuantity } from '../../test/stockEntryFormHarness'
import { resolveKey } from '../../i18n/resolve'
import { englishBundle } from '../../i18n/resources'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }
const ORDER: StepSlug[] = ['variety', 'stock', 'header_footer', 'bot', 'partner', 'categories']
const PATHS: Record<StepSlug, string> = {
  variety: 'variety',
  stock: 'stock',
  header_footer: 'catalog-message',
  bot: 'bot',
  partner: 'partner',
  categories: 'categories',
}

function answer(
  states: StepState[],
  overrides: Partial<OnboardingProgress> = {},
): OnboardingProgress {
  const first = states.findIndex((state) => state === 'pending')
  return {
    offered: true,
    over: false,
    count: states.filter((state) => state !== 'pending').length,
    resume: first === -1 ? 'finish' : (ORDER[first] ?? null),
    steps: ORDER.map((step, index) => ({ step, state: states[index] ?? 'pending' })),
    can_skip_rest: states[0] === 'done' && states[1] === 'done',
    products_count: 1,
    stock_entries_count: 0,
    price_target: null,
    priced_target: null,
    stock_target: null,
    ...overrides,
  }
}

const NONE: StepState[] = ['pending', 'pending', 'pending', 'pending', 'pending', 'pending']
const REQUIRED: StepState[] = ['done', 'done', 'pending', 'pending', 'pending', 'pending']
const MANGO = { id: 7, name: 'Mango Bomb' }
const STORED_CATALOG: Catalog = { text: null, header: 'H', footer: 'F', catalog_language: 'english', products: [] }

type Handler = (body: unknown) => Response

const calls: string[] = []
let handlers: Record<string, Handler> = {}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function stubFetch(read: OnboardingProgress, extra: Record<string, Handler>): void {
  handlers = {
    'GET /onboarding-progress': () => json(read),
    // A new business starts with both pricing switches off (pricing-settings.md).
    'GET /pricing-settings': () => json({ is_bulk_pricing: false, is_vip_customers: false }),
    ...extra,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const key = `${init?.method ?? 'GET'} ${String(input)}`
      calls.push(key)
      const handler = handlers[key]
      if (handler === undefined) return Promise.resolve(json({}, 404))
      const raw = init?.body
      return Promise.resolve(handler(typeof raw === 'string' ? JSON.parse(raw) : undefined))
    }),
  )
}

function renderAt(path: string | string[]) {
  const routes: RouteObject[] = [
    {
      element: <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>,
      children: [
        { index: true, element: <span>pantalla inicio</span> },
        {
          path: 'onboarding',
          element: <OnboardingLayout />,
          children: [
            { index: true, element: <OnboardingEntry /> },
            ...ORDER.map((slug) => ({
              path: PATHS[slug],
              element: <OnboardingStepRoute slug={slug} />,
            })),
            { path: 'done', element: <Listo /> },
          ],
        },
      ],
    },
  ]
  const entries = typeof path === 'string' ? [path] : path
  const router = createMemoryRouter(routes, { initialEntries: entries, initialIndex: entries.length - 1 })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  return router
}

const logs = ['log', 'warn', 'error', 'info', 'debug'] as const
const spies = logs.map((name) => vi.spyOn(console, name).mockImplementation(() => undefined))

beforeEach(() => {
  spies.forEach((spy) => spy.mockClear())
})

const PUBLISH_LINE_TEXT = 'Whenever you like, publish it from Products → Publish catalog'

afterEach(() => {
  vi.unstubAllGlobals()
  calls.length = 0
  handlers = {}
  spies.forEach((spy) => expect(spy).not.toHaveBeenCalled())
  expect(window.localStorage.length).toBe(0)
  expect(window.sessionStorage.length).toBe(0)
})

const STOCK_FORM_READS = {
  'GET /api/products': () => json([aProduct({ id: 7, name: 'Mango Bomb', current_price: null })]),
  'GET /stock': () => json({ total: 0, products: [], entries: [] }),
}

test('step 1 with a price target shows the price form only and ends with one variety: no name field, no POST /api/products', async () => {
  const afterPrice = answer(['done', 'pending', 'pending', 'pending', 'pending', 'pending'], {
    stock_target: MANGO,
  })
  const priceBodies: unknown[] = []
  stubFetch(answer(NONE, { price_target: MANGO }), {
    'POST /api/products/7/prices': (body) => {
      priceBodies.push(body)
      return json({})
    },
    'GET /onboarding-progress': () => json(calls.includes('POST /api/products/7/prices') ? afterPrice : answer(NONE, { price_target: MANGO })),
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_VARIETY)

  expect(await screen.findByText('Product: Mango Bomb')).toBeInTheDocument()
  expect(screen.queryByLabelText(/^Name/)).not.toBeInTheDocument()
  // The price is effective today: there is no date to change.
  expect(screen.queryByLabelText('Effective from')).not.toBeInTheDocument()
  // Both pricing switches are off: no bulk or VIP field, as on a variety's page.
  expect(screen.queryByLabelText(/^Bulk price/)).not.toBeInTheDocument()
  expect(screen.queryByLabelText(/^VIP price/)).not.toBeInTheDocument()
  // One "Close", the frame's own: the price form draws no title row here.
  expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1)
  await user.type(screen.getByLabelText(/^List price/), '12000')
  await user.click(screen.getByRole('button', { name: 'Save the product' }))

  expect(await screen.findByRole('heading', { name: 'Add what you have today' })).toBeInTheDocument()
  expect(calls).not.toContain('POST /api/products')
  expect(priceBodies).toEqual([{ effective_from: '2026-10-03', list_price: 12000 }])
})

test('step 1 follows the pricing switches: with both on, the price form offers the bulk and VIP prices', async () => {
  stubFetch(answer(NONE, { price_target: MANGO }), {
    'GET /pricing-settings': () => json({ is_bulk_pricing: true, is_vip_customers: true }),
  })
  renderAt(ONBOARDING_VARIETY)

  expect(await screen.findByLabelText(/^Bulk price/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Minimum in grams/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^VIP price/)).toBeInTheDocument()
  expect(screen.queryByLabelText('Effective from')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Hoy / })).not.toBeInTheDocument()
  // The "$" is drawn before the list, bulk and VIP price, never before the minimum in grams.
  for (const label of [/^List price/, /^Bulk price/, /^VIP price/]) {
    const prefix = screen.getByLabelText(label).previousElementSibling
    expect(prefix).toHaveTextContent('$')
    expect(prefix).toHaveAttribute('aria-hidden', 'true')
  }
  expect(screen.getByLabelText(/^Minimum in grams/).parentElement).not.toHaveClass('campo__monto')
  expect(screen.getByLabelText(/^Minimum in grams/).closest('.campo')).not.toHaveTextContent('$')
})

test('step 1 with no target saves the variety and its price with one action; a refused price keeps what was typed and the retry sends only the price', async () => {
  let refuse = true
  stubFetch(answer(NONE), {
    'POST /api/products': () => json({ id: 7, name: 'Mango Bomb', current_price: null }, 201),
    'POST /api/products/7/prices': () =>
      refuse ? json({ code: 'variety.price_entry_invalid' }, 422) : json({}),
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_VARIETY)

  await user.type(await screen.findByLabelText(/^Name/), 'Mango Bomb')
  await user.type(screen.getByLabelText(/^List price/), '12000')
  await user.click(screen.getByRole('button', { name: 'Save the product' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Check the prices entered')
  expect(screen.getByLabelText(/^List price/)).toHaveValue('12000')

  refuse = false
  await user.click(screen.getByRole('button', { name: 'Save the product' }))
  await waitFor(() => expect(calls.filter((call) => call === 'POST /api/products/7/prices')).toHaveLength(2))
  expect(calls.filter((call) => call === 'POST /api/products')).toHaveLength(1)
})

test('a Product created in step 1 reaches step 2 with its Unit known: the quantity is typed through readyQuantity, saved, and no refusal shows', async () => {
  const bodies: unknown[] = []
  let created = false
  const start = answer(NONE)
  const next = answer(['done', 'pending', 'pending', 'pending', 'pending', 'pending'], { stock_target: MANGO })
  stubFetch(start, {
    'GET /onboarding-progress': () => json(created ? next : start),
    'POST /api/products': () => {
      created = true
      return json({ id: 7, name: 'Mango Bomb', current_price: null }, 201)
    },
    'POST /api/products/7/prices': () => json({}),
    'GET /api/products': () => json(created ? [aProduct({ id: 7, name: 'Mango Bomb', current_price: null })] : []),
    'GET /stock': () => json({ total: 0, products: [], entries: [] }),
    'POST /stock/entries': (body) => {
      bodies.push(body)
      return json({}, 201)
    },
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_VARIETY)

  await user.type(await screen.findByLabelText(/^Name/), 'Mango Bomb')
  await user.type(screen.getByLabelText(/^List price/), '12000')
  await user.click(screen.getByRole('button', { name: 'Save the product' }))

  await user.type(await readyQuantity('Mango Bomb'), '500')
  await user.click(screen.getByRole('button', { name: 'Save the entry' }))

  expect(await screen.findByRole('button', { name: 'Add another product' })).toBeInTheDocument()
  expect(bodies).toEqual([{ date: '2026-10-03', product_id: 7, origin: 'opening_stock', quantity: '500' }])
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('step 2 saves the opening stock of the stock target through the owner, then offers Seguir (advance) and Agregar otra variedad', async () => {
  const bodies: unknown[] = []
  const before = answer(['done', 'pending', 'pending', 'pending', 'pending', 'pending'], {
    stock_target: MANGO,
  })
  const after = answer(['done', 'done', 'pending', 'pending', 'pending', 'pending'], {
    stock_entries_count: 1,
  })
  stubFetch(before, {
    ...STOCK_FORM_READS,
    'POST /stock/entries': (body) => {
      bodies.push(body)
      return json({}, 201)
    },
    'GET /onboarding-progress': () => json(calls.includes('POST /stock/entries') ? after : before),
    'POST /onboarding-progress/advance': () => json(after),
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_STOCK)

  expect(await screen.findByText('Mango Bomb')).toBeInTheDocument()
  expect(screen.getByLabelText(/^Total cost/).closest('label')).toHaveTextContent(
    'Optional · if you leave it out, the lot costs $ 0',
  )
  expect(screen.queryByLabelText('Date')).not.toBeInTheDocument()
  await user.type(await readyQuantity('Mango Bomb'), '500')
  await user.click(screen.getByRole('button', { name: 'Save the entry' }))

  expect(await screen.findByRole('button', { name: 'Add another product' })).toBeInTheDocument()
  expect(bodies).toEqual([
    { date: '2026-10-03', product_id: 7, origin: 'opening_stock', quantity: '500' },
  ])
  // Saving the stock is not an Onboarding write: nothing was sent to it yet.
  expect(calls.filter((call) => call.startsWith('POST /onboarding-progress'))).toEqual([])

  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('heading', { name: 'How your catalog looks' })).toBeInTheDocument()
  expect(calls).toContain('POST /onboarding-progress/advance')
})

test('step 2 on a clean form: back by history leaves the step at once, with no question', async () => {
  stubFetch(answer(['done', 'pending', 'pending', 'pending', 'pending', 'pending'], { stock_target: MANGO }), {
    ...STOCK_FORM_READS,
  })
  const router = renderAt([HOME, ONBOARDING_STOCK])
  await screen.findByText('Mango Bomb')

  await act(async () => {
    await router.navigate(-1)
  })

  expect(await screen.findByText('pantalla inicio')).toBeInTheDocument()
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})

test('step 2 with grams typed: back by history asks to discard, and keeping them stays on the step with the grams', async () => {
  stubFetch(answer(['done', 'pending', 'pending', 'pending', 'pending', 'pending'], { stock_target: MANGO }), {
    ...STOCK_FORM_READS,
  })
  const user = userEvent.setup()
  const router = renderAt([HOME, ONBOARDING_STOCK])
  await user.type(await readyQuantity('Mango Bomb'), '500')

  // The discard question takes the focus from the field, so the field's blur lands while the question
  // is found, which Testing Library's own wait covers; only the navigation is wrapped in act.
  act(() => {
    void router.navigate(-1)
  })

  expect(await screen.findByRole('alertdialog')).toHaveTextContent(resolveKey(englishBundle(), 'onboarding:discardWhatYouTyped'))
  await user.click(screen.getByRole('button', { name: 'No, keep typing' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(await readyQuantity('Mango Bomb')).toHaveValue('500')
  expect(screen.queryByText('pantalla inicio')).not.toBeInTheDocument()
})

test('step 2 names the variety and asks only grams and the optional cost: no Variedad select, no Nota, no date input', async () => {
  stubFetch(answer(['done', 'pending', 'pending', 'pending', 'pending', 'pending'], { stock_target: MANGO }), {
    ...STOCK_FORM_READS,
  })
  renderAt(ONBOARDING_STOCK)

  expect(await screen.findByText('Mango Bomb')).toBeInTheDocument()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Note')).not.toBeInTheDocument()
  expect(document.querySelector('input[type="date"]')).toBeNull()
  expect(screen.getAllByRole('textbox')).toHaveLength(2)
  expect(screen.getByText('Initial stock')).toBeInTheDocument()
})

test('"Add another product" goes back to step 1 with the progress still on steps 1 and 2', async () => {
  const done = answer(REQUIRED, { stock_entries_count: 1 })
  stubFetch(done, {})
  const user = userEvent.setup()
  const router = renderAt(ONBOARDING_STOCK)

  await user.click(await screen.findByRole('button', { name: 'Add another product' }))
  expect(await screen.findByRole('heading', { name: 'Add your first product' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(ONBOARDING_VARIETY)
  expect(screen.getByLabelText(/^Name/)).toBeInTheDocument()
  expect(calls.filter((call) => call.startsWith('POST'))).toEqual([])
})

test('step 3 sends the pass done only after the save answered, and a refused save sends none and keeps what was typed', async () => {
  const catalog: Catalog = { ...STORED_CATALOG, catalog_language: 'spanish' }
  const sent: unknown[] = []
  let refuse = true
  stubFetch(answer(REQUIRED, { stock_entries_count: 1 }), {
    'GET /catalog': () => json(catalog),
    'PUT /catalog/header-footer': (body) => {
      sent.push(body)
      return refuse ? json({ code: 'catalog.header_too_long' }, 422) : json({ ...catalog, header: 'H!' })
    },
    'POST /onboarding-progress/passes': () =>
      json(answer(['done', 'done', 'done', 'pending', 'pending', 'pending'])),
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_CATALOG_MESSAGE)

  const header = await screen.findByLabelText('Header')
  // The step offers no Catalog language and sends none, so the stored one stays.
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  await user.type(header, '!')
  expect(screen.queryByRole('button', { name: 'Leave as is' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save the message' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(header).toHaveValue('H!')
  expect(calls).not.toContain('POST /onboarding-progress/passes')

  refuse = false
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { name: 'Connect your Telegram bot' })).toBeInTheDocument()
  expect(sent).toEqual([
    { header: 'H!', footer: 'F' },
    { header: 'H!', footer: 'F' },
  ])
  expect(calls.indexOf('PUT /catalog/header-footer')).toBeLessThan(
    calls.indexOf('POST /onboarding-progress/passes'),
  )
})

test('step 3 "Leave as is" passes it done with the defaults kept, and sends no catalog write', async () => {
  const bodies: unknown[] = []
  stubFetch(answer(REQUIRED, { stock_entries_count: 1 }), {
    'GET /catalog': () => json(STORED_CATALOG),
    'POST /onboarding-progress/passes': (body) => {
      bodies.push(body)
      return json(answer(['done', 'done', 'done', 'pending', 'pending', 'pending']))
    },
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_CATALOG_MESSAGE)

  await user.click(await screen.findByRole('button', { name: 'Leave as is' }))
  expect(await screen.findByRole('heading', { name: 'Connect your Telegram bot' })).toBeInTheDocument()
  expect(bodies).toEqual([{ step: 'header_footer', as: 'done' }])
  expect(calls.filter((call) => call.startsWith('PUT'))).toEqual([])
})

test('step 4 passes done after a successful Probarlo and shows no catalog link; a failed Probarlo sends no pass', async () => {
  const bodies: unknown[] = []
  let refuse = true
  stubFetch(answer(['done', 'done', 'done', 'pending', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'GET /pinned-catalog': () => json({ token_saved_on: null, own_chat: null, channel_chat: null }),
    'POST /pinned-catalog/test': () =>
      refuse
        ? json({ code: 'pinned_catalog.telegram_refused' }, 422)
        : json({ token_saved_on: '2026-10-03', own_chat: '555', channel_chat: null, previous_pin_left: false }),
    'POST /onboarding-progress/passes': (body) => {
      bodies.push(body)
      return json(answer(['done', 'done', 'done', 'done', 'pending', 'pending']))
    },
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_BOT)

  await user.type(await screen.findByLabelText('Bot token'), '123:abc')
  expect(screen.queryByText('Go to the catalog')).not.toBeInTheDocument()
  await user.type(screen.getByLabelText('Your chat'), '555')
  await user.click(screen.getByRole('button', { name: 'Test it' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(bodies).toEqual([])
  expect(screen.getByLabelText('Your chat')).toHaveValue('555')

  refuse = false
  await user.click(screen.getByRole('button', { name: 'Test it' }))
  expect(await screen.findByRole('heading', { name: 'Send the link to your partner' })).toBeInTheDocument()
  expect(bodies).toEqual([{ step: 'bot', as: 'done' }])
})

test('step 4 with no token saved shows the encrypted-storage help line under "Bot token"', async () => {
  stubFetch(answer(['done', 'done', 'done', 'pending', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'GET /pinned-catalog': () => json({ token_saved_on: null, own_chat: null, channel_chat: null }),
  })
  renderAt(ONBOARDING_BOT)

  expect(await screen.findByLabelText('Bot token')).toHaveAccessibleDescription(SETTINGS_TEXT.tokenStoredEncrypted)
})

test('step 4 says where to publish only after a successful Probarlo, not before and not after a failed one', async () => {
  let refuse = true
  stubFetch(answer(['done', 'done', 'done', 'pending', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'GET /pinned-catalog': () => json({ token_saved_on: null, own_chat: null, channel_chat: null }),
    'POST /pinned-catalog/test': () =>
      refuse
        ? json({ code: 'pinned_catalog.telegram_refused' }, 422)
        : json({ token_saved_on: '2026-10-03', own_chat: '555', channel_chat: null, previous_pin_left: false }),
    'POST /onboarding-progress/passes': () => new Response('{}', { status: 500 }),
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_BOT)

  await user.type(await screen.findByLabelText('Bot token'), '123:abc')
  expect(screen.queryByText(PUBLISH_LINE_TEXT)).not.toBeInTheDocument()
  await user.type(screen.getByLabelText('Your chat'), '555')
  await user.click(screen.getByRole('button', { name: 'Test it' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.queryByText(PUBLISH_LINE_TEXT)).not.toBeInTheDocument()

  refuse = false
  await user.click(screen.getByRole('button', { name: 'Test it' }))
  expect(await screen.findByText(PUBLISH_LINE_TEXT)).toBeInTheDocument()
  expect(screen.getByText(PUBLISH_LINE_TEXT).textContent).toContain(testT('products:publish.button'))
})

test('step 4 shows the publish line at once on a step already done, a bot saved earlier', async () => {
  stubFetch(answer(['done', 'done', 'done', 'done', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'GET /pinned-catalog': () => json({ token_saved_on: '2026-10-01', own_chat: '555', channel_chat: null }),
  })
  renderAt(ONBOARDING_BOT)

  expect(await screen.findByText(PUBLISH_LINE_TEXT)).toBeInTheDocument()
  expect(screen.getByText(PUBLISH_LINE_TEXT).textContent).toContain(testT('products:publish.button'))
  expect(screen.getByText(CHECKLIST_DONE)).toBeInTheDocument()
})

test('step 5 offers Seguir only once a link is created, and passes done', async () => {
  const bodies: unknown[] = []
  stubFetch(answer(['done', 'done', 'done', 'done', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'POST /invitations': () => json({ url: 'http://x/invitation/abc', expires_at: '2026-10-10T00:00:00Z' }, 201),
    'POST /onboarding-progress/passes': (body) => {
      bodies.push(body)
      return json(answer(['done', 'done', 'done', 'done', 'done', 'pending']))
    },
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_PARTNER)

  expect(await screen.findByRole('heading', { name: 'Send the link to your partner' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Invitá a un socio' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Create the link' }))
  await user.click(await screen.findByRole('button', { name: 'Continue' }))

  expect(await screen.findByRole('heading', { name: 'Expense categories' })).toBeInTheDocument()
  expect(bodies).toEqual([{ step: 'partner', as: 'done' }])
})

test('step 6 adding a category saves at once and passes nothing; only Seguir passes, and the last pass opens Listo', async () => {
  const bodies: unknown[] = []
  stubFetch(answer(['done', 'done', 'done', 'done', 'done', 'pending'], { stock_entries_count: 1 }), {
    'GET /expense-categories': () => json([{ id: 1, name: 'Insumos' }]),
    'POST /expense-categories': () => json({ id: 2, name: 'Luz' }, 201),
    'POST /onboarding-progress/passes': (body) => {
      bodies.push(body)
      return json(
        answer(['done', 'done', 'done', 'done', 'done', 'done'], {
          over: true,
          resume: null,
          stock_entries_count: 1,
        }),
      )
    },
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_CATEGORIES)

  expect(await screen.findByText('Insumos')).toBeInTheDocument()
  expect(screen.queryByLabelText('New category')).not.toBeInTheDocument()
  expect(screen.getByText('Adding, renaming or removing a category saves right away.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Category' }))
  await user.type(screen.getByLabelText('New category'), 'Luz')
  await user.click(screen.getByRole('button', { name: '+ Category' }))
  await waitFor(() => expect(calls).toContain('POST /expense-categories'))
  expect(bodies).toEqual([])

  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('heading', { name: 'Done' })).toBeInTheDocument()
  expect(bodies).toEqual([{ step: 'categories', as: 'done' }])
})

test('a failed Onboarding write after a saved step shows the retry and the same tap sends it again', async () => {
  let fail = true
  stubFetch(answer(['done', 'done', 'done', 'done', 'done', 'pending'], { stock_entries_count: 1 }), {
    'GET /expense-categories': () => json([{ id: 1, name: 'Insumos' }]),
    'POST /onboarding-progress/passes': () =>
      fail ? json({}, 500) : json(answer(['done', 'done', 'done', 'done', 'done', 'done'], { over: true, resume: null })),
  })
  const user = userEvent.setup()
  renderAt(ONBOARDING_CATEGORIES)

  await user.click(await screen.findByRole('button', { name: 'Continue' }))
  expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
  expect(screen.getByText('Insumos')).toBeInTheDocument()

  fail = false
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('heading', { name: 'Done' })).toBeInTheDocument()
})

const errorSpy = spies[logs.indexOf('error')]

/** React reports a form inside a form as a validateDOMNesting error on the console. */
function expectNoNestedForm(): void {
  const messages = errorSpy?.mock.calls.map((args) => args.map(String).join(' ')) ?? []
  expect(messages.filter((message) => /cannot be a descendant of|validateDOMNesting/.test(message))).toEqual([])
  for (const form of Array.from(document.querySelectorAll('form'))) {
    expect(form.parentElement?.closest('form') ?? null).toBeNull()
  }
}

test('step 3 draws "Leave as is" as a form submit that is not inside another form, under the icon and text rule', async () => {
  stubFetch(answer(REQUIRED, { stock_entries_count: 1 }), {
    'GET /catalog': () => json(STORED_CATALOG),
  })
  renderAt(ONBOARDING_CATALOG_MESSAGE)

  const button = await screen.findByRole('button', { name: 'Leave as is' })
  expect(button).toHaveAttribute('type', 'submit')
  expect(button.closest('form')).not.toBeNull()
  expectNoNestedForm()
  expectIconAndTextRule(document.body)
})

test('step 4 draws "Continue" as a form submit that is not inside another form, under the icon and text rule', async () => {
  stubFetch(answer(['done', 'done', 'done', 'done', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'GET /pinned-catalog': () => json({ token_saved_on: '2026-10-03', own_chat: '555', channel_chat: null }),
  })
  renderAt(ONBOARDING_BOT)

  const button = await screen.findByRole('button', { name: 'Continue' })
  expect(button).toHaveAttribute('type', 'submit')
  expectNoNestedForm()
  // Más info is a shared component the integrations form owns (IntegrationsGroup.test.tsx
  // filters it the same way); every other control of the step obeys the rule.
  expect(iconAndTextProblems(document.body).filter((problem) => !problem.includes('mas-info__boton'))).toEqual([])
})

test('step 5 draws "Continue" as a form submit that is not inside another form, under the icon and text rule', async () => {
  stubFetch(answer(['done', 'done', 'done', 'done', 'done', 'pending'], { stock_entries_count: 1 }), {})
  renderAt(ONBOARDING_PARTNER)

  const button = await screen.findByRole('button', { name: 'Continue' })
  expect(button).toHaveAttribute('type', 'submit')
  expectNoNestedForm()
  expectIconAndTextRule(document.body)
})

test('step 6 draws "Continue" as a form submit that is not inside another form, under the icon and text rule', async () => {
  stubFetch(answer(['done', 'done', 'done', 'done', 'done', 'pending'], { stock_entries_count: 1 }), {
    'GET /expense-categories': () => json([{ id: 1, name: 'Insumos' }]),
  })
  renderAt(ONBOARDING_CATEGORIES)

  const button = await screen.findByRole('button', { name: 'Continue' })
  expect(button).toHaveAttribute('type', 'submit')
  expectNoNestedForm()
  expectIconAndTextRule(document.body)
})

test('step 2 once saved draws "Continue" as a submit and "Add another product" with its icon, under the rule', async () => {
  stubFetch(answer(REQUIRED, { stock_entries_count: 1 }), {})
  renderAt(ONBOARDING_STOCK)

  const next = await screen.findByRole('button', { name: 'Continue' })
  expect(next).toHaveAttribute('type', 'submit')
  const other = screen.getByRole('button', { name: 'Add another product' })
  expect(other.querySelector('svg')).not.toBeNull()
  expectNoNestedForm()
  expectIconAndTextRule(document.body)
})

test('step 2 with no product yet draws "Add a product" with its icon, under the rule', async () => {
  stubFetch(answer(['pending', 'pending', 'pending', 'pending', 'pending', 'pending']), {})
  renderAt(ONBOARDING_STOCK)

  const button = await screen.findByRole('button', { name: 'Add a product' })
  expect(button.querySelector('svg')).not.toBeNull()
  expectIconAndTextRule(document.body)
})

/** The elements come one after the other in the document. */
function expectInOrder(...elements: HTMLElement[]): void {
  elements.slice(1).forEach((element, index) => {
    const previous = elements[index] as HTMLElement
    expect(previous.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
}

/** Settings pins these forms' buttons; a step keeps its own in the flow and reserves no room. */
function expectNotPinned(button: HTMLElement): void {
  expect(button.parentElement).not.toHaveClass('pinned-actions__row')
  expect(document.documentElement.style.getPropertyValue('--pinned-actions-height')).toBe('')
}

for (const [what, body, status, message] of [
  ['a header refusal', { code: 'catalog.header_too_long' }, 422, HEADER_TOO_LONG_MESSAGE],
  ['a server error', { detail: 'boom' }, 500, /Something went wrong/],
] as const) {
  test(`on the phone step 3 pins nothing and scrolls nothing, and keeps its order with ${what}`, async () => {
    stubViewport('phone')
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    stubFetch(answer(REQUIRED, { stock_entries_count: 1 }), {
      'GET /catalog': () => json(STORED_CATALOG),
      'PUT /catalog/header-footer': () => json(body, status),
    })
    renderAt(ONBOARDING_CATALOG_MESSAGE)

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))

    const error = await screen.findByText(message)
    const save = screen.getByRole('button', { name: 'Save' })
    const header = screen.getByLabelText('Header')
    const footer = screen.getByLabelText('Footer')
    if (status === 422) expectInOrder(header, error, footer, save)
    else expectInOrder(header, footer, error, save)
    expectNotPinned(save)
    expect(scroll).not.toHaveBeenCalled()
    scroll.mockRestore()
  })
}

test('on the phone step 4 pins nothing and keeps its order of fields, notices and Test it', async () => {
  stubViewport('phone')
  let refuse = true
  stubFetch(answer(['done', 'done', 'done', 'pending', 'pending', 'pending'], { stock_entries_count: 1 }), {
    'GET /pinned-catalog': () => json({ token_saved_on: null, own_chat: null, channel_chat: null }),
    'POST /pinned-catalog/test': () =>
      refuse
        ? json({ code: 'pinned_catalog.telegram_refused' }, 422)
        : json({ token_saved_on: '2026-10-03', own_chat: '555', channel_chat: null, previous_pin_left: true }),
  })
  renderAt(ONBOARDING_BOT)
  const testIt = () => screen.getByRole('button', { name: 'Test it' })

  await userEvent.type(await screen.findByLabelText('Bot token'), '123:abc')
  await userEvent.type(screen.getByLabelText('Your chat'), '555')
  await userEvent.click(testIt())

  const error = await screen.findByRole('alert')
  expectInOrder(screen.getByLabelText('Bot token'), screen.getByLabelText('Your chat'), error, testIt())
  expectNotPinned(testIt())

  refuse = false
  await userEvent.click(testIt())

  const notice = await screen.findByText(PREVIOUS_PIN_NOTICE)
  expectInOrder(screen.getByLabelText('Your chat'), notice, testIt())
  expectNotPinned(testIt())
  // The toast stays in the flow: a step has no row for it to float over.
  expect(screen.getByText('Test sent').parentElement).not.toHaveClass('aviso-flotante')
})
