/**
 * `/invitation/:token` at the screen seam: a join invitation shows the business's
 * name and takes only email and password; a new-business one also asks the business
 * name — both in the design's own words. An unusable invitation shows the fixed
 * "Esta invitación ya no sirve" (plan, "Gone records": the override for
 * `account.invitation_not_usable`), not the generic gone notice. Every mount logs out
 * first, through the backend, before the lookup. Every other refusal on accept is
 * dispatched through `refusals.ts`, never a raw code comparison.
 */

import { INVITATION, ONBOARDING, pathTo } from '../routes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { loadBundle } from '../../scripts/i18n/loadBundle'
import { BUSINESS_NAME_INVALID_MESSAGE } from '../copy/settings'
import { resolveKey } from '../i18n/resolve'
import Invitacion from './Invitacion'

const en = loadBundle('en')
const word = (key: string, args?: Record<string, string>): string => resolveKey(en, key, args)
const dated = (key: string, date: string): string => word(key, { date })

const EMAIL = word('auth:emailAddress')
const PASSWORD = word('auth:password')
const BUSINESS_NAME = word('common:businessName')
const CREATE = word('auth:createTheBusiness')
const join = (business: string): string => word('auth:joinBusiness', { business })
const EMAIL_INVALID_MESSAGE = word('auth:enterValidEmail')
const GENERIC_REFUSAL_MESSAGE = word('refusals:generic')
const NOT_USABLE_TITLE = word('auth:notUsableTitle')
const RETRY_MESSAGE = word('common:genericError')

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function noContent(): Response {
  return new Response(null, { status: 204 })
}

function renderInvitacion(token = 'tok123') {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[pathTo(INVITATION, { token })]}>
        <Routes>
          <Route path={INVITATION} element={<Invitacion />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('logs out before looking the invitation up, and asks only email and password to join', async () => {
  const calls: string[] = []
  const fetchMock = vi.fn((url: string) => {
    calls.push(String(url))
    if (url === '/auth/logout') return Promise.resolve(noContent())
    return Promise.resolve(
      jsonResponse(200, {
        kind: 'join_business',
        business_name: 'La Esquina',
        expires_at: '2026-10-09T00:00:00Z',
      }),
    )
  })
  vi.stubGlobal('fetch', fetchMock)

  renderInvitacion()

  expect(await screen.findByText('La Esquina')).toBeInTheDocument()
  expect(screen.getByText(word('auth:youWereInvitedTo'))).toBeInTheDocument()
  expect(
    screen.getByText(word('auth:createYourUser')),
  ).toBeInTheDocument()
  expect(calls).toEqual(['/auth/logout', '/invitations/tok123'])
  expect(screen.queryByLabelText(BUSINESS_NAME)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: join('La Esquina') })).toBeInTheDocument()
  expect(screen.getByText(dated('auth:expiryJoin', '09/10'))).toBeInTheDocument()
})

test('a new-business invitation also asks for the business name, in the design\'s own words', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      return Promise.resolve(
        jsonResponse(200, { kind: 'new_business', business_name: null, expires_at: '2026-10-09T00:00:00Z' }),
      )
    }),
  )

  renderInvitacion()

  expect(await screen.findByText(word('auth:validInvitation'))).toBeInTheDocument()
  expect(screen.getByText(word('auth:setUpYourBusiness'))).toBeInTheDocument()
  expect(screen.getByText(word('auth:nameItAndCreate'))).toBeInTheDocument()
  expect(screen.getByLabelText(BUSINESS_NAME)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: CREATE })).toBeInTheDocument()
  expect(screen.getByText(dated('auth:expiryNewBusiness', '09/10'))).toBeInTheDocument()
})

test('a join invitation with no business name shows the join expiry line and reads "Join null"', async () => {
  lookupAs({ kind: 'join_business', business_name: null })

  renderInvitacion()

  expect(await screen.findByRole('button', { name: join('null') })).toBeInTheDocument()
  expect(screen.getByText(dated('auth:expiryJoin', '09/10'))).toBeInTheDocument()
  expect(screen.queryByText(dated('auth:expiryNewBusiness', '09/10'))).not.toBeInTheDocument()
})

