/**
 * The errors the account and business Settings screens catch, recorded
 * (`docs/product/error-records.md`): an unexpected one sends one report and shows what the screen
 * shows for any failure. `fetch` resolving nothing for a write makes `api/client.ts` throw a real
 * `TypeError`: a rejected `fetch` would be a `NetworkError`, which is expected and not recorded.
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { GENERIC_REFUSAL_MESSAGE, SETTINGS_TEXT } from '../../copy/settings'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { resolveKey } from '../../i18n/resolve'
import { englishBundle } from '../../i18n/resources'
import { queryClient } from '../../queryClient'
import { HOME } from '../../routes'
import { SHOWN_EN } from '../../test/shownLanguage'
import AccountGroup from './AccountGroup'
import BusinessGroup from './BusinessGroup'
import CatalogMessageForm from './CatalogMessageForm'
import CurrencyAndDecimals from './CurrencyAndDecimals'
import IntegrationsGroup from './IntegrationsGroup'
import InvitePartner from './InvitePartner'
import PricingGroup from './PricingGroup'

// A second shipped language, so the language control is drawn (`BusinessGroup.offList.test.tsx`).
vi.mock('../../copy/readers/shippedLanguages', () => ({ SHIPPED_LANGUAGE_TAGS: ['en', 'de'] }))

const GENERIC_ERROR = 'Something went wrong. Try again.'
const OFFLINE_TITLE = "You're offline"

const ME: Me = {
  email: 'vos@lahuerta.com',
  business_name: 'La Huerta',
  today: '2026-10-02',
  shown_language: SHOWN_EN,
  money: { symbol: '$', decimals: 0 },
}

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

// The sender knows there is a Session by `me` in the app's own cache.
beforeEach(() => {
  queryClient.setQueryData(keys.me(), ME)
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
})

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

type Write = () => Promise<Response>

const answersNothing: Write = () => Promise.resolve(undefined as unknown as Response)
const offline: Write = () => Promise.reject(new TypeError('Failed to fetch'))

/** What each screen reads before the person can act. */
function readAnswer(url: string): unknown {
  if (url === '/business') return { name: 'La Huerta', language: 'en', selectable_languages: ['en', 'de'] }
  if (url === '/pinned-catalog') {
    return {
      token_saved_on: '2026-08-12',
      own_chat: '123456789',
      channel_chat: '@mi_canal',
      can_publish: true,
      publish_blocked_by: null,
      status: null,
    }
  }
  if (url === '/catalog') return { text: null, header: 'Catalog', footer: '', catalog_language: 'english', products: [] }
  if (url === '/pricing-settings') return { is_bulk_pricing: true, is_vip_customers: false }
  if (url === '/api/customer-types') return []
  return {}
}

/** Renders `screenUnderTest`; every write gets `write`, the failure under test. */
function renderScreen(screenUnderTest: ReactElement, write: Write): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/error-reports') return Promise.resolve(new Response(null, { status: 204 }))
      if ((init?.method ?? 'GET') !== 'GET') return write()
      return Promise.resolve(jsonResponse(200, readAnswer(url)))
    }),
  )
  render(
    <QueryClientProvider client={queryClient}>
      <MoneyFormatProvider format={ME.money}>
        <RouterProvider router={createMemoryRouter([{ path: HOME, element: screenUnderTest }])} />
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
}

/** The kinds of the reports sent so far, those `api/client.ts` sends included. */
function reportedKinds(): unknown[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => url === '/error-reports' && init?.method === 'POST')
    .map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)
}

async function signOut(): Promise<HTMLElement> {
  const button = await screen.findByRole('button', { name: SETTINGS_TEXT.signOut })
  await userEvent.click(button)
  return button
}

