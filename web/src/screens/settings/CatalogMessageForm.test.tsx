/**
 * `CatalogMessageForm` at the component seam: the header and footer form body that Configuración
 * and the Onboarding both draw. It saves through the owner's route, tells its host when a save
 * went through (`onSaved`) and when what is typed differs from what the server last accepted
 * (`onDirtyChange`). The API is faked at `fetch` (CODING_STANDARDS §10).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { SIN_CONEXION_MENSAJE } from '../../copy/common'
import { FOOTER_TOO_LONG_MESSAGE, HEADER_TOO_LONG_MESSAGE } from '../../copy/settings'
import { stubViewport } from '../../test-viewport'
import CatalogMessageForm from './CatalogMessageForm'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const CATALOG = {
  text: null,
  header: '🌿 **CATÁLOGO** 🌿',
  footer: '📩 Consultas y pedidos por privado.',
  products: [],
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

interface Sent {
  header: string
  footer: string
}

function renderForm(put?: (body: Sent) => Response, submitLabel?: string, actions: 'pinned' | 'inline' = 'inline') {
  const puts: Sent[] = []
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT' && url === '/catalog/header-footer' && put !== undefined) {
      const body = JSON.parse(String(init.body)) as Sent
      puts.push(body)
      return new Promise<Response>((resolve) => resolve(put(body)))
    }
    return Promise.resolve(jsonResponse(200, CATALOG))
  })
  vi.stubGlobal('fetch', fetchMock)
  const onSaved = vi.fn()
  const onDirtyChange = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CatalogMessageForm
        onSaved={onSaved}
        onDirtyChange={onDirtyChange}
        submitLabel={submitLabel}
        actions={actions}
      />
    </QueryClientProvider>,
  )
  return { puts, onSaved, onDirtyChange }
}

test('with no submitLabel the button reads "Save the message", as Configuración draws it', async () => {
  renderForm()

  expect(await screen.findByRole('button', { name: 'Save the message' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})

test('a submitLabel renames the button and it still saves through the owner route', async () => {
  const { puts, onSaved } = renderForm((body) => jsonResponse(200, { ...CATALOG, ...body }), 'Save')

  await userEvent.type(await screen.findByLabelText('Footer'), '!')
  expect(screen.queryByRole('button', { name: 'Save the message' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(puts).toEqual([{ header: CATALOG.header, footer: `${CATALOG.footer}!` }])
})

test('saves through the owner route, calls onSaved and shows the toast', async () => {
  const { puts, onSaved } = renderForm((body) => jsonResponse(200, { ...CATALOG, ...body }))

  const header = await screen.findByLabelText('Header')
  await userEvent.clear(header)
  await userEvent.type(header, 'Hola')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByText('Catalog saved')).toBeInTheDocument()
  expect(puts).toEqual([{ header: 'Hola', footer: CATALOG.footer }])
  expect(onSaved).toHaveBeenCalledTimes(1)
})

test('reports dirty while the fields differ from what the server accepted, and clean after a save', async () => {
  const { onDirtyChange } = renderForm((body) => jsonResponse(200, { ...CATALOG, ...body }))

  const footer = await screen.findByLabelText('Footer')
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)

  await userEvent.type(footer, '!')
  await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true))

  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))
  await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false))
})

test('a refusal shows inline, keeps what was typed and does not call onSaved', async () => {
  const { onSaved, onDirtyChange } = renderForm(() =>
    jsonResponse(422, { code: 'catalog.header_too_long' }),
  )

  const header = await screen.findByLabelText('Header')
  await userEvent.type(header, ' de más')
  await userEvent.click(screen.getByRole('button', { name: 'Save the message' }))

  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(header).toHaveValue(`${CATALOG.header} de más`)
  expect(onSaved).not.toHaveBeenCalled()
  expect(onDirtyChange).toHaveBeenLastCalledWith(true)
})

const saveButton = () => screen.findByRole('button', { name: 'Save the message' })

test('pinned on the phone, the button sits in the pinned row and still saves', async () => {
  stubViewport('phone')
  const { puts, onSaved } = renderForm((body) => jsonResponse(200, { ...CATALOG, ...body }), undefined, 'pinned')

  expect((await saveButton()).parentElement).toHaveClass('pinned-actions__row')
  await userEvent.click(await saveButton())

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(puts).toHaveLength(1)
})

const tooLong = (body: Sent) =>
  jsonResponse(422, {
    code: body.header.endsWith('!') ? 'catalog.header_too_long' : 'catalog.footer_too_long',
  })

/** A header refusal, then, with the header put right, a footer refusal. */
async function refuseHeaderThenFooter(): Promise<void> {
  const header = await screen.findByLabelText('Header')
  await userEvent.type(header, '!')
  await userEvent.click(await saveButton())
  await screen.findByText(HEADER_TOO_LONG_MESSAGE)
  await userEvent.type(header, '{Backspace}')
  await userEvent.click(await saveButton())
  await screen.findByText(FOOTER_TOO_LONG_MESSAGE)
}

