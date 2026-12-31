/**
 * `AccountGroup` at the screen seam (plan, "Your account"; `accounts.md`): "Change password"
 * and "Sign out". The API is faked at `fetch`, never mocked deeper (CODING_STANDARDS §10).
 */

import { LOGIN, SETTINGS, SETTINGS_ACCOUNT } from '../../routes'
import { inAppState } from '../../components/inAppState'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { queryClient as appQueryClient } from '../../queryClient'
import { SHOWN_EN } from '../../test/shownLanguage'
import { SIN_CONEXION_MENSAJE } from '../../copy/common'
import { loadBundle } from '../../../scripts/i18n/loadBundle'
import { resolveKey } from '../../i18n/resolve'
import AccountGroup from './AccountGroup'
import { PASSWORD_CHANGED_SUCCESS } from '../../copy/settings'
import { expectIconAndTextRule } from '../../test/iconAndTextRule'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'

const en = loadBundle('en')
const word = (key: string): string => resolveKey(en, key)

const CURRENT_PASSWORD = word('auth:currentPassword')
const NEW_PASSWORD = word('auth:newPassword')
const WRONG_CURRENT_PASSWORD_MESSAGE = word('auth:currentPasswordWrong')
const WEAK_PASSWORD_MESSAGE = word('auth:weakPasswordMessage')
const BRAKE_MESSAGE = word('auth:brakeMessage')
const GENERIC_REFUSAL_MESSAGE = word('refusals:generic')

function noContent(): Response {
  return new Response(null, { status: 204 })
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const ME: Me = { email: 'vos@lahuerta.com', business_name: 'La Huerta', today: '2026-10-02', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function Provide() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

const BUSINESS = {
  name: 'La Huerta',
  users: [{ email: 'vos@lahuerta.com' }, { email: 'juli@lahuerta.com' }],
}

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderAccount(fetchMock: ReturnType<typeof vi.fn>): QueryClient {
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient()
  const router = createMemoryRouter(
    [
      {
        element: <Provide />,
        children: [
          { path: SETTINGS, element: <div>Lista de grupos</div> },
          { path: SETTINGS_ACCOUNT, element: <AccountGroup /> },
        ],
      },
      { path: LOGIN, element: <div>Pantalla de entrada</div> },
    ],
    {
      initialEntries: [SETTINGS, { pathname: SETTINGS_ACCOUNT, state: inAppState({ pathname: SETTINGS }) }],
      initialIndex: 1,
    },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return queryClient
}

test('logging out posts to /auth/logout, clears the query cache and navigates to Entrar', async () => {
  const calls: string[] = []
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    if (url === '/auth/logout') return Promise.resolve(noContent())
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  const queryClient = renderAccount(fetchMock)
  await screen.findByRole('button', { name: 'Sign out' })
  queryClient.setQueryData(['something-else'], { stale: true })

  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

  expect(await screen.findByText('Pantalla de entrada')).toBeInTheDocument()
  expect(calls).toContain('POST /auth/logout')
  expect(queryClient.getQueryData(['something-else'])).toBeUndefined()
})

test('the password sheet tells the password manager which field is which', async () => {
  renderAccount(vi.fn(() => Promise.resolve(jsonResponse(200, BUSINESS))))

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))

  expect(screen.getByLabelText(CURRENT_PASSWORD)).toHaveAttribute('autocomplete', 'current-password')
  expect(screen.getByLabelText(NEW_PASSWORD)).toHaveAttribute('autocomplete', 'new-password')
})

test('changing the password shows the fixed toast and closes the sheet, with no data', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/auth/password') {
      return Promise.resolve(jsonResponse(200, { token: 'tok' }))
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderAccount(fetchMock)

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const sheet = within(screen.getByRole('presentation'))
  await userEvent.type(screen.getByLabelText(CURRENT_PASSWORD), 'viejaclave123')
  await userEvent.type(screen.getByLabelText(NEW_PASSWORD), 'nuevaclave123')
  await userEvent.click(sheet.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(PASSWORD_CHANGED_SUCCESS)).toBeInTheDocument()
  expect(screen.queryByLabelText(CURRENT_PASSWORD)).not.toBeInTheDocument()
})

test('a wrong current password clears it inline and keeps the new one, never navigating to Entrar', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/auth/password') {
      return Promise.resolve(
        jsonResponse(422, { detail: 'wrong', code: 'account.current_password_wrong' }),
      )
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderAccount(fetchMock)

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const sheet = within(screen.getByRole('presentation'))
  const currentField = screen.getByLabelText(CURRENT_PASSWORD)
  const newField = screen.getByLabelText(NEW_PASSWORD)
  await userEvent.type(currentField, 'viejaequivocada')
  await userEvent.type(newField, 'nuevaclave123')
  await userEvent.click(sheet.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(WRONG_CURRENT_PASSWORD_MESSAGE)).toBeInTheDocument()
  expect(currentField).toHaveValue('')
  expect(newField).toHaveValue('nuevaclave123')
  expect(screen.queryByText('Pantalla de entrada')).not.toBeInTheDocument()
})

