/**
 * `CatalogMessageGroup` at the screen seam (plan, "Catalog message"; `catalog.md`): the
 * header and footer, inline refusals that keep what was typed, and the unsaved-changes rule
 * measured against what the server last accepted. The API is faked at `fetch`, never mocked
 * deeper (CODING_STANDARDS §10).
 */

import { SETTINGS, SETTINGS_CATALOG_MESSAGE } from '../../routes'
import { inAppState } from '../../components/inAppState'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Catalog } from '../../api/catalog'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import { SIN_CONEXION_MENSAJE } from '../../copy/common'
import { expectIconAndTextRule } from '../../test/iconAndTextRule'
import CatalogMessageGroup from './CatalogMessageGroup'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'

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

const CATALOG: Catalog = {
  text: null,
  header: '🌿 **CATÁLOGO** 🌿',
  footer: '📩 Consultas y pedidos por privado.',
  catalog_language: 'english',
  products: [],
}

const STORED_SPANISH: Catalog = { ...CATALOG, catalog_language: 'spanish' }

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderGroup(fetchMock: ReturnType<typeof vi.fn>): QueryClient {
  const client = new QueryClient()
  vi.stubGlobal('fetch', fetchMock)
  const router = createMemoryRouter(
    [
      {
        element: <Provide />,
        children: [
          { path: SETTINGS, element: <div>Lista de grupos</div> },
          { path: SETTINGS_CATALOG_MESSAGE, element: <CatalogMessageGroup /> },
        ],
      },
    ],
    {
      initialEntries: [SETTINGS, { pathname: SETTINGS_CATALOG_MESSAGE, state: inAppState({ pathname: SETTINGS }) }],
      initialIndex: 1,
    },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return client
}

type Sent = Pick<Catalog, 'header' | 'footer' | 'catalog_language'>

function serving(put?: (body: Sent) => Response, stored: Catalog = CATALOG) {
  return vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT' && url === '/catalog/header-footer' && put !== undefined) {
      return Promise.resolve(put(JSON.parse(String(init.body)) as Sent))
    }
    return Promise.resolve(jsonResponse(200, stored))
  })
}

async function type(label: string, text: string): Promise<void> {
  const field = screen.getByLabelText(label)
  await userEvent.clear(field)
  await userEvent.type(field, text)
}

test('shows the saved header and footer in two multi-line fields', async () => {
  renderGroup(serving())

  const header = await screen.findByLabelText('Header')
  expect(header).toHaveValue('🌿 **CATÁLOGO** 🌿')
  expect(header.tagName).toBe('TEXTAREA')
  expect(screen.getByLabelText('Footer')).toHaveValue('📩 Consultas y pedidos por privado.')
})

test('saving sends the header, the footer and the language, and shows the fixed toast', async () => {
  const fetchMock = serving((body) => jsonResponse(200, { ...CATALOG, ...body }))
  renderGroup(fetchMock)
  await screen.findByLabelText('Header')

  await type('Header', 'Nuevo encabezado')
  await type('Footer', 'Nuevo pie')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByText('Catalog saved')).toBeInTheDocument()
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
  expect(JSON.parse(String(put?.[1]?.body))).toEqual({
    header: 'Nuevo encabezado',
    footer: 'Nuevo pie',
    catalog_language: 'english',
  })
})

test('a blank header and footer are saved as they are', async () => {
  const fetchMock = serving((body) => jsonResponse(200, { ...CATALOG, ...body }))
  renderGroup(fetchMock)
  await screen.findByLabelText('Header')

  await userEvent.clear(screen.getByLabelText('Header'))
  await userEvent.clear(screen.getByLabelText('Footer'))
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByText('Catalog saved')).toBeInTheDocument()
})

test('a too-long header shows inline and keeps what was typed', async () => {
  renderGroup(serving(() => jsonResponse(422, { code: 'catalog.header_too_long' })))
  await screen.findByLabelText('Header')

  await type('Header', 'demasiado')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByText('The header is too long')).toBeInTheDocument()
  expect(screen.getByLabelText('Header')).toHaveValue('demasiado')
  expect(screen.queryByText('Catalog saved')).not.toBeInTheDocument()
})

