/**
 * `BusinessGroup` at the screen seam (plan, "Business"; `accounts.md`): renaming the
 * business, inline refusals, and the unsaved-changes rule measured against the name the
 * server last accepted. The API is faked at `fetch`, never mocked deeper (CODING_STANDARDS §10).
 */

import { LOGIN, SETTINGS, SETTINGS_BUSINESS } from '../../routes'
import { inAppState } from '../../components/inAppState'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { flipViewport, stubViewport } from '../../test-viewport'
import type { Viewport } from '../../routes'
import type { StoredLanguage } from '../../api/language'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { SIN_CONEXION_MENSAJE } from '../../copy/common'
import { expectIconAndTextRule } from '../../test/iconAndTextRule'
import BusinessGroup from './BusinessGroup'
import { BUSINESS_NAME_INVALID_MESSAGE, GENERIC_REFUSAL_MESSAGE, RENAME_SUCCESS } from '../../copy/settings'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const ME: Me = {
  email: 'vos@lahuerta.com',
  business_name: 'La Huerta',
  today: '2026-10-02',
  shown_language: SHOWN_EN,
  money: { symbol: '$', decimals: 0 },
}

function Provide() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

const BUSINESS = {
  name: 'La Huerta',
  language: 'en',
  selectable_languages: ['en'],
  users: [{ email: 'vos@lahuerta.com' }, { email: 'juli@lahuerta.com' }],
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderBusiness(fetchMock: ReturnType<typeof vi.fn>): QueryClient {
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient()
  const router = createMemoryRouter(
    [
      {
        element: <Provide />,
        children: [
          { path: SETTINGS, element: <div>Lista de grupos</div> },
          { path: SETTINGS_BUSINESS, element: <BusinessGroup /> },
        ],
      },
      { path: LOGIN, element: <div>Pantalla de entrada</div> },
    ],
    {
      initialEntries: [SETTINGS, { pathname: SETTINGS_BUSINESS, state: inAppState({ pathname: SETTINGS }) }],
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

test('shows the business name', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  expect(await screen.findByDisplayValue('La Huerta')).toBeInTheDocument()
})

test('has no link rows: Currency and decimals and Withdrawal reasons open from their own Settings rows', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  await screen.findByLabelText('Business name')
  expect(screen.queryByRole('link', { name: 'Currency and decimals' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Withdrawal reasons' })).toBeNull()
})

test('renaming the business shows the fixed success toast, never the name or an id', async () => {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse(200, { ...BUSINESS, name: 'La Huerta Nueva' }))
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderBusiness(fetchMock)

  const input = await screen.findByLabelText('Business name')
  await userEvent.clear(input)
  await userEvent.type(input, 'La Huerta Nueva')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(RENAME_SUCCESS)).toBeInTheDocument()
  expect(screen.getByDisplayValue('La Huerta Nueva')).toBeInTheDocument()
})

test('a rejected name keeps what was typed and shows the inline refusal, not a toast', async () => {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      return Promise.resolve(
        jsonResponse(422, { detail: 'blank', code: 'account.business_name_invalid' }),
      )
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderBusiness(fetchMock)

  const input = await screen.findByLabelText('Business name')
  await userEvent.clear(input)
  await userEvent.type(input, '   ')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(BUSINESS_NAME_INVALID_MESSAGE)
  expect(screen.queryByText(RENAME_SUCCESS)).not.toBeInTheDocument()
  expect(input).toHaveValue('   ')
})

test('a dropped network while renaming shows "Sin conexión", never the generic retry', async () => {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') return Promise.reject(new TypeError('network error'))
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderBusiness(fetchMock)

  const input = await screen.findByLabelText('Business name')
  await userEvent.clear(input)
  await userEvent.type(input, 'La Huerta Nueva')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
  expect(screen.queryByText(RENAME_SUCCESS)).not.toBeInTheDocument()
})

test('"Close" right after a save closes at once, with the refetch still pending: the saved name is not unsaved', async () => {
  let gets = 0
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse(200, { ...BUSINESS, name: 'La Huerta Nueva' }))
    }
    gets += 1
    return gets === 1 ? Promise.resolve(jsonResponse(200, BUSINESS)) : new Promise<Response>(() => undefined)
  })
  renderBusiness(fetchMock)

  const input = await screen.findByLabelText('Business name')
  await userEvent.clear(input)
  await userEvent.type(input, 'La Huerta Nueva')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(RENAME_SUCCESS)
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
  expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument()
})

