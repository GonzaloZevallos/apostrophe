/**
 * `SameNameNotice` at the component seam: Testing Library, `fetch` faked, the clock faked so the
 * typing pause is exact.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { invalidateResource, keys } from '../../api/keys'
import SameNameNotice from './SameNameNotice'

const TITLE = 'A customer with this name already exists.'

const ANA = { id: 7, name: 'Ana', phone_display: '+54 9 11 0000-0007', customer_type_id: 3, last_sale_on: '2026-09-28' }

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Props = Parameters<typeof SameNameNotice>[0]

/** A default `QueryClient`, so retries and refetches are whatever the notice's own read asks for. */
function renderNotice(initial: Partial<Props> = {}) {
  const queryClient = new QueryClient()
  let props: Props = { name: 'Ana', customerId: null, ...initial }
  const tree = () => (
    <QueryClientProvider client={queryClient}>
      <input aria-label="Name" />
      <SameNameNotice {...props} />
    </QueryClientProvider>
  )
  const view = render(tree())
  return {
    queryClient,
    update(next: Partial<Props>) {
      props = { ...props, ...next }
      view.rerender(tree())
    },
  }
}

/** Lets `ms` of the faked clock pass, with every answer that is ready delivered. */
function pass(ms = 0) {
  return act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

const fetchMock = () => vi.mocked(fetch)

function answering(matches: unknown[] = [ANA]) {
  fetchMock().mockImplementation(() => Promise.resolve(jsonResponse(200, matches)))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn())
  answering()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a name already there on mount is read at once, without the typing pause', async () => {
  renderNotice()
  await pass()

  expect(fetchMock()).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)
})

/** The body of each request sent so far, in order. */
function bodies(): unknown[] {
  return fetchMock().mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as unknown)
}

/** Holds every answer until the test gives it, in the order the requests went out. */
function held() {
  const answers: ((matches: unknown[]) => Promise<void>)[] = []
  fetchMock().mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        answers.push(async (matches) => {
          resolve(jsonResponse(200, matches))
          await pass()
        })
      }),
  )
  return (request: number, matches: unknown[]) => {
    const answer = answers[request]
    if (answer === undefined) throw new Error(`request ${request} was never sent`)
    return answer(matches)
  }
}

function nothingShown() {
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
}

test('a typed name is read once the pause ends, with the name and the Customer id in the body', async () => {
  const { update } = renderNotice({ name: '', customerId: 12 })
  update({ name: 'An' })
  await pass(100)
  update({ name: 'Ana ' })
  await pass(249)
  expect(fetchMock()).not.toHaveBeenCalled()

  await pass(1)
  expect(bodies()).toEqual([{ name: 'Ana ', customer_id: 12 }])
  const [url, init] = fetchMock().mock.calls[0] ?? []
  expect(url).toBe('/customers/same-name')
  expect(init?.method).toBe('POST')
})

test.each(['', '   '])('the blank name %j sends no request and shows nothing', async (name) => {
  const { update } = renderNotice({ name })
  await pass(1000)
  update({ name: 'Ana' })
  update({ name })
  await pass(1000)

  expect(fetchMock()).not.toHaveBeenCalled()
  nothingShown()
})

test('the previous notice is gone from the first keystroke, through the pause and the request', async () => {
  const answer = held()
  const { update } = renderNotice()
  await answer(0, [ANA])
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)

  update({ name: 'Anab' })
  nothingShown()
  await pass(250)
  nothingShown()
  await answer(1, [{ ...ANA, name: 'Anab' }])
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)
})

test.each(['ana', 'Ana '])('%j is another name: the answer for "Ana" is not shown for it', async (name) => {
  const { update } = renderNotice()
  await pass()
  update({ name })

  nothingShown()
})

test('a late answer for an old name never shows', async () => {
  const answer = held()
  const { update } = renderNotice()
  await pass()
  update({ name: 'Bea' })
  await answer(0, [ANA])
  nothingShown()

  await pass(250)
  nothingShown()
})

test('back to a name within the pause shows it at once; after another was read it is asked again', async () => {
  const answer = held()
  const { update } = renderNotice()
  await answer(0, [ANA])

  update({ name: 'Anab' })
  await pass(100)
  update({ name: 'Ana' })
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)
  await pass(1000)
  expect(fetchMock()).toHaveBeenCalledTimes(1)

  update({ name: 'Bea' })
  await pass(250)
  await answer(1, [])
  update({ name: 'Ana' })
  nothingShown()
  await pass(250)
  nothingShown()
  expect(fetchMock()).toHaveBeenCalledTimes(3)
  await answer(2, [ANA])
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)
})

test('the answer for one Customer id is not shown for another', async () => {
  const { update } = renderNotice({ customerId: 1 })
  await pass()
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)

  update({ customerId: 2 })
  nothingShown()

  await pass(250)
  await pass()
  expect(bodies()).toEqual([
    { name: 'Ana', customer_id: 1 },
    { name: 'Ana', customer_id: 2 },
  ])
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)
})