test('a Sign out that fails unexpectedly shows the generic error, sends one report and can be tapped again', async () => {
  renderScreen(<AccountGroup />, answersNothing)

  const button = await signOut()

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
  expect(button).toBeEnabled()
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

async function tap(name: string, role: 'button' | 'radio' = 'button'): Promise<void> {
  await userEvent.click(await screen.findByRole(role, { name }))
}

/** One action per catch of the other six files; the rename goes through two of them. */
const actions: { action: string; screenUnderTest: ReactElement; act: () => Promise<void>; message: string }[] = [
  {
    action: 'renaming the business',
    screenUnderTest: <BusinessGroup />,
    act: () => tap('Save'),
    message: GENERIC_ERROR,
  },
  {
    action: 'choosing a language',
    screenUnderTest: <BusinessGroup />,
    act: () => tap('Deutsch', 'radio'),
    message: GENERIC_ERROR,
  },
  {
    action: 'finding the own chat',
    screenUnderTest: <IntegrationsGroup />,
    act: () => tap(SETTINGS_TEXT.findMyChat),
    message: GENERIC_REFUSAL_MESSAGE,
  },
  {
    action: 'testing the integration',
    screenUnderTest: <IntegrationsGroup />,
    act: () => tap(SETTINGS_TEXT.testIt),
    message: GENERIC_REFUSAL_MESSAGE,
  },
  {
    action: 'saving the catalog message',
    screenUnderTest: <CatalogMessageForm onDirtyChange={() => undefined} actions="inline" showsLanguage={true} />,
    act: () => tap(SETTINGS_TEXT.saveTheMessage),
    message: GENERIC_ERROR,
  },
  {
    action: 'saving the currency',
    screenUnderTest: <CurrencyAndDecimals />,
    act: () => tap('Save'),
    message: GENERIC_ERROR,
  },
  {
    action: 'creating an invitation link',
    screenUnderTest: <InvitePartner onLinkCreated={() => undefined} />,
    act: () => tap(resolveKey(englishBundle(), 'inicio:stepSecondUser')),
    message: GENERIC_ERROR,
  },
  {
    action: 'saving the prices',
    screenUnderTest: <PricingGroup />,
    act: () => tap(SETTINGS_TEXT.saveThePrices),
    message: GENERIC_ERROR,
  },
]

test.each(actions)(
  '$action, failing unexpectedly, sends one report and shows what the screen shows for a failure',
  async ({ screenUnderTest, act, message }) => {
    renderScreen(screenUnderTest, answersNothing)

    await act()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(reportedKinds()).toEqual(['TypeError'])
  },
)

const logoutAnswers: { answer: string; write: Write; reports: string[] }[] = [
  {
    answer: 'a 500 the API marks as recorded',
    write: () => Promise.resolve(jsonResponse(500, {}, { 'X-Apostrophe-Api-Failure': '1' })),
    reports: [],
  },
  {
    answer: 'a 500 with no marker and no known code',
    write: () => Promise.resolve(jsonResponse(500, {})),
    reports: ['ServerErrorNotFromApi'],
  },
  {
    answer: 'a 200 whose body is not JSON',
    write: () => Promise.resolve(new Response('<html>', { status: 200 })),
    reports: ['UnreadableAnswer'],
  },
]

test.each(logoutAnswers)(
  'a Sign out answered by $answer shows the generic error, and the screen adds no report',
  async ({ write, reports }) => {
    renderScreen(<AccountGroup />, write)

    const button = await signOut()

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
    expect(button).toBeEnabled()
    expect(reportedKinds()).toEqual(reports)
  },
)

test('a Sign out with no connection shows the offline notice alone and sends no report', async () => {
  renderScreen(<AccountGroup />, offline)

  const button = await signOut()

  expect(await screen.findByRole('status')).toHaveTextContent(OFFLINE_TITLE)
  expect(screen.queryByText(GENERIC_ERROR)).not.toBeInTheDocument()
  expect(button).toBeEnabled()
  expect(reportedKinds()).toEqual([])
})

test('a Sign out answered 401 shows nothing, stays in Settings and sends no report', async () => {
  renderScreen(<AccountGroup />, () => Promise.resolve(jsonResponse(401, { code: 'account.not_logged_in' })))

  const button = await signOut()

  await waitFor(() => expect(button).toBeEnabled())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.getByText('Your account')).toBeInTheDocument()
  expect(reportedKinds()).toEqual([])
})

test('tapping Sign out again clears the earlier notice and shows only the latest one', async () => {
  let drop: (reason: unknown) => void = () => undefined
  const held: Write = () =>
    new Promise<Response>((_resolve, reject) => {
      drop = reject
    })
  const writes = [answersNothing, held]
  renderScreen(<AccountGroup />, () => (writes.shift() ?? held)())
  const button = await signOut()
  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)

  await userEvent.click(button)

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  drop(new TypeError('Failed to fetch'))
  expect(await screen.findByRole('status')).toHaveTextContent(OFFLINE_TITLE)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