test('a real change after a save asks before closing, and keeping it leaves what was typed', async () => {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse(200, { ...BUSINESS, name: 'La Huerta Nueva' }))
    }
    return Promise.resolve(jsonResponse(200, BUSINESS))
  })
  renderBusiness(fetchMock)

  const input = await screen.findByLabelText('Business name')
  await userEvent.clear(input)
  await userEvent.type(input, 'La Huerta Nueva')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(RENAME_SUCCESS)
  await userEvent.type(input, ' 2')
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Discard changes?')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'No, keep editing' }))
  expect(screen.getByLabelText('Business name')).toHaveValue('La Huerta Nueva 2')
  expect(screen.queryByText('Lista de grupos')).not.toBeInTheDocument()
})

test('an untouched name closes at once', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  await screen.findByDisplayValue('La Huerta')
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
})

test('the group follows the icon and text rule: a text-only submit and a link close', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))
  await screen.findByDisplayValue('La Huerta')

  expectIconAndTextRule(document.body)
})

const TWO_LANGUAGES = { ...BUSINESS, selectable_languages: ['en', 'de'] }

test('no language control with only English selectable', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  await screen.findByDisplayValue('La Huerta')
  expect(screen.queryByRole('radiogroup', { name: 'Language' })).not.toBeInTheDocument()
})

test('with more than one language selectable the control marks the stored one as current', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, TWO_LANGUAGES)))

  const group = await screen.findByRole('radiogroup', { name: 'Language' })
  expect(group).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true')
})

test('a stored language the Copy module has no texts for is plain text, never a radio, even if the server lists it', async () => {
  const stored = 'fr' as StoredLanguage
  renderBusiness(
    vi.fn().mockResolvedValue(
      jsonResponse(200, { ...BUSINESS, language: stored, selectable_languages: ['en', 'fr'] }),
    ),
  )

  const current = await screen.findByText('Current: fr')
  expect(current).not.toHaveAttribute('role')
  expect(current.closest('button')).toBeNull()
  expect(screen.queryByRole('radio', { name: 'fr' })).not.toBeInTheDocument()
  const group = screen.getByRole('radiogroup', { name: 'Language' })
  for (const radio of within(group).getAllByRole('radio')) {
    expect(radio).toHaveAttribute('aria-checked', 'false')
  }
  expect(screen.getByRole('radio', { name: 'English' })).toBeEnabled()
})

test('a shipped language that is stored shows no "Current:" line', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, TWO_LANGUAGES)))

  await screen.findByRole('radiogroup', { name: 'Language' })
  expect(screen.queryByText(/^Current:/)).not.toBeInTheDocument()
})

test('Settings → Business has no Phone country control: the country is chosen per number in the customer form', async () => {
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))

  expect(await screen.findByLabelText('Business name')).toBeInTheDocument()
  expect(screen.queryByText('Phone country')).not.toBeInTheDocument()
  expect(screen.queryByRole('radiogroup', { name: 'Phone country' })).not.toBeInTheDocument()
  expect(screen.queryByText(/numbers you type from now on/)).not.toBeInTheDocument()
})

/** Renders Business at a viewport, its save answered by `save`, and sends the typed name. */
async function saveName(viewport: Viewport, save: () => Promise<Response>) {
  stubViewport(viewport)
  const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === 'PATCH' ? save() : Promise.resolve(jsonResponse(200, BUSINESS)),
  )
  renderBusiness(fetchMock)
  const input = await screen.findByRole('textbox', { name: 'Business name' })
  await userEvent.type(input, ' Nueva')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  return { input, fetchMock }
}