test.each([
  ['a server error', () => Promise.resolve(jsonResponse(500, {}))],
  ['a dropped network', () => Promise.reject(new TypeError('offline'))],
  ['an empty answer', () => Promise.resolve(jsonResponse(200, []))],
])('%s shows nothing, and nothing is asked again', async (_case, answer) => {
  fetchMock().mockImplementation(answer)
  renderNotice()
  await pass(60_000)

  nothingShown()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(fetchMock()).toHaveBeenCalledTimes(1)
})

test('a later failed read of the same name takes the notice away', async () => {
  const { queryClient } = renderNotice()
  await pass()
  expect(screen.getByRole('status')).toHaveTextContent(TITLE)

  fetchMock().mockImplementation(() => Promise.resolve(jsonResponse(500, {})))
  await act(() => queryClient.refetchQueries({ queryKey: keys.sameName('Ana', null) }))
  await pass()

  expect(fetchMock()).toHaveBeenCalledTimes(2)
  nothingShown()
})

test('a row shows the phone as it comes, or "no phone", and the last Sale as dd/mm, or "no sales yet"', async () => {
  answering([
    { ...ANA, id: 1, phone_display: '+598 99 123 456', last_sale_on: '2026-09-28' },
    { ...ANA, id: 2, phone_display: null, last_sale_on: null },
  ])
  renderNotice()
  await pass()

  expect(screen.getByText('+598 99 123 456 · last sale 28/09')).toBeInTheDocument()
  expect(screen.getByText('no phone · no sales yet')).toBeInTheDocument()
})

test('three matches are three rows in the order received', async () => {
  answering(['Zoe', 'Ana', 'Mia'].map((name, index) => ({ ...ANA, id: 30 - index, name })))
  renderNotice()
  await pass()

  expect(screen.getAllByText(/^(Zoe|Ana|Mia)$/).map((row) => row.textContent)).toEqual(['Zoe', 'Ana', 'Mia'])
})

const BEA = { id: 9, name: 'Bea', phone_display: null, customer_type_id: null, last_sale_on: null }

/** Whether the element, or one around it inside the status region, carries a button's class,
 * which is what gives it a pressed style. */
function pressable(element: HTMLElement | null): boolean {
  if (element === null || element.getAttribute('role') === 'status') return false
  const own = element.classList.contains('boton--fila')
  return own || pressable(element.parentElement)
}

test.each([
  ['use', 'Use', 'Use Ana, +54 9 11 0000-0007, last sale 28/09', 'Use Bea, no phone, no sales yet'],
  ['open', 'Open', 'Open Ana, +54 9 11 0000-0007, last sale 28/09', 'Open Bea, no phone, no sales yet'],
] as const)('with "%s" each row is one button ending in "%s" that hands over its own match', async (kind, word, ana, bea) => {
  answering([ANA, BEA])
  const callback = vi.fn()
  renderNotice({ action: { kind, callback } })
  await pass()

  expect(screen.getAllByRole('button')).toHaveLength(2)
  const row = screen.getByRole('button', { name: bea })
  expect(row).toHaveTextContent(new RegExp(`^Bea.*no phone · no sales yet${word}$`))
  expect(row).toHaveAttribute('type', 'button')
  expect(pressable(row)).toBe(true)
  expect(screen.getByRole('button', { name: ana })).toHaveTextContent(new RegExp(`${word}$`))

  fireEvent.click(row)
  expect(callback.mock.calls).toEqual([[BEA]])
})

test('without an action a row is plain text: no button, no word and no press', async () => {
  renderNotice()
  await pass()

  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByText(/^(Use|Open)$/)).not.toBeInTheDocument()
  expect(pressable(screen.getByText('Ana'))).toBe(false)
})

test('the status region is there before the matches, focus stays and the icon is decorative', async () => {
  const answer = held()
  renderNotice({ action: { kind: 'use', callback: vi.fn() } })
  const field = screen.getByRole('textbox', { name: 'Name' })
  field.focus()
  const region = screen.getByRole('status')
  nothingShown()

  await answer(0, [ANA])

  expect(screen.getAllByRole('status')).toEqual([region])
  expect(region).toHaveTextContent(TITLE)
  expect(field).toHaveFocus()
  expect(region.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('the name travels only in the request body: never in the URL, the console or storage', async () => {
  const consoles = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => vi.spyOn(console, level))
  const stored = vi.spyOn(Storage.prototype, 'setItem')
  const name = 'Zulema Quiroga'
  answering([{ ...ANA, name }])
  const { update } = renderNotice({ name })
  await pass()
  fetchMock().mockImplementation(() => Promise.resolve(jsonResponse(500, {})))
  update({ name: `${name} II` })
  await pass(250)

  expect(bodies()).toEqual([
    { name, customer_id: null },
    { name: `${name} II`, customer_id: null },
  ])
  for (const [url] of fetchMock().mock.calls) expect(url).toBe('/customers/same-name')
  const written = [...consoles, stored].flatMap((spy) => spy.mock.calls.flat().map(String))
  expect(written.filter((text) => text.includes('Zulema'))).toEqual([])
  vi.restoreAllMocks()
})

test('a write that invalidates Customers asks nothing again', async () => {
  const { queryClient } = renderNotice()
  await pass()

  await act(async () => invalidateResource(queryClient, 'customers'))
  await pass(1000)

  expect(fetchMock()).toHaveBeenCalledTimes(1)
})