test('pinned on the phone, a header refusal and then a footer one are each scrolled into view', async () => {
  stubViewport('phone')
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  renderForm(tooLong, undefined, 'pinned')

  await refuseHeaderThenFooter()

  const footerRefusal = screen.getByText(FOOTER_TOO_LONG_MESSAGE)
  expect(scroll).toHaveBeenCalledTimes(2)
  expect(scroll.mock.contexts[1]).toBe(footerRefusal)
  expect(footerRefusal).not.toHaveFocus()
  expect((await saveButton()).parentElement).not.toContainElement(footerRefusal)
})

for (const [viewport, actions] of [
  ['computer', 'pinned'],
  ['phone', 'inline'],
] as const) {
  test(`${actions} on the ${viewport}, neither field refusal scrolls anything`, async () => {
    stubViewport(viewport)
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    renderForm(tooLong, undefined, actions)

    await refuseHeaderThenFooter()

    expect(scroll).not.toHaveBeenCalled()
  })
}

/** The elements come one after the other in the document. */
function expectInOrder(...elements: HTMLElement[]): void {
  elements.slice(1).forEach((element, index) => {
    const previous = elements[index] as HTMLElement
    expect(previous.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
}

for (const [what, put, message] of [
  ['a server error', () => jsonResponse(500, { detail: 'boom' }), ERROR_GENERICO_MENSAJE],
  [
    'a dropped network',
    (): Response => {
      throw new TypeError('network error')
    },
    SIN_CONEXION_MENSAJE,
  ],
] as const) {
  test(`pinned on the phone, ${what} is drawn in the row, above the button`, async () => {
    stubViewport('phone')
    renderForm(put, undefined, 'pinned')

    await userEvent.click(await saveButton())

    const error = await screen.findByText(message)
    expect((await saveButton()).parentElement).toContainElement(error)
    expectInOrder(screen.getByLabelText('Footer'), error, await saveButton())
  })
}

test('pinned on the computer there is no pinned row and the order is as before', async () => {
  stubViewport('computer')
  renderForm(() => jsonResponse(500, { detail: 'boom' }), undefined, 'pinned')

  await userEvent.click(await saveButton())

  const error = await screen.findByText(ERROR_GENERICO_MENSAJE)
  expect((await saveButton()).parentElement).not.toHaveClass('pinned-actions__row')
  expectInOrder(screen.getByLabelText('Footer'), error, await saveButton())
})

test('inline on the phone there is no pinned row', async () => {
  stubViewport('phone')
  renderForm(undefined, undefined, 'inline')

  expect((await saveButton()).parentElement).not.toHaveClass('pinned-actions__row')
  expect(document.documentElement.style.getPropertyValue('--pinned-actions-height')).toBe('')
})
