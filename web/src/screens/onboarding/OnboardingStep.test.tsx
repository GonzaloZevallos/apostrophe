/**
 * The step frame on its own (`OnboardingStep`), rendered with a stub body and `fetch` faked:
 * which of "Back", "Skip" and "Skip the rest" it draws on each step, the skips on one
 * row, which question the leave guard asks, and that a skip holds both controls until the
 * next screen shows. The owners' forms have their own tests
 * (`Steps.test.tsx`), and the routes around the frame are in `Onboarding.test.tsx`.
 * The position helpers `isFirst` and `isLast` are checked here too.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render as renderBare, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentType, type ReactElement, type ReactNode, use } from 'react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import type { OnboardingProgress, StepSlug, StepState } from '../../api/onboarding'
import { HOME, ONBOARDING_BOT, ONBOARDING_DONE } from '../../routes'
import { DISCARD_DETAIL, ONBOARDING_TEXT } from '../../copy/onboarding'
import { resolveKey } from '../../i18n/resolve'
import { englishBundle } from '../../i18n/resources'
import OnboardingStep from './OnboardingStep'
import type { StepBodyProps } from './stepBodies'
import { isFirst, isLast, STEPS } from './steps'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'

function Business({ children }: { children: ReactNode }) {
  return <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>{children}</MoneyFormatProvider>
}

/** Rendered for a "$"/0-decimals business, the one the strings below were written for. */
function render(ui: ReactElement) {
  return renderBare(ui, { wrapper: Business })
}

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }
const ORDER: StepSlug[] = ['variety', 'stock', 'header_footer', 'bot', 'partner', 'categories']
const discardWords = () => resolveKey(englishBundle(), 'onboarding:discardDetail')
const partlySavedWords = () => resolveKey(englishBundle(), 'onboarding:partlySavedDetail')

function progress(canSkipRest: boolean): OnboardingProgress {
  const states: StepState[] = ['done', 'done', 'pending', 'pending', 'pending', 'pending']
  return {
    offered: true,
    over: false,
    count: 2,
    resume: 'header_footer',
    steps: ORDER.map((step, index) => ({ step, state: states[index] ?? 'pending' })),
    can_skip_rest: canSkipRest,
    products_count: 1,
    stock_entries_count: 1,
    price_target: null,
    priced_target: null,
    stock_target: null,
  }
}

const calls: string[] = []

function jsonResponse(body: unknown, status = 200): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )
}

/** What keeps the next screen from showing: a pending loader on its route, or a component
 * around its element. */
interface Hold {
  path: string
  loader?: () => Promise<null>
  Gate?: ComponentType<{ children: ReactNode }>
}