/** The elements come one after the other in the document. */
function expectInOrder(...elements: HTMLElement[]): void {
  elements.slice(1).forEach((element, index) => {
    const previous = elements[index] as HTMLElement
    expect(previous.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
}

const refused = () => Promise.resolve(jsonResponse(422, { detail: 'blank', code: 'account.business_name_invalid' }))
const otherRefusal = () =>
  Promise.resolve(jsonResponse(422, { detail: 'no', code: 'business.language_not_selectable' }))
const failed = () => Promise.resolve(jsonResponse(500, { detail: 'boom' }))
const dropped = () => Promise.reject(new TypeError('network error'))

/** The row Save sits in; on the phone it is the pinned one. */
const saveRow = () => screen.getByRole('button', { name: 'Save' }).parentElement as HTMLElement

test('on the phone Save is in the pinned row and still submits the form', async () => {
  const { fetchMock } = await saveName('phone', () => Promise.resolve(jsonResponse(200, BUSINESS)))

  expect(await screen.findByText(RENAME_SUCCESS)).toBeInTheDocument()
  expect(saveRow()).toHaveClass('pinned-actions__row')
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(1)
})

test('on the phone the name refusal stays by its field, outside the pinned row, and is scrolled into view', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  const { input } = await saveName('phone', refused)

  const refusal = await screen.findByRole('alert')
  expect(refusal).toHaveTextContent(BUSINESS_NAME_INVALID_MESSAGE)
  expectInOrder(input, refusal, screen.getByRole('button', { name: 'Save' }))
  expect(saveRow()).not.toContainElement(refusal)
  expect(scroll.mock.contexts).toEqual([refusal])
})

test('on the phone a name refused again is scrolled into view again, and focus is not moved to it', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  await saveName('phone', refused)
  await screen.findByRole('alert')

  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2))
  const refusal = screen.getByRole('alert')
  expect(scroll.mock.contexts[1]).toBe(refusal)
  expect(refusal).not.toHaveFocus()
})

test('on the computer the name refusal stays by its field and nothing is scrolled', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  const { input } = await saveName('computer', refused)

  const refusal = await screen.findByRole('alert')
  expectInOrder(input, refusal, screen.getByRole('button', { name: 'Save' }))
  expect(scroll).not.toHaveBeenCalled()
})

for (const [what, save, message] of [
  ['a server error', failed, ERROR_GENERICO_MENSAJE],
  ['another refusal', otherRefusal, GENERIC_REFUSAL_MESSAGE],
] as const) {
  test(`on the phone ${what} is drawn once, in the pinned row above Save`, async () => {
    const { input } = await saveName('phone', save)

    const error = await screen.findByText(message)
    expect(screen.getAllByText(message)).toHaveLength(1)
    expect(saveRow()).toContainElement(error)
    expectInOrder(input, error, screen.getByRole('button', { name: 'Save' }))

    await userEvent.type(input, ' 2')
    expect(screen.queryByText(message)).not.toBeInTheDocument()
  })

  test(`on the computer ${what} is drawn once, inside the name's label above Save`, async () => {
    const { input } = await saveName('computer', save)

    const error = await screen.findByText(message)
    expect(screen.getAllByText(message)).toHaveLength(1)
    expect(error.closest('label')).toContainElement(input)
    expectInOrder(input, error, screen.getByRole('button', { name: /^Save/ }))
  })
}

test('saving again clears the previous generic error while the save is on its way', async () => {
  let answers = 0
  await saveName('phone', () => (++answers === 1 ? failed() : new Promise<Response>(() => undefined)))
  await screen.findByText(ERROR_GENERICO_MENSAJE)

  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
})

test('on the phone the offline notice is drawn once, in the pinned row above Save', async () => {
  const { input } = await saveName('phone', dropped)

  const notice = await screen.findByText(SIN_CONEXION_MENSAJE)
  expect(screen.getAllByText(SIN_CONEXION_MENSAJE)).toHaveLength(1)
  expect(saveRow()).toContainElement(notice)
  expectInOrder(input, notice, screen.getByRole('button', { name: 'Save' }))
})

test('on the computer the offline notice is drawn once, below Save', async () => {
  await saveName('computer', dropped)

  const notice = await screen.findByText(SIN_CONEXION_MENSAJE)
  expect(screen.getAllByText(SIN_CONEXION_MENSAJE)).toHaveLength(1)
  expectInOrder(screen.getByRole('button', { name: 'Save' }), notice)
})

test('crossing 900 px keeps the typed name and frees the space kept for the pinned row', async () => {
  stubViewport('phone')
  renderBusiness(vi.fn().mockResolvedValue(jsonResponse(200, BUSINESS)))
  const input = await screen.findByRole('textbox', { name: 'Business name' })
  await userEvent.type(input, ' Nueva')
  expect(document.documentElement.style.getPropertyValue('--pinned-actions-height')).not.toBe('')

  flipViewport('computer')

  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--pinned-actions-height')).toBe(''))
  expect(screen.getByRole('textbox', { name: 'Business name' })).toHaveValue('La Huerta Nueva')
})