test('a too-long footer shows inline and keeps what was typed', async () => {
  renderGroup(serving(() => jsonResponse(422, { code: 'catalog.footer_too_long' })))
  await screen.findByLabelText('Footer')

  await type('Footer', 'demasiado')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByText('The footer is too long')).toBeInTheDocument()
  expect(screen.getByLabelText('Footer')).toHaveValue('demasiado')
})

test('a dropped network shows "Sin conexión" and keeps what was typed', async () => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) =>
    init?.method === 'PUT' && url === '/catalog/header-footer'
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve(jsonResponse(200, CATALOG)),
  )
  renderGroup(fetchMock)
  await screen.findByLabelText('Header')

  await type('Header', 'Nuevo')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(screen.getByLabelText('Header')).toHaveValue('Nuevo')
})

test('an untouched group closes at once', async () => {
  renderGroup(serving())
  await screen.findByLabelText('Header')

  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
})

test('closing with unsaved changes asks first, and keeping stays on the group', async () => {
  renderGroup(serving())
  await screen.findByLabelText('Header')
  await type('Footer', 'Sin guardar')

  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Discard the message?')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'No, keep editing' }))
  expect(screen.getByLabelText('Footer')).toHaveValue('Sin guardar')
  expect(screen.queryByText('Lista de grupos')).not.toBeInTheDocument()
})

test('discarding leaves the group', async () => {
  renderGroup(serving())
  await screen.findByLabelText('Header')
  await type('Footer', 'Sin guardar')

  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, discard it' }))

  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
})

test('after saving, dirty is measured against what the server accepted, not the query cache', async () => {
  const client = renderGroup(
    serving((body) => jsonResponse(200, { ...CATALOG, ...body })),
  )
  await screen.findByLabelText('Header')

  await type('Footer', 'Guardado')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))
  await screen.findByText('Catalog saved')
  // The cache moves to something else entirely (a refetch, a partner's edit): the group's
  // `accepted` is the PUT answer, so closing is still at once.
  act(() => {
    client.setQueryData(keys.catalog(), { ...CATALOG, header: 'Otro', footer: 'Otro' })
  })
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  await waitFor(() => expect(screen.getByText('Lista de grupos')).toBeInTheDocument())
  expect(screen.queryByText('Discard the message?')).not.toBeInTheDocument()
})

test('after saving, a real change asks again', async () => {
  renderGroup(serving((body) => jsonResponse(200, { ...CATALOG, ...body })))
  await screen.findByLabelText('Header')

  await type('Footer', 'Guardado')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))
  await screen.findByText('Catalog saved')
  await type('Footer', 'Otra vez')
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(await screen.findByText('Discard the message?')).toBeInTheDocument()
})

test('the header and footer fields never carry maxLength: the backend counts the 500', async () => {
  renderGroup(serving())
  const header = await screen.findByLabelText('Header')

  expect(header).not.toHaveAttribute('maxlength')
  expect(screen.getByLabelText('Footer')).not.toHaveAttribute('maxlength')
})

test('the group follows the icon and text rule, with a saved header and footer and with none', async () => {
  renderGroup(serving())
  await screen.findByLabelText('Header')
  expectIconAndTextRule(document.body)
})

test('with no varieties and an empty header and footer the group still follows the rule', async () => {
  renderGroup(vi.fn(() => Promise.resolve(jsonResponse(200, { ...CATALOG, header: '', footer: '' }))))
  expect(await screen.findByLabelText('Header')).toHaveValue('')
  expectIconAndTextRule(document.body)
})

const option = (name: 'English' | 'Spanish') => screen.getByRole('radio', { name })

