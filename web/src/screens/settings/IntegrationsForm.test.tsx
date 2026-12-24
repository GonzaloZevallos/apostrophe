/**
 * `IntegrationsForm` at the component seam, with no group chrome and the API faked at
 * `fetch`: a successful Probarlo tells its host (`onSaved`), a failed one shows its reason
 * and tells nobody, and Buscar mi chat marks the form dirty (`onDirtyChange`).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { PinnedCatalogSettings } from '../../api/pinnedCatalog'
import { SIN_CONEXION_MENSAJE } from '../../copy/common'
import { PREVIOUS_PIN_NOTICE } from '../../copy/settings'
import { stubViewport } from '../../test-viewport'
import { IntegrationsForm } from './IntegrationsGroup'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const EMPTY: PinnedCatalogSettings = { token_saved_on: null, own_chat: null, channel_chat: null }
const SAVED = { token_saved_on: '2026-08-12', own_chat: '555', channel_chat: null }

function renderForm(
  testAnswer: Response | TypeError = jsonResponse(200, { ...SAVED, previous_pin_left: false }),
  initial: PinnedCatalogSettings = EMPTY,
  actions: 'pinned' | 'inline' = 'inline',
) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/pinned-catalog/test' && init?.method === 'POST') {
      return testAnswer instanceof TypeError ? Promise.reject(testAnswer) : Promise.resolve(testAnswer)
    }
    if (url === '/pinned-catalog/own-chat-lookup' && init?.method === 'POST') {
      return Promise.resolve(jsonResponse(200, { own_chat: '777' }))
    }
    return Promise.resolve(jsonResponse(404, {}))
  })
  vi.stubGlobal('fetch', fetchMock)
  const onSaved = vi.fn()
  const onDirtyChange = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntegrationsForm
        initial={initial}
        onSaved={onSaved}
        onDirtyChange={onDirtyChange}
        showCatalogLink={false}
        actions={actions}
      />
    </QueryClientProvider>,
  )
  return { onSaved, onDirtyChange, fetchMock }
}

const testButton = () => screen.getByRole('button', { name: 'Test it' })

async function fillAndTest(): Promise<void> {
  await userEvent.type(screen.getByLabelText('Bot token'), '123:secret')
  await userEvent.type(screen.getByLabelText('Your chat'), '555')
  await userEvent.click(testButton())
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a successful Probarlo calls onSaved', async () => {
  const { onSaved } = renderForm()

  await userEvent.type(screen.getByLabelText('Bot token'), '123:secret')
  await userEvent.type(screen.getByLabelText('Your chat'), '555')
  await userEvent.click(screen.getByRole('button', { name: 'Test it' }))

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(await screen.findByText('Test sent')).toBeInTheDocument()
})

test('a failed Probarlo shows its reason and does not call onSaved', async () => {
  const { onSaved } = renderForm(
    jsonResponse(422, { detail: 'refused', code: 'pinned_catalog.telegram_unreachable' }),
  )

  await userEvent.type(screen.getByLabelText('Bot token'), '123:secret')
  await userEvent.type(screen.getByLabelText('Your chat'), '555')
  await userEvent.click(screen.getByRole('button', { name: 'Test it' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Telegram did not respond')
  expect(onSaved).not.toHaveBeenCalled()
})

test('Buscar mi chat marks the form dirty', async () => {
  // A saved token enables the lookup with nothing typed: the looked-up chat is the only change.
  const { onDirtyChange } = renderForm(undefined, { ...EMPTY, token_saved_on: '2026-08-12' })
  expect(screen.getByLabelText('Your chat')).toHaveValue('')
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)

  await userEvent.click(screen.getByRole('button', { name: 'Find my chat' }))

  await waitFor(() => expect(screen.getByLabelText('Your chat')).toHaveValue('777'))
  expect(onDirtyChange).toHaveBeenLastCalledWith(true)
})

test('the catalog link is the host\'s to show', () => {
  renderForm()

  expect(screen.queryByRole('link', { name: 'Go to the catalog' })).not.toBeInTheDocument()
})

test('pinned on the phone, Test it sits in the pinned row and still runs the test', async () => {
  stubViewport('phone')
  const { onSaved } = renderForm(undefined, EMPTY, 'pinned')

  expect(testButton().parentElement).toHaveClass('pinned-actions__row')
  await fillAndTest()

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
})

for (const [viewport, actions, floats] of [
  ['phone', 'pinned', true],
  ['computer', 'pinned', false],
  ['phone', 'inline', false],
] as const) {
  test(`${actions} on the ${viewport}, "Test sent" ${floats ? 'floats above the row' : 'is drawn in the flow'}`, async () => {
    stubViewport(viewport)
    renderForm(undefined, EMPTY, actions)

    await fillAndTest()

    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('Test sent')
    if (floats) expect(toast.parentElement).toHaveClass('aviso-flotante')
    else expect(toast.parentElement).not.toHaveClass('aviso-flotante')
  })
}

/** The elements come one after the other in the document. */
function expectInOrder(...elements: HTMLElement[]): void {
  elements.slice(1).forEach((element, index) => {
    const previous = elements[index] as HTMLElement
    expect(previous.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
}

test('pinned on the phone, the test error and the previous-message notice are in the row, above Test it', async () => {
  stubViewport('phone')
  renderForm(jsonResponse(200, { ...SAVED, previous_pin_left: true }), EMPTY, 'pinned')

  await fillAndTest()

  const notice = await screen.findByText(PREVIOUS_PIN_NOTICE)
  expect(testButton().parentElement).toContainElement(notice)
  expectInOrder(screen.getByRole('textbox', { name: 'Your chat' }), notice, testButton())
})

for (const [what, answer, message] of [
  ['a refusal', () => jsonResponse(422, { code: 'pinned_catalog.telegram_unreachable' }), /Telegram did not respond/],
  ['a dropped network', () => new TypeError('network error'), SIN_CONEXION_MENSAJE],
] as const) {
  test(`pinned on the phone, ${what} is drawn in the row, above Test it`, async () => {
    stubViewport('phone')
    renderForm(answer(), EMPTY, 'pinned')

    await fillAndTest()

    const error = await screen.findByText(message)
    expect(testButton().parentElement).toContainElement(error)
    expectInOrder(error, testButton())
  })
}

test('the test error still describes the token field, from inside the row', async () => {
  stubViewport('phone')
  renderForm(jsonResponse(422, { code: 'pinned_catalog.telegram_unreachable' }), EMPTY, 'pinned')

  await fillAndTest()

  await screen.findByRole('alert')
  expect(screen.getByLabelText('Bot token')).toHaveAccessibleDescription(/Telegram did not respond/)
})

test('pinned on the computer there is no pinned row and the order is as before', async () => {
  stubViewport('computer')
  renderForm(jsonResponse(200, { ...SAVED, previous_pin_left: true }), EMPTY, 'pinned')

  await fillAndTest()

  const notice = await screen.findByText(PREVIOUS_PIN_NOTICE)
  expect(testButton().parentElement).not.toHaveClass('pinned-actions__row')
  expectInOrder(screen.getByRole('textbox', { name: 'Your chat' }), notice, testButton())
})

test('inline on the phone there is no pinned row', async () => {
  stubViewport('phone')
  renderForm(undefined, EMPTY, 'inline')

  expect(testButton().parentElement).not.toHaveClass('pinned-actions__row')
  expect(document.documentElement.style.getPropertyValue('--pinned-actions-height')).toBe('')
})

test('Enter from a field runs Test it exactly once', async () => {
  stubViewport('phone')
  const { onSaved, fetchMock } = renderForm(undefined, EMPTY, 'pinned')

  await userEvent.type(screen.getByLabelText('Bot token'), '123:secret')
  await userEvent.type(screen.getByLabelText('Your chat'), '555{Enter}')

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(fetchMock.mock.calls.filter(([url]) => url === '/pinned-catalog/test')).toHaveLength(1)
})