test('a short new password shows the invitation\'s own too-short text, keeping everything typed', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/auth/password') {
      return Promise.resolve(jsonResponse(422, { detail: 'short', code: 'account.password_weak' }))
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderAccount(fetchMock)

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const sheet = within(screen.getByRole('presentation'))
  await userEvent.type(screen.getByLabelText(CURRENT_PASSWORD), 'viejaclave123')
  await userEvent.type(screen.getByLabelText(NEW_PASSWORD), 'corta')
  await userEvent.click(sheet.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(WEAK_PASSWORD_MESSAGE)).toBeInTheDocument()
  expect(screen.getByLabelText(CURRENT_PASSWORD)).toHaveValue('viejaclave123')
})

test('a lock shows the login brake\'s own message, keeping everything typed', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/auth/password') {
      return Promise.resolve(jsonResponse(429, { detail: 'locked', code: 'account.login_locked' }))
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderAccount(fetchMock)

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const sheet = within(screen.getByRole('presentation'))
  await userEvent.type(screen.getByLabelText(CURRENT_PASSWORD), 'viejaclave123')
  await userEvent.type(screen.getByLabelText(NEW_PASSWORD), 'nuevaclave123')
  await userEvent.click(sheet.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(BRAKE_MESSAGE)).toBeInTheDocument()
  expect(screen.getByLabelText(NEW_PASSWORD)).toHaveValue('nuevaclave123')
})

test('an unmapped refusal (RequestInvalid) shows the generic refusal, keeping what was typed', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/auth/password') {
      return Promise.resolve(jsonResponse(422, { detail: 'bad request', code: 'RequestInvalid' }))
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderAccount(fetchMock)

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const sheet = within(screen.getByRole('presentation'))
  await userEvent.type(screen.getByLabelText(CURRENT_PASSWORD), 'viejaclave123')
  await userEvent.type(screen.getByLabelText(NEW_PASSWORD), 'nuevaclave123')
  await userEvent.click(sheet.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_REFUSAL_MESSAGE)
  expect(screen.getByLabelText(CURRENT_PASSWORD)).toHaveValue('viejaclave123')
  expect(screen.getByLabelText(NEW_PASSWORD)).toHaveValue('nuevaclave123')
})

test('the reveal control toggles the new-password field between hidden and shown', async () => {
  renderAccount(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const field = screen.getByLabelText(NEW_PASSWORD)
  expect(field).toHaveAttribute('type', 'password')

  await userEvent.click(screen.getByRole('button', { name: 'Show' }))
  expect(field).toHaveAttribute('type', 'text')
})

test('a dropped network while logging out shows "Sin conexión" and re-enables the button', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/auth/logout') return Promise.reject(new TypeError('network error'))
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderAccount(fetchMock)

  const button = await screen.findByRole('button', { name: 'Sign out' })
  await userEvent.click(button)

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(button).not.toBeDisabled()
})

test('an untouched group closes at once, with no confirmation, and "Close" never logs out', async () => {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS))
  renderAccount(fetchMock)

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalled()
})

test('Cambiar contraseña and Cerrar sesión are icon + text, "Close" the icon-only close', async () => {
  renderAccount(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  for (const name of ['Change password', 'Sign out']) {
    const button = await screen.findByRole('button', { name })
    expect(button).toHaveTextContent(name)
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  }
  const close = screen.getByRole('button', { name: 'Close' })
  expect(close).toHaveClass('boton-icono')
  expect(close).toHaveTextContent('')
  expect(screen.queryByText('Volver')).not.toBeInTheDocument()
  expectIconAndTextRule(document.body)
})

test('the password sheet follows the icon and text rule', async () => {
  renderAccount(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))
  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  await screen.findByLabelText(CURRENT_PASSWORD)

  expectIconAndTextRule(document.body)
})

describe('an error the password sheet catches', () => {
  // The stack of an error thrown under test names files that are not the app's, so it would be
  // ignored as foreign (see `errorReports/report.test.ts`).
  let stackTraceLimit: number
  beforeAll(() => {
    stackTraceLimit = Error.stackTraceLimit
    Error.stackTraceLimit = 0
  })
  afterAll(() => {
    Error.stackTraceLimit = stackTraceLimit
  })

  afterEach(() => {
    appQueryClient.clear()
  })

  test('an unexpected failure sends one report and shows the generic message', async () => {
    // The sender knows there is a Session by `me` in the app's own cache, not the harness's.
    appQueryClient.setQueryData(keys.me(), ME)
    const reports: string[] = []
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === '/error-reports') {
        reports.push(String(init?.body))
        return Promise.resolve(noContent())
      }
      // Resolving nothing makes `api/client.ts` throw a real `TypeError`.
      if (url === '/auth/password') return Promise.resolve(undefined as unknown as Response)
      return Promise.resolve(jsonResponse(200, BUSINESS))
    })
    renderAccount(fetchMock)

    await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
    const sheet = within(screen.getByRole('presentation'))
    await userEvent.type(screen.getByLabelText(CURRENT_PASSWORD), 'viejaclave123')
    await userEvent.type(screen.getByLabelText(NEW_PASSWORD), 'nuevaclave123')
    await userEvent.click(sheet.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(word('common:genericError'))
    await waitFor(() =>
      expect(reports.map((body) => (JSON.parse(body) as { kind: unknown }).kind)).toEqual(['TypeError']),
    )
    expect(reports.join()).not.toContain('viejaclave123')
    expect(reports.join()).not.toContain('nuevaclave123')
  })
})