test('a stored Spanish is selected, above both fields, under the group name the label shows', async () => {
  renderGroup(vi.fn(() => Promise.resolve(jsonResponse(200, STORED_SPANISH))))

  const group = await screen.findByRole('radiogroup', { name: 'Catalog language' })
  expect(screen.getByText('Catalog language')).toBeVisible()
  expect(option('Spanish')).toBeChecked()
  expect(option('English')).not.toBeChecked()
  for (const label of ['Header', 'Footer']) {
    const field = screen.getByLabelText(label)
    expect(group.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  }
})

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save the message' }))
const close = () => userEvent.click(screen.getByRole('button', { name: 'Close' }))

test('changing only the language asks before leaving', async () => {
  renderGroup(serving())
  await screen.findByRole('radiogroup', { name: 'Catalog language' })

  await userEvent.click(option('Spanish'))
  await close()

  expect(await screen.findByText('Discard the message?')).toBeInTheDocument()
  expect(screen.queryByText('Lista de grupos')).not.toBeInTheDocument()
})

test('going back to the saved language leaves without asking', async () => {
  renderGroup(serving())
  await screen.findByRole('radiogroup', { name: 'Catalog language' })

  await userEvent.click(option('Spanish'))
  await userEvent.click(option('English'))
  await close()

  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
  expect(screen.queryByText('Discard the message?')).not.toBeInTheDocument()
})

for (const [what, put, message] of [
  ['a refused save', () => jsonResponse(422, { code: 'catalog.header_too_long' }), 'The header is too long'],
  [
    'an offline save',
    (): Response => {
      throw new TypeError('Failed to fetch')
    },
    SIN_CONEXION_MENSAJE,
  ],
] as const) {
  test(`${what} keeps the choice and both texts, and choosing again clears its message`, async () => {
    renderGroup(serving(put))
    await screen.findByRole('radiogroup', { name: 'Catalog language' })
    await type('Header', 'Encabezado nuevo')
    await type('Footer', 'Pie nuevo')
    await userEvent.click(option('Spanish'))

    await save()

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(option('Spanish')).toBeChecked()
    expect(screen.getByLabelText('Header')).toHaveValue('Encabezado nuevo')
    expect(screen.getByLabelText('Footer')).toHaveValue('Pie nuevo')

    await userEvent.click(option('English'))
    expect(screen.queryByText(message)).not.toBeInTheDocument()
  })
}

test('choosing a language clears the previous toast', async () => {
  renderGroup(serving((body) => jsonResponse(200, { ...CATALOG, ...body })))
  await screen.findByRole('radiogroup', { name: 'Catalog language' })
  await userEvent.click(option('Spanish'))
  await save()
  expect(await screen.findByText('Catalog saved')).toBeInTheDocument()

  await userEvent.click(option('English'))

  expect(screen.queryByText('Catalog saved')).not.toBeInTheDocument()
})

test('after saving, the choice, the texts and the baseline are the PUT answer', async () => {
  // The answer differs from what was sent: the screen shows what the server said it stored.
  const answer: Catalog = { ...CATALOG, header: 'Del servidor', catalog_language: 'english' }
  renderGroup(serving(() => jsonResponse(200, answer), STORED_SPANISH))
  await screen.findByRole('radiogroup', { name: 'Catalog language' })
  await type('Header', 'Escrito')

  await save()
  await screen.findByText('Catalog saved')

  expect(option('English')).toBeChecked()
  expect(screen.getByLabelText('Header')).toHaveValue('Del servidor')
  await close()
  expect(await screen.findByText('Lista de grupos')).toBeInTheDocument()
})

test('no language option shows while the stored value is being read', () => {
  renderGroup(vi.fn(() => new Promise<Response>(() => undefined)))

  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  expect(screen.queryByRole('radio')).not.toBeInTheDocument()
})

for (const [what, read, message] of [
  ['a server error', () => Promise.resolve(jsonResponse(500, { detail: 'boom' })), /Something went wrong/],
  ['a dropped network', () => Promise.reject(new TypeError('Failed to fetch')), SIN_CONEXION_MENSAJE],
] as const) {
  test(`a read that fails with ${what} shows its message and no language option`, async () => {
    renderGroup(vi.fn(read))

    // The default client retries a failed read, so the message takes a while.
    expect(await screen.findByText(message, undefined, { timeout: 15000 })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  }, 20000)
}