test('a new-business invitation shows its own expiry line, never the join one', async () => {
  lookupAs({ kind: 'new_business', business_name: null }, '2026-03-21T00:00:00Z')

  renderInvitacion()

  expect(await screen.findByText(dated('auth:expiryNewBusiness', '21/03'))).toBeInTheDocument()
  expect(screen.queryByText(dated('auth:expiryJoin', '21/03'))).not.toBeInTheDocument()
})

test('a refused business name shows the sentence Settings shows for it', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      if (url.endsWith('/accept')) {
        return Promise.resolve(
          jsonResponse(422, { detail: 'bad name', code: 'account.business_name_invalid' }),
        )
      }
      return Promise.resolve(
        jsonResponse(200, { kind: 'new_business', business_name: null, expires_at: '2026-10-09T00:00:00Z' }),
      )
    }),
  )

  renderInvitacion()

  await userEvent.type(await screen.findByLabelText(EMAIL), 'ana@x.com')
  await userEvent.type(screen.getByLabelText(PASSWORD), 'secreta123')
  await userEvent.type(screen.getByLabelText(BUSINESS_NAME), 'La Huerta')
  await userEvent.click(screen.getByRole('button', { name: CREATE }))

  expect(await screen.findByRole('alert')).toHaveTextContent(BUSINESS_NAME_INVALID_MESSAGE)
})

test('an unusable invitation shows the fixed notice, not the form', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      return Promise.resolve(
        jsonResponse(404, { detail: 'gone', code: 'account.invitation_not_usable' }),
      )
    }),
  )

  renderInvitacion()

  expect(await screen.findByText(NOT_USABLE_TITLE)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Join/ })).not.toBeInTheDocument()
})

test('a refusal named by the contract (account.email_invalid) shows its own inline message', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      if (url === '/invitations/tok123') {
        return Promise.resolve(
          jsonResponse(200, {
            kind: 'join_business',
            business_name: 'La Esquina',
            expires_at: '2026-10-09T00:00:00Z',
          }),
        )
      }
      if (init?.method === 'POST') {
        return Promise.resolve(
          jsonResponse(422, { detail: 'not an email', code: 'account.email_invalid' }),
        )
      }
      throw new Error(`unexpected request: ${url}`)
    }),
  )

  renderInvitacion()

  // Uppercase still passes the input's own `type="email"` constraint validation; the
  // backend's stricter rule (lowercased, trimmed) is what actually refuses it.
  await userEvent.type(await screen.findByLabelText(EMAIL), 'ANA@X.COM')
  await userEvent.type(screen.getByLabelText(PASSWORD), 'secreta123')
  await userEvent.click(screen.getByRole('button', { name: join('La Esquina') }))

  expect(await screen.findByRole('alert')).toHaveTextContent(EMAIL_INVALID_MESSAGE)
})

test('an unmapped refusal (RequestInvalid) shows the generic inline message, never the retry banner', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      if (url === '/invitations/tok123') {
        return Promise.resolve(
          jsonResponse(200, {
            kind: 'join_business',
            business_name: 'La Esquina',
            expires_at: '2026-10-09T00:00:00Z',
          }),
        )
      }
      if (init?.method === 'POST') {
        return Promise.resolve(jsonResponse(422, { detail: 'bad request', code: 'RequestInvalid' }))
      }
      throw new Error(`unexpected request: ${url}`)
    }),
  )

  renderInvitacion()

  await userEvent.type(await screen.findByLabelText(EMAIL), 'ana@x.com')
  await userEvent.type(screen.getByLabelText(PASSWORD), 'secreta123')
  await userEvent.click(screen.getByRole('button', { name: join('La Esquina') }))

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_REFUSAL_MESSAGE)
})