function renderFrame(
  slug: StepSlug,
  options: {
    canSkipRest?: boolean
    Body?: ComponentType<StepBodyProps>
    answer?: () => Promise<Response>
    hold?: Hold
  } = {},
) {
  const { canSkipRest = true, Body = () => null, hold } = options
  const { answer = () => jsonResponse(progress(canSkipRest)) } = options
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${String(input)}`)
      return answer()
    }),
  )
  const frame = (step: StepSlug) => (
    <OnboardingStep key={step} slug={step} me={ME} progress={progress(canSkipRest)} Body={Body} />
  )
  const route = (path: string, element: ReactElement) => {
    if (hold?.path !== path) return { path, element }
    const { loader, Gate } = hold
    return { path, loader, element: Gate === undefined ? element : <Gate>{element}</Gate> }
  }
  const router = createMemoryRouter(
    [
      {
        element: <Outlet />,
        children: [
          route(HOME, <span>pantalla inicio</span>),
          route(ONBOARDING_DONE, <h1>Done</h1>),
          ...STEPS.map((step) => route(step.path, frame(step.slug))),
        ],
      },
    ],
    { initialEntries: [STEPS.find((step) => step.slug === slug)?.path ?? HOME] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  calls.length = 0
})

test('isFirst and isLast are decided by the position in the steps, one step each', () => {
  expect(ORDER.filter(isFirst)).toEqual(['variety'])
  expect(ORDER.filter(isLast)).toEqual(['categories'])
})

// New sale and Products still read `back` and `DISCARD_DETAIL`, and three Onboarding steps still
// read `continue`; the part that deletes one of these exports removes its line.
test('the words whose export stays read the same in the bundle', () => {
  expect(resolveKey(englishBundle(), 'onboarding:back')).toBe(ONBOARDING_TEXT.back)
  expect(resolveKey(englishBundle(), 'onboarding:discardDetail')).toBe(DISCARD_DETAIL)
  expect(resolveKey(englishBundle(), 'onboarding:continue')).toBe(ONBOARDING_TEXT.continue)
})

test('step 1 has no "Back": "Close" is its only way out', async () => {
  renderFrame('variety')

  expect(await screen.findByText('Step 1 of 6')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
})

test.each(ORDER)('%s shows no brand lockup in the main region', async (slug) => {
  renderFrame(slug)

  await screen.findByText(/^Step \d of 6$/)
  expect(within(screen.getByRole('main')).queryByRole('img', { name: 'apostrophe' })).not.toBeInTheDocument()
})

test('step 1 has no currency line', async () => {
  renderFrame('variety')

  await screen.findByText('Step 1 of 6')
  expect(screen.queryByText(/^Currency:/)).not.toBeInTheDocument()
})

test('on step 1 the title block comes before the first form field', async () => {
  renderFrame('variety', { Body: () => <input aria-label="Name" /> })

  const title = await screen.findByRole('heading', { level: 1 })
  const field = screen.getByRole('textbox', { name: 'Name' })
  expect(title.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test.each(ORDER.slice(1).map((slug, index) => [slug, index + 1] as const))(
  '"Back" on %s (step %i + 1) opens the step before',
  async (slug, beforeIndex) => {
    renderFrame(slug)

    await userEvent.click(await screen.findByRole('button', { name: 'Back' }))

    expect(await screen.findByText(`Step ${beforeIndex} of 6`)).toBeInTheDocument()
  },
)

test.each(['header_footer', 'bot', 'partner'] as const)(
  '"Skip the rest" shows on %s when the API allows it',
  async (slug) => {
    renderFrame(slug)
    expect(await screen.findByRole('button', { name: 'Skip the rest' })).toBeInTheDocument()
  },
)

test('"Skip the rest" is not drawn without can_skip_rest, but "Skip" is', async () => {
  renderFrame('bot', { canSkipRest: false })

  expect(await screen.findByRole('button', { name: 'Skip' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Skip the rest' })).not.toBeInTheDocument()
})

test('step 6 shows "Skip" only, even when the API allows skipping the rest', async () => {
  renderFrame('categories', { canSkipRest: true })

  expect(await screen.findByRole('button', { name: 'Skip' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Skip the rest' })).not.toBeInTheDocument()
})

test('a required step draws no skip at all', async () => {
  renderFrame('stock')

  expect(await screen.findByText('Step 2 of 6')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Skip the rest' })).not.toBeInTheDocument()
})

test('both skips are buttons on one row with nothing between them', async () => {
  renderFrame('bot')

  const skip = await screen.findByRole('button', { name: 'Skip' })
  const rest = screen.getByRole('button', { name: 'Skip the rest' })
  const row = skip.parentElement
  expect(row).not.toBeNull()
  expect(rest.parentElement).toBe(row)
  expect(row?.children).toHaveLength(2)
  expect(row?.firstElementChild).toBe(skip)
  expect(row?.lastElementChild).toBe(rest)
  expect(skip).toHaveClass('boton--enlace')
  expect(rest).toHaveClass('boton--enlace')
  // The "later" hint is a line under the row, not inside it.
  expect(screen.getByText(/If you skip it, you can do it later in/)).not.toBe(row)
  expect(row).not.toContainElement(screen.getByText(/If you skip it/))
})

function TypingBody({ onDirtyChange }: StepBodyProps) {
  return <input aria-label="Algo" onChange={(event) => onDirtyChange(event.target.value !== '')} />
}

function PartlySavedBody({ onDirtyChange }: StepBodyProps) {
  return <input aria-label="Algo" onChange={(event) => onDirtyChange(true, event.target.value !== '')} />
}

test('a plain dirty body asks with the discard detail before "Close" and "Skip"', async () => {
  renderFrame('bot', { Body: TypingBody })
  await userEvent.type(await screen.findByLabelText('Algo'), 'x')

  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  let dialog = await screen.findByRole('alertdialog')
  expect(within(dialog).getByText(discardWords())).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'No, keep typing' }))

  await userEvent.click(screen.getByRole('button', { name: 'Skip' }))
  dialog = await screen.findByRole('alertdialog')
  expect(within(dialog).getByText(discardWords())).toBeInTheDocument()
  expect(calls).toEqual([])
})

test('a body that reports part of its work saved asks with the partly-saved detail', async () => {
  renderFrame('bot', { Body: PartlySavedBody })
  await userEvent.type(await screen.findByLabelText('Algo'), 'x')

  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  let dialog = await screen.findByRole('alertdialog')
  expect(within(dialog).getByText(partlySavedWords())).toBeInTheDocument()
  expect(within(dialog).queryByText(discardWords())).not.toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'No, keep typing' }))

  await userEvent.click(screen.getByRole('button', { name: 'Skip' }))
  dialog = await screen.findByRole('alertdialog')
  expect(within(dialog).getByText(partlySavedWords())).toBeInTheDocument()
  expect(calls).toEqual([])
})

/** The API's answer to a skip that leaves `resume` as the step to open. */
function resumingAt(resume: StepSlug): OnboardingProgress {
  return { ...progress(true), resume }
}

const skipButton = () => screen.getByRole('button', { name: 'Skip' })
const skipRestButton = () => screen.getByRole('button', { name: 'Skip the rest' })

test('a second tap on "Skip" while the next route is still loading sends nothing', async () => {
  let release: (value: null) => void = () => undefined
  const loading = new Promise<null>((resolve) => {
    release = resolve
  })
  const loader = vi.fn(() => loading)
  renderFrame('header_footer', {
    answer: () => jsonResponse(resumingAt('bot')),
    hold: { path: ONBOARDING_BOT, loader },
  })

  await userEvent.click(await screen.findByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(loader).toHaveBeenCalled())
  await userEvent.click(skipButton())

  expect(skipButton()).toBeDisabled()
  expect(skipRestButton()).toBeDisabled()
  expect(calls).toEqual(['POST /onboarding-progress/passes'])
  release(null)
  expect(await screen.findByRole('heading', { name: 'Connect your Telegram bot' })).toBeInTheDocument()
})

/** A route element that suspends until `release`: `rendered` says React has reached it. No
 * `Suspense` boundary is around the routes, so the step before stays on screen. */
function suspendingGate() {
  let release: () => void = () => undefined
  const until = new Promise<void>((resolve) => {
    release = resolve
  })
  const rendered = vi.fn()
  function Gate({ children }: { children: ReactNode }) {
    rendered()
    use(until)
    return children
  }
  return { Gate, rendered, release: () => release() }
}

test.each([
  {
    button: 'Skip',
    to: 'the next step',
    path: ONBOARDING_BOT,
    answer: () => jsonResponse(resumingAt('bot')),
    write: 'POST /onboarding-progress/passes',
    next: () => screen.findByRole('heading', { name: 'Connect your Telegram bot' }),
  },
  {
    button: 'Skip the rest',
    to: '"Done"',
    path: ONBOARDING_DONE,
    answer: () => jsonResponse({ ...progress(true), over: true, resume: null }),
    write: 'POST /onboarding-progress/skip-rest',
    next: () => screen.findByRole('heading', { name: 'Done' }),
  },
  {
    button: 'Skip',
    to: 'Home when the Onboarding is gone',
    path: HOME,
    answer: () => jsonResponse({ code: 'onboarding.not_found' }, 404),
    write: 'POST /onboarding-progress/passes',
    next: () => screen.findByText('pantalla inicio'),
  },
])(
  'a second tap on "$button" sends nothing until $to shows',
  async ({ button, path, answer, write, next }) => {
    const { Gate, rendered, release } = suspendingGate()
    renderFrame('header_footer', { answer, hold: { path, Gate } })

    await userEvent.click(await screen.findByRole('button', { name: button }))
    await waitFor(() => expect(rendered).toHaveBeenCalled())
    await userEvent.click(screen.getByRole('button', { name: button }))

    expect(skipButton()).toBeDisabled()
    expect(skipRestButton()).toBeDisabled()
    expect(calls).toEqual([write])
    release()
    expect(await next()).toBeInTheDocument()
  },
)

test.each([
  ['offline', () => Promise.reject(new TypeError('Failed to fetch')), 'You\'re offline'],
  ['generic', () => jsonResponse({}, 500), 'Something went wrong. Try again.'],
])('a failed skip keeps the step, shows the %s notice and releases both controls', async (_, answer, notice) => {
  renderFrame('header_footer', { answer })

  await userEvent.click(await screen.findByRole('button', { name: 'Skip' }))

  expect(await screen.findByText(notice)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'How your catalog looks' })).toBeInTheDocument()
  expect(skipButton()).toBeEnabled()
  expect(skipRestButton()).toBeEnabled()
})

test('once the next step shows, the first tap on its "Skip" sends that step\'s own pass', async () => {
  renderFrame('header_footer', {
    answer: () => jsonResponse(resumingAt(calls.length === 1 ? 'bot' : 'partner')),
  })
  const fetched = vi.mocked(fetch)

  await userEvent.click(await screen.findByRole('button', { name: 'Skip' }))
  await screen.findByRole('heading', { name: 'Connect your Telegram bot' })
  await userEvent.click(skipButton())

  expect(await screen.findByRole('heading', { name: 'Send the link to your partner' })).toBeInTheDocument()
  const bodies = fetched.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as unknown)
  expect(bodies).toEqual([
    { step: 'header_footer', as: 'skipped' },
    { step: 'bot', as: 'skipped' },
  ])
})