test('a server error on accepting shows the generic retry, never a refusal', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      if (url === '/invitations/tok123') {
        return Promise.resolve(
          jsonResponse(200, {
            kind: 'join_business',
            business_name: 'La Esquina',
            expires_at: '2026-10-09T00:00:00Z',
          }),
        )
      }
      if (init?.method === 'POST') {
        return Promise.resolve(new Response('internal error', { status: 500 }))
      }
      throw new Error(`unexpected request: ${url}`)
    }),
  )

  renderInvitacion()

  await userEvent.type(await screen.findByLabelText(EMAIL), 'ana@x.com')
  await userEvent.type(screen.getByLabelText(PASSWORD), 'secreta123')
  await userEvent.click(screen.getByRole('button', { name: join('La Esquina') }))

  expect(await screen.findByRole('alert')).toHaveTextContent(RETRY_MESSAGE)
})

test('a server error on the lookup itself shows the generic retry, not a refusal', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      return Promise.resolve(new Response('internal error', { status: 500 }))
    }),
  )

  renderInvitacion()

  expect(await screen.findByText(RETRY_MESSAGE)).toBeInTheDocument()
  expect(screen.queryByText(GENERIC_REFUSAL_MESSAGE)).not.toBeInTheDocument()
})

test('shows the Cargando progressbar, and no text of its own, while the lookup is pending', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)))
  renderInvitacion()

  expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
})

async function acceptAs(kind: 'new_business' | 'join_business'): Promise<void> {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      if (url.endsWith('/accept')) return Promise.resolve(jsonResponse(200, {}))
      return Promise.resolve(
        jsonResponse(200, {
          kind,
          business_name: kind === 'join_business' ? 'La Esquina' : null,
          expires_at: '2026-10-09T00:00:00Z',
        }),
      )
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[pathTo(INVITATION, { token: 'tok123' })]}>
        <Routes>
          <Route path={INVITATION} element={<Invitacion />} />
          <Route index element={<span>pantalla inicio</span>} />
          <Route path={ONBOARDING} element={<span>pantalla onboarding</span>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await userEvent.type(await screen.findByLabelText(EMAIL), 'ana@x.com')
  await userEvent.type(screen.getByLabelText(PASSWORD), 'secreta123')
  if (kind === 'new_business') await userEvent.type(screen.getByLabelText(BUSINESS_NAME), 'La Huerta')
  await userEvent.click(screen.getByRole('button', { name: kind === 'new_business' ? CREATE : join('La Esquina') }))
}

test('accepting a new-business invitation lands in the Onboarding', async () => {
  await acceptAs('new_business')

  expect(await screen.findByText('pantalla onboarding')).toBeInTheDocument()
})

test('accepting a join invitation still lands on Inicio', async () => {
  await acceptAs('join_business')

  expect(await screen.findByText('pantalla inicio')).toBeInTheDocument()
})

function lookupAs(
  body: { kind: string; business_name: string | null } | null,
  expiresAt = '2026-10-09T00:00:00Z',
): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/auth/logout') return Promise.resolve(noContent())
      if (body === null) return Promise.resolve(jsonResponse(404, { detail: 'gone', code: 'account.invitation_not_usable' }))
      return Promise.resolve(jsonResponse(200, { ...body, expires_at: expiresAt }))
    }),
  )
}

test.each([
  ['joining a business', { kind: 'join_business', business_name: 'La Esquina' }, 'La Esquina'],
  ['a new business', { kind: 'new_business', business_name: null }, word('auth:setUpYourBusiness')],
  ['an unusable invitation', null, NOT_USABLE_TITLE],
])('shows the brand lockup above the title for %s', async (_name, body, title) => {
  lookupAs(body)

  renderInvitacion()

  const main = screen.getByRole('main')
  const heading = await within(main).findByRole('heading', { name: title })
  const brand = within(main).getByRole('img', { name: 'apostrophe' })
  expect(brand).toHaveTextContent('apostrophe\u2019')
  expect(brand.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('shows no brand while the lookup is pending', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)))

  renderInvitacion()

  expect(within(screen.getByRole('main')).queryByRole('img', { name: 'apostrophe' })).not.toBeInTheDocument()
})
