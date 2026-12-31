/**
 * `CollectSheet` (the closing step of New sale) at its component seam: Testing Library
 * with `fetch` faked. The test host mounts it in a memory router with `SheetRouterProvider` and
 * `SheetStackProvider`, as `SelectorTestHost` does, and drives the Sale in progress through
 * `useSaleDraft`, the way `NewSaleSheetHost` does.
 */

import { onlineManager, QueryClient } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { SALES_TEXT } from '../../copy/sales'
import { queryClient } from '../../queryClient'
import type { PricedSale } from '../../sales/pricing'
import type { DraftChoice } from '../../sales/saleDraft'
import { newSaveKey } from '../../sales/saveKey'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import { type CollectSpec, casePricing, productOf, type RenderedCollect, renderCollect, TODAY } from '../../test/collectHarness'
import { METHODS_ANSWER } from '../../test-payment-methods'

vi.mock('../../sales/saveKey')

const PRICING = { rule: 'list' as const, pricePerGram: 1000, lineTotal: 2500, customerTypeId: null }

function pricedOf(total: number, lines = 1, shippingCharged = 500): PricedSale {
  return {
    lines: Array.from({ length: lines }, (_unused, index) => ({
      id: `l${index + 1}`,
      gift: false,
      gramsHundredths: 250,
      pricing: PRICING,
    })),
    totals: { goods: 2500, shippingCharged, total, gramsSoldHundredths: 250 * lines, gramsGiftedHundredths: 0 },
  }
}

interface HostProps {
  priced: PricedSale
  customerId?: number | null
  customerName?: string | null
  proposal?: number | null
  initialChoice?: DraftChoice
  note?: string
  offlineOnOpen?: boolean
  onClose?: () => void
  onSaved?: (sale: unknown) => void
  onSavingChange?: (saving: boolean) => void
  onChooseCustomer?: () => void
  computer?: boolean
}

/** The harness's draft, which a test drives where the Sheet has no control for it. */
let rendered: RenderedCollect | null = null

/** The requests of the test (payment methods, `POST /sales`); the harness answers the reads. */
let handler: (path: string, init?: RequestInit) => Response | Promise<Response> | undefined = () => undefined

function mount(props: HostProps): RenderedCollect {
  const { priced, ...rest } = props
  rendered = renderCollect({ ...casePricing(priced), ...rest, fetch: (path, init) => handler(path, init) })
  return rendered
}

interface Sent {
  body: unknown
}
let sent: Sent[] = []
let methodReads = 0
let answerSave: ((response: Response) => void) | null = null

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Reply = 'held' | 'rejected' | (() => Response)

/**
 * `POST /sales` answers `reply` at once, or is held (`answerSave`); `replies` are taken in order
 * first. The methods list arrives, never does, fails with a 500, rejects, or arrives once and then
 * fails on every later read.
 */
function stubFetch({
  reply = () => json(201, { id: 55, total: 3000 }),
  replies = [],
  methods = 'arrived',
}: {
  reply?: Reply | Response
  replies?: Reply[]
  methods?: 'arrived' | 'pending' | 'error' | 'rejected' | 'then-error'
} = {}): void {
  sent = []
  methodReads = 0
  answerSave = null
  const queue = [...replies]
  handler = (path, init) => {
    if (path === '/api/payment-methods') {
      methodReads += 1
      if (methods === 'pending') return new Promise<Response>(() => undefined)
      if (methods === 'error' || (methods === 'then-error' && methodReads > 1)) {
        return Promise.resolve(json(500, { detail: 'secret server words' }))
      }
      if (methods === 'rejected') return Promise.reject(new TypeError('network down'))
      return Promise.resolve(json(200, METHODS_ANSWER))
    }
    if ((init?.method ?? 'GET') !== 'POST' || path !== '/sales') return undefined
    sent.push({ body: JSON.parse(String(init?.body)) })
    const next = queue.shift() ?? reply
    if (next === 'held') {
      return new Promise<Response>((resolve) => {
        answerSave = resolve
      })
    }
    if (next === 'rejected') return Promise.reject(new TypeError('network down'))
    return Promise.resolve(typeof next === 'function' ? next() : next)
  }
}

const field = () => screen.getByRole('button', { name: /^How they pay/ })
const collect = (label: string | RegExp = /^Collect/) => screen.getByRole('button', { name: label })

async function pickMethod(user: ReturnType<typeof userEvent.setup>, name: string): Promise<void> {
  await user.click(await screen.findByRole('button', { name: /^How they pay/ }))
  const option = screen.queryByRole('option', { name }) ?? (await screen.findByRole('button', { name }))
  await user.click(option)
  await waitFor(() => expect(option).not.toBeInTheDocument())
}

/** Lets any later request arrive, then asserts how many saves were sent: a duplicate cannot slip in after the count. */
async function expectPosts(count: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
  expect(sent).toHaveLength(count)
}

async function ready(): Promise<void> {
  await waitFor(() => expect(collect()).toBeEnabled())
}

beforeEach(() => stubFetch())
afterEach(() => {
  rendered = null
  handler = () => undefined
  vi.unstubAllGlobals()
  onlineManager.setOnline(true)
})

test('shows the title with the line count, singular for one line', async () => {
  mount({ priced: pricedOf(3000, 3) })
  expect(await screen.findByText('The sale · 3 items')).toBeInTheDocument()
})

test('the title uses the singular for one line', async () => {
  mount({ priced: pricedOf(3000, 1) })
  expect(await screen.findByText('The sale · 1 item')).toBeInTheDocument()
})

test('the customer row shows the name, or No customer without one', async () => {
  const view = mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana Paz' })
  expect(await screen.findByText('Ana Paz')).toBeInTheDocument()
  expect(screen.queryByText('No customer')).not.toBeInTheDocument()
  view.unmount()
  mount({ priced: pricedOf(3000) })
  expect(await screen.findByText('No customer')).toBeInTheDocument()
})

test('a customer whose name has not arrived shows no "No customer"', async () => {
  mount({ priced: pricedOf(3000), customerId: 4, customerName: null })
  await ready()
  expect(screen.queryByText('No customer')).not.toBeInTheDocument()
})

test('the proposal, when it is offered, is shown and sent', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 2 })
  await ready()
  expect(field()).toHaveTextContent('Transfer')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 2 } })
})

test('a proposal that is not offered gives an empty field', async () => {
  mount({ priced: pricedOf(3000), proposal: 99 })
  await ready()
  expect(field()).toHaveTextContent('Choose a method')
  expect(field()).not.toHaveTextContent('Transfer')
})

test('picking a method sends it', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 2 })
  await ready()
  await pickMethod(user, 'Cash')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 1 } })
})

test('no method above $0 sends nothing, says so with the Attention icon and focuses the field', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000) })
  await ready()
  await user.click(collect())
  const refusal = await screen.findByRole('alert')
  expect(refusal).toHaveTextContent('Choose how they pay to collect.')
  expect(refusal.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(sent).toHaveLength(0)
  expect(field()).toHaveFocus()
  expect(field()).toHaveAccessibleDescription('Choose how they pay to collect.')
})

test('a $0 sale with no method saves with payment null', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(0) })
  await ready()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: null })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a $0 sale with a chosen method sends it', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(0) })
  await ready()
  await pickMethod(user, 'Cash')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 1 } })
})

test('while the methods list is pending, Collect is disabled and keeps its label', async () => {
  stubFetch({ methods: 'pending' })
  mount({ priced: pricedOf(3000) })
  expect(await screen.findByRole('button', { name: 'Collect $ 3.000' })).toBeDisabled()
})

test('the payload: shipping from priced, a blank note null, the lines as quantities', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000, 2, 500), customerId: 4, proposal: 1, note: '   ' })
  await ready()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]).toEqual({
    body: {
      date: '2026-10-02',
      customer_id: 4,
      shipping_charged: 500,
      note: null,
      payment: { kind: 'paid', payment_method_id: 1 },
      lines: [
        { product_id: 7, quantity: '2.5', gift: false, special_price: null },
        { product_id: 8, quantity: '1', gift: false, special_price: null },
      ],
      save_key: newSaveKey(),
    },
  })
})

test('the payload sends the typed note as typed and shipping from priced when the draft has none', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000, 2, 500), proposal: 1, note: 'Leave at the door' })
  await ready()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ shipping_charged: 500, note: 'Leave at the door', customer_id: null })
})

test('the label shows the total of priced even when it does not match its lines', async () => {
  mount({ priced: pricedOf(7777, 1) })
  expect(await screen.findByRole('button', { name: 'Collect $ 7.777' })).toBeInTheDocument()
})

test('while saving it says Saving…, takes no second request, and Close does nothing', async () => {
  stubFetch({ reply: 'held' })
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onSavingChange = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 1, onClose, onSavingChange })
  await ready()
  await act(async () => {
    collect().click()
    collect().click()
  })
  expect(await screen.findByRole('button', { name: 'Saving…' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Saving…' }))
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(sent).toHaveLength(1)
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByText('The sale · 1 item')).toBeInTheDocument()
  expect(onSavingChange.mock.calls).toEqual([[true]])
  await act(async () => answerSave?.(json(201, { id: 55 })))
  await waitFor(() => expect(onSavingChange.mock.calls).toEqual([[true], [false]]))
})

test('onSaved receives the response untouched, after onSavingChange(false)', async () => {
  const order: string[] = []
  const user = userEvent.setup()
  const response = { id: 55, total: 1234, extra: { kept: true } }
  stubFetch({ reply: json(201, response) })
  mount({
    priced: pricedOf(3000),
    proposal: 1,
    onSavingChange: (saving) => order.push(`saving:${saving}`),
    onSaved: (sale) => order.push(`saved:${JSON.stringify(sale)}`),
  })
  await ready()
  await user.click(collect())
  await waitFor(() => expect(order).toHaveLength(3))
  expect(order).toEqual(['saving:true', 'saving:false', `saved:${JSON.stringify(response)}`])
})

test('with an unpriced line a tap does nothing: no request, no Saving…, no text, no onSavingChange', async () => {
  const user = userEvent.setup()
  const onSavingChange = vi.fn()
  const priced = pricedOf(3000, 2)
  priced.lines[1] = { id: 'l2', gift: false, gramsHundredths: 100, pricing: null }
  mount({ priced, proposal: 1, onSavingChange })
  await ready()
  await user.click(collect())
  expect(sent).toHaveLength(0)
  expect(screen.queryByRole('button', { name: 'Saving…' })).not.toBeInTheDocument()
  expect(onSavingChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('an unpriced line with no method above $0 still shows no text', async () => {
  const user = userEvent.setup()
  const priced = pricedOf(3000, 1)
  priced.lines[0] = { id: 'l1', gift: false, gramsHundredths: 100, pricing: null }
  mount({ priced })
  await ready()
  await user.click(collect())
  expect(sent).toHaveLength(0)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText('Choose how they pay to collect.')).not.toBeInTheDocument()
})

const NOT_SAVED = 'The sale was not saved. Your lines are kept, so try again.'
const NO_METHOD = 'Choose how they pay to collect.'

test.each([
  ['a 500', { methods: 'error' as const }, false],
  ['a rejected fetch', { methods: 'rejected' as const }, false],
  ['a read paused while offline', { methods: 'arrived' as const }, true],
])('methods list failed (%s): Collect stays enabled, $0 saves with payment null', async (_name, stub, offline) => {
  stubFetch(stub)
  const user = userEvent.setup()
  mount({ priced: pricedOf(0), offlineOnOpen: offline })
  expect(await screen.findByRole('button', { name: 'Collect $ 0' })).toBeEnabled()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  await expectPosts(1)
  expect(sent[0]?.body).toMatchObject({ payment: null })
})

test.each([
  ['a 500', { methods: 'error' as const }, false],
  ['a rejected fetch', { methods: 'rejected' as const }, false],
  ['a read paused while offline', { methods: 'arrived' as const }, true],
])('methods list failed (%s): above $0 the no-method text shows, nothing is sent, focus goes to the Selector', async (_name, stub, offline) => {
  stubFetch(stub)
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), offlineOnOpen: offline })
  await waitFor(() => expect(collect()).toBeEnabled())
  await user.click(collect())
  await screen.findByText(NO_METHOD)
  // A failed list has its own alert under the field too, so the refusal is picked by its sentence.
  const refusal = screen.getAllByRole('alert').find((alert) => alert.textContent === NO_METHOD)
  expect(refusal).toBeDefined()
  expect(refusal?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(sent).toHaveLength(0)
  const group = screen.getByRole('group', { name: /^How they pay/ })
  expect(group.contains(document.activeElement)).toBe(true)
})

test('a methods read that never resolves while online does not block a $0 sale', async () => {
  stubFetch({ methods: 'pending' })
  const user = userEvent.setup()
  mount({ priced: pricedOf(0) })
  const button = await screen.findByRole('button', { name: 'Collect $ 0' })
  expect(button).toBeEnabled()
  await user.click(button)
  await waitFor(() => expect(sent).toHaveLength(1))
  await expectPosts(1)
  expect(sent[0]?.body).toMatchObject({ payment: null })
})

test('a 401 on save shows no Sheet text, releases the Sheet and lets Close work', async () => {
  stubFetch({ reply: () => json(401, { code: 'auth.session_expired' }) })
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onSavingChange = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 1, onClose, onSavingChange })
  await ready()
  await user.click(collect())
  await waitFor(() => expect(onSavingChange).toHaveBeenLastCalledWith(false))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(sent).toHaveLength(1)
})

test.each([
  ['a 500 with words of its own', () => json(500, { detail: 'secret server words' })],
  ['a refusal that is not the method', () => json(422, { code: 'sale.rule_broken', detail: 'secret server words' })],
  ['a malformed response', () => new Response('<html>', { status: 201, headers: { 'Content-Type': 'application/json' } })],
])('a failed save (%s) says it was not saved, keeps everything, and a retry is one more request', async (_name, failure) => {
  stubFetch({ replies: [failure, 'held'] })
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onSavingChange = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 2, onClose, onSavingChange })
  await ready()
  await user.click(collect())
  const notice = await screen.findByRole('alert')
  expect(notice).toHaveTextContent(NOT_SAVED)
  expect(notice.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.queryByText(/secret server words/)).not.toBeInTheDocument()
  expect(onSavingChange.mock.calls).toEqual([[true], [false]])
  expect(field()).toHaveTextContent('Transfer')
  expect(collect('Collect $ 3.000')).toBeEnabled()
  expect(collect('Collect $ 3.000')).toHaveFocus()
  expect(sent).toHaveLength(1)

  await user.click(collect())
  expect(await screen.findByRole('button', { name: 'Saving…' })).toBeInTheDocument()
  expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
  expect(sent).toHaveLength(2)
  expect(sent[1]).toEqual(sent[0])
  await act(async () => answerSave?.(json(201, { id: 55 })))
  await waitFor(() => expect(onSavingChange).toHaveBeenLastCalledWith(false))
  await expectPosts(2)

  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('after a failed save, Close works again', async () => {
  stubFetch({ reply: () => json(500, {}) })
  const user = userEvent.setup()
  const onClose = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 1, onClose })
  await ready()
  await user.click(collect())
  await screen.findByText(NOT_SAVED)
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  await expectPosts(1)
})

test('a save that fails while offline rejects instead of pausing', async () => {
  stubFetch({ reply: 'rejected' })
  const user = userEvent.setup()
  const onSavingChange = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 1, onSavingChange })
  await ready()
  onlineManager.setOnline(false)
  await user.click(collect())
  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expect(onSavingChange.mock.calls).toEqual([[true], [false]])
})

const OFFLINE = "You're offline"
const OFFLINE_DETAIL = 'apostrophe needs a connection.'

test('a save that fails on the network shows the Offline notice, not the not-saved text, keeps everything and a retry is one more request', async () => {
  stubFetch({ replies: ['rejected', 'held'] })
  const user = userEvent.setup()
  const onClose = vi.fn()
  const onSavingChange = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 2, onClose, onSavingChange })
  await ready()
  await user.click(collect())
  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expect(screen.getByText(OFFLINE_DETAIL)).toBeInTheDocument()
  const notice = screen.getAllByRole('status').find((status) => status.textContent?.includes(OFFLINE))
  expect(notice?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
  expect(onSavingChange.mock.calls).toEqual([[true], [false]])
  expect(field()).toHaveTextContent('Transfer')
  expect(collect('Collect $ 3.000')).toBeEnabled()

  await user.click(collect())
  expect(await screen.findByRole('button', { name: 'Saving…' })).toBeInTheDocument()
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  expect(sent).toHaveLength(2)
  await act(async () => answerSave?.(json(201, { id: 55 })))
  await waitFor(() => expect(onSavingChange).toHaveBeenLastCalledWith(false))
})

test('a non-method 422 shows the not-saved text and not the Offline notice', async () => {
  stubFetch({ reply: () => json(422, { code: 'sale.rule_broken' }) })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 2 })
  await ready()
  await user.click(collect())
  expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument()
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  expect(screen.queryByText(OFFLINE_DETAIL)).not.toBeInTheDocument()
})

test('a retry that fails another way replaces the Offline notice: one notice at a time', async () => {
  stubFetch({ replies: ['rejected', () => json(500, {})] })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 2 })
  await ready()
  await user.click(collect())
  await screen.findByText(OFFLINE)
  await user.click(collect())
  expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument()
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
})

test('a Sheet that unmounts mid-save tells the host the save is over, so the host\'s hold cannot stick', async () => {
  stubFetch({ reply: 'held' })
  const user = userEvent.setup()
  const onSavingChange = vi.fn()
  const view = mount({ priced: pricedOf(3000), proposal: 2, onSavingChange })
  await ready()
  await user.click(collect())
  await screen.findByRole('button', { name: 'Saving…' })
  expect(onSavingChange.mock.calls).toEqual([[true]])
  view.unmount()
  expect(onSavingChange.mock.calls).toEqual([[true], [false]])
})

test('a Sheet that unmounts with no save in flight tells the host nothing more', async () => {
  const onSavingChange = vi.fn()
  const view = mount({ priced: pricedOf(3000), proposal: 2, onSavingChange })
  await ready()
  view.unmount()
  expect(onSavingChange).not.toHaveBeenCalled()
})

test('picking another method clears the Offline notice', async () => {
  stubFetch({ reply: 'rejected' })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  await user.click(collect())
  await screen.findByText(OFFLINE)
  await pickMethod(user, 'Transfer')
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
})

test('picking another method clears the not-saved text', async () => {
  stubFetch({ reply: () => json(500, {}) })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  await user.click(collect())
  await screen.findByText(NOT_SAVED)
  await pickMethod(user, 'Transfer')
  expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
})

const ALREADY_SAVED = SALES_TEXT.saleKeyAlreadyUsed
const submit = () => collect(/^(Collect|Saving)/)
const usedKey = () => json(409, { code: 'sale.key_already_used' })

describe('on a computer, a save failure shows in the place above Collect', () => {
  /** The place is what sits right before the button, which on a computer is the form's own child. */
  const place = () => submit().previousElementSibling as HTMLElement
  const sizedWords = () => [...place().querySelectorAll<HTMLElement>('[data-sizer]')].map((leaf) => leaf.dataset.sizer)
  const ALL_WORDS = [OFFLINE, OFFLINE_DETAIL, NOT_SAVED, ALREADY_SAVED]

  async function mountComputer(): Promise<ReturnType<typeof userEvent.setup>> {
    const user = userEvent.setup()
    mount({ priced: pricedOf(3000), proposal: 1, computer: true })
    await ready()
    expect(submit().parentElement?.tagName).toBe('FORM')
    return user
  }

  test('before any failure it holds the three messages as sizers and shows none', async () => {
    await mountComputer()
    expect(sizedWords()).toEqual(ALL_WORDS)
    expect(place()).toHaveTextContent(/^$/)
    expect(within(place()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(place()).queryByRole('status')).not.toBeInTheDocument()
  })

  test.each<[string, Reply, 'status' | 'alert', string]>([
    ['a network failure', 'rejected', 'status', `${OFFLINE}${OFFLINE_DETAIL}`],
    ['a server error', () => json(500, {}), 'alert', NOT_SAVED],
    ['an already saved sale', usedKey, 'alert', ALREADY_SAVED],
  ])('%s shows its message there alone', async (_name, reply, role, words) => {
    stubFetch({ reply })
    const user = await mountComputer()
    await user.click(submit())
    await waitFor(() => expect(place().textContent).toBe(words))
    expect(within(place()).getByRole(role)).toHaveTextContent(words)
    expect([...within(place()).queryAllByRole('alert'), ...within(place()).queryAllByRole('status')]).toHaveLength(1)
    expect(sizedWords()).toEqual(ALL_WORDS)
  })

  test('a new Collect empties it while it saves', async () => {
    stubFetch({ replies: ['rejected', 'held'] })
    const user = await mountComputer()
    await user.click(submit())
    await screen.findByText(OFFLINE)
    await user.click(submit())
    await screen.findByRole('button', { name: 'Saving…' })
    expect(place()).toHaveTextContent(/^$/)
    expect(sizedWords()).toEqual(ALL_WORDS)
    await act(async () => answerSave?.(json(201, { id: 55 })))
  })

  test('a change of how they pay empties it', async () => {
    stubFetch({ reply: () => json(500, {}) })
    const user = await mountComputer()
    await user.click(submit())
    await screen.findByText(NOT_SAVED)
    await pickMethod(user, 'Transfer')
    expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
    expect(place()).toHaveTextContent(/^$/)
  })

  test("'no longer available' shows under How they pay and leaves it empty", async () => {
    stubFetch({ reply: () => json(404, { code: 'payment_method.unavailable' }) })
    const user = await mountComputer()
    await user.click(submit())
    expect(await screen.findByText('no longer available')).toBeInTheDocument()
    expect(place()).toHaveTextContent(/^$/)
    expect(sizedWords()).toEqual(ALL_WORDS)
  })
})

test.each<[string, Reply, 'status' | 'alert', string]>([
  ['a network failure', 'rejected', 'status', OFFLINE],
  ['a server error', () => json(500, {}), 'alert', NOT_SAVED],
  ['an already saved sale', usedKey, 'alert', ALREADY_SAVED],
])('on a phone, %s shows its message alone in the place directly above Collect', async (_name, reply, role, words) => {
  stubFetch({ reply })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  await user.click(collect())
  await screen.findByText(words)
  // The button's parent is the pinned actions row, and the place is what sits right before the button.
  expect(submit().parentElement?.parentElement?.tagName).toBe('FORM')
  const place = submit().previousElementSibling as HTMLElement
  expect(within(place).getByRole(role)).toHaveTextContent(words)
  expect([...screen.queryAllByRole('alert'), ...screen.queryAllByText(OFFLINE)]).toHaveLength(1)
  expect(place.querySelectorAll('[data-sizer]')).toHaveLength(4)

  await pickMethod(user, 'Transfer')
  expect(screen.queryByText(words)).not.toBeInTheDocument()
  expect(place).toHaveTextContent(/^$/)
})

test('the method-archived refusal marks the method, reads the list again and sends nothing more above $0', async () => {
  stubFetch({ methods: 'then-error', reply: () => json(404, { code: 'payment_method.unavailable' }) })
  const user = userEvent.setup()
  const onSavingChange = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 1, onSavingChange })
  await ready()
  expect(methodReads).toBe(1)
  await user.click(collect())
  expect(await screen.findByText('no longer available')).toBeInTheDocument()
  expect(field()).toHaveTextContent('Cash')
  expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
  await waitFor(() => expect(methodReads).toBeGreaterThan(1))
  expect(onSavingChange).toHaveBeenLastCalledWith(false)
  expect(collect('Collect $ 3.000')).toHaveFocus()

  await user.click(field())
  expect(screen.queryByRole('option', { name: 'Cash' })).not.toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Transfer' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cash' })).not.toBeInTheDocument()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Transfer' })).not.toBeInTheDocument())
  await user.click(collect('Collect $ 3.000'))
  expect(await screen.findByText(NO_METHOD)).toBeInTheDocument()
  expect(sent).toHaveLength(1)
})

test('at $0 the next Collect after a method refusal saves with payment null', async () => {
  stubFetch({
    methods: 'then-error',
    replies: [() => json(404, { code: 'payment_method.unavailable' })],
  })
  const user = userEvent.setup()
  mount({ priced: pricedOf(0), proposal: 1 })
  await ready()
  await user.click(collect())
  expect(await screen.findByText('no longer available')).toBeInTheDocument()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toMatchObject({ payment: null })
})

test('picking a different method after a refusal clears the mark and sends it', async () => {
  stubFetch({ replies: [() => json(404, { code: 'payment_method.unavailable' })] })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  await user.click(collect())
  await screen.findByText('no longer available')
  await pickMethod(user, 'Transfer')
  expect(screen.queryByText('no longer available')).not.toBeInTheDocument()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 2 } })
})

test('a refused method is never offered or sent again, even when the list is not read again, and after a second refusal', async () => {
  stubFetch({
    methods: 'then-error',
    replies: [() => json(404, { code: 'payment_method.unavailable' }), () => json(404, { code: 'payment_method.unavailable' })],
  })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  await user.click(collect())
  await screen.findByText('no longer available')
  await waitFor(() => expect(methodReads).toBeGreaterThan(1))

  await pickMethod(user, 'Transfer')
  expect(screen.queryByText('no longer available')).not.toBeInTheDocument()
  await user.click(field())
  expect(screen.queryByText('Cash')).not.toBeInTheDocument()
  // The field and the open list both read Transfer.
  await waitFor(() => expect(screen.getAllByText('Transfer').length).toBeGreaterThan(1))
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.getAllByText('Transfer')).toHaveLength(1))

  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 2 } })
  expect(await screen.findByText('no longer available')).toBeInTheDocument()

  await user.click(field())
  expect(screen.queryByText('Cash')).not.toBeInTheDocument()
  // Only the field's own mark names Transfer: no list row offers it.
  expect(screen.getAllByText('Transfer')).toHaveLength(1)
  await user.keyboard('{Escape}')
  await user.click(collect('Collect $ 3.000'))
  expect(await screen.findByText(NO_METHOD)).toBeInTheDocument()
  await expectPosts(2)
  expect(sent[0]?.body).toMatchObject({ payment: { payment_method_id: 1 } })
  expect(sent[1]?.body).toMatchObject({ payment: { payment_method_id: 2 } })
})

test('a successful save after a failure clears the not-saved text', async () => {
  stubFetch({ replies: [() => json(500, {}), () => json(201, { id: 55 })] })
  const user = userEvent.setup()
  const onSaved = vi.fn()
  mount({ priced: pricedOf(3000), proposal: 1, onSaved })
  await ready()
  await user.click(collect())
  await screen.findByText(NOT_SAVED)
  await user.click(collect())
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument()
  await expectPosts(2)
})

const OWING_REFUSAL = 'Owing needs a customer. Pick one, or choose how they pay.'

function drive(action: (draft: SaleDraftApi) => void): void {
  act(() => {
    if (rendered === null) throw new Error('the host is not mounted')
    action(rendered.draft())
  })
}

test('Owes it is last in the list with a Customer, unmarked, and sends the owing choice', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana' })
  await ready()
  await user.click(field())
  const list = (await screen.findByRole('button', { name: 'Cash' })).parentElement
  const names = within(list as HTMLElement)
    .getAllByRole('button')
    .map((row) => row.textContent)
  expect(names).toEqual(['Cash', 'Transfer', 'Owes it'])
  await user.click(screen.getByRole('button', { name: 'Owes it' }))
  await waitFor(() => expect(field()).toHaveTextContent('Owes it'))
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ customer_id: 4, payment: { kind: 'owing' } })
})

test('without a Customer Owes it is listed last, and picking it says what is missing before any tap on Collect', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000) })
  await ready()
  await user.click(field())
  const list = (await screen.findByRole('button', { name: 'Cash' })).parentElement
  const names = within(list as HTMLElement)
    .getAllByRole('button')
    .map((row) => row.textContent)
  expect(names).toEqual(['Cash', 'Transfer', 'Owes it'])
  await user.click(screen.getByRole('button', { name: 'Owes it' }))
  await waitFor(() => expect(field()).toHaveTextContent('Owes it'))
  expect(screen.getByRole('alert')).toHaveTextContent(OWING_REFUSAL)
  expect(field()).toHaveAccessibleDescription(OWING_REFUSAL)
  expect(screen.queryByText('no longer available')).not.toBeInTheDocument()

  await user.click(collect())
  expect(field()).toHaveFocus()
  expect(screen.getByRole('alert')).toHaveTextContent(OWING_REFUSAL)
  await expectPosts(0)
})

const chooseCustomerLink = () => screen.queryByRole('button', { name: 'Choose a customer' })

test('the owing line offers Choose a customer under its sentence: it asks the host, sends nothing and is not part of the field description', async () => {
  const user = userEvent.setup()
  const onChooseCustomer = vi.fn()
  stubFetch({ methods: 'error' })
  mount({ priced: pricedOf(3000), initialChoice: { kind: 'owing' }, onChooseCustomer })
  await ready()
  const link = await screen.findByRole('button', { name: 'Choose a customer' })
  const sentence = screen.getByText(OWING_REFUSAL)
  const listLine = await screen.findByText('Could not load the payment methods. Tap to try again.')
  expect(sentence.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(link.compareDocumentPosition(listLine) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(field()).toHaveAccessibleDescription(`${OWING_REFUSAL} Could not load the payment methods. Tap to try again.`)

  await user.click(link)
  expect(onChooseCustomer).toHaveBeenCalledTimes(1)
  await expectPosts(0)
})

test('with no onChooseCustomer the owing line has no link, and with a Customer there is no line to hang it on', async () => {
  mount({ priced: pricedOf(3000), initialChoice: { kind: 'owing' } })
  await ready()
  expect(screen.getByText(OWING_REFUSAL)).toBeInTheDocument()
  expect(chooseCustomerLink()).not.toBeInTheDocument()

  drive((draft) => draft.chooseCustomer(4))
  await waitFor(() => expect(screen.queryByText(OWING_REFUSAL)).not.toBeInTheDocument())
})

test('the Choose a customer link goes with a Customer, and is inert while the sale saves', async () => {
  const user = userEvent.setup()
  stubFetch({ reply: 'held' })
  mount({ priced: pricedOf(3000), initialChoice: { kind: 'owing' }, onChooseCustomer: () => undefined })
  await ready()
  expect(chooseCustomerLink()).toBeInTheDocument()
  drive((draft) => draft.chooseCustomer(4))
  await waitFor(() => expect(chooseCustomerLink()).not.toBeInTheDocument())

  await user.click(collect())
  await screen.findByRole('button', { name: 'Saving…' })
  // The Customer leaves while the save is in flight: the line is drawn again, inside the inert block.
  drive((draft) => draft.removeCustomer())
  const link = await screen.findByRole('button', { name: 'Choose a customer' })
  expect(link.closest('[inert]')).not.toBeNull()
})

test('pick B, then Owes it, then back to unset: the field shows the proposal, not B, and Collect sends it', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana', proposal: 2 })
  await ready()
  await pickMethod(user, 'Cash')
  await pickMethod(user, 'Owes it')
  expect(field()).toHaveTextContent('Owes it')
  // The Selector is required and has no clearing row: unset is reached through the draft.
  drive((draft) => draft.setChoice({ kind: 'unset' }))
  await waitFor(() => expect(field()).toHaveTextContent('Transfer'))
  expect(field()).not.toHaveTextContent('Cash')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 2 } })
})

test('Owes it, then a method, sends that method', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana' })
  await ready()
  await pickMethod(user, 'Owes it')
  await pickMethod(user, 'Cash')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'paid', payment_method_id: 1 } })
})

test('a draft that arrives owing with a Customer shows Owes it and saves', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana', initialChoice: { kind: 'owing' } })
  await ready()
  expect(field()).toHaveTextContent('Owes it')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'owing' } })
})

test('the owing line goes with a Customer or a method, and removing the Customer brings it back with Owes it kept', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana', initialChoice: { kind: 'owing' } })
  await ready()
  expect(screen.queryByText(OWING_REFUSAL)).not.toBeInTheDocument()
  drive((draft) => draft.removeCustomer())
  expect(await screen.findByText(OWING_REFUSAL)).toBeInTheDocument()
  expect(field()).toHaveTextContent('Owes it')
  expect(screen.queryByText('no longer available')).not.toBeInTheDocument()

  drive((draft) => draft.chooseCustomer(4))
  await waitFor(() => expect(screen.queryByText(OWING_REFUSAL)).not.toBeInTheDocument())
  expect(field()).not.toHaveAccessibleDescription(OWING_REFUSAL)

  drive((draft) => draft.removeCustomer())
  expect(await screen.findByText(OWING_REFUSAL)).toBeInTheDocument()
  await pickMethod(user, 'Cash')
  expect(screen.queryByText(OWING_REFUSAL)).not.toBeInTheDocument()

  await pickMethod(user, 'Owes it')
  drive((draft) => draft.chooseCustomer(4))
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ customer_id: 4, payment: { kind: 'owing' } })
})

test('the method line goes when owing arrives with no Customer, and the field points at the owing line', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000) })
  await ready()
  await user.click(collect())
  expect(await screen.findByText(NO_METHOD)).toBeInTheDocument()
  expect(field()).toHaveAccessibleDescription(NO_METHOD)

  drive((draft) => draft.setChoice({ kind: 'owing' }))
  await waitFor(() => expect(screen.queryByText(NO_METHOD)).not.toBeInTheDocument())
  expect(field()).toHaveAccessibleDescription(OWING_REFUSAL)
  await expectPosts(0)
})

test('owing with no Customer on a $0 sale still says so and sends nothing', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(0, 1, 0), initialChoice: { kind: 'owing' } })
  await ready()
  expect(screen.getByRole('alert')).toHaveTextContent(OWING_REFUSAL)
  await user.click(collect())
  expect(field()).toHaveFocus()
  await expectPosts(0)
})

test('methods list failed with a Customer: Owes it is offered, the failure line shows and Collect with it saves', async () => {
  stubFetch({ methods: 'error' })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana' })
  const failure = await screen.findByRole('alert')
  expect(failure).toHaveTextContent('Could not load the payment methods. Tap to try again.')
  expect(field()).toHaveAccessibleDescription('Could not load the payment methods. Tap to try again.')
  await user.click(field())
  await user.click(await screen.findByRole('button', { name: 'Owes it' }))
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ payment: { kind: 'owing' } })
})

test('methods request held: neither empty wording shows; answered with [] the no-methods text is help, not a refusal', async () => {
  let release: ((response: Response) => void) | null = null
  handler = (path) => {
    if (path !== '/api/payment-methods') return undefined
    return new Promise<Response>((resolve) => {
      release = resolve
    })
  }
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana' })
  await screen.findByRole('button', { name: /^How they pay/ })
  expect(screen.queryByText(/No payment methods yet/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Could not load the payment methods/)).not.toBeInTheDocument()
  await act(async () => release?.(json(200, [])))
  expect(await screen.findByText(/No payment methods yet/)).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('with no Customer and an empty list, Owes it is offered and the owing sentence comes before the list line', async () => {
  handler = (path) => (path === '/api/payment-methods' ? Promise.resolve(json(200, [])) : undefined)
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000) })
  expect(await screen.findByText(/No payment methods yet/)).toBeInTheDocument()
  await pickMethod(user, 'Owes it')
  expect(field()).toHaveAccessibleDescription(new RegExp(`^${OWING_REFUSAL} No payment methods yet`))
})

test('with no Customer and a failed list, Owes it is offered and the failure line shows after the owing sentence', async () => {
  stubFetch({ methods: 'error' })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000) })
  const failed = 'Could not load the payment methods. Tap to try again.'
  expect(await screen.findByText(failed)).toBeInTheDocument()
  await user.click(field())
  await user.click(await screen.findByRole('button', { name: 'Owes it' }))
  await waitFor(() => expect(field()).toHaveAccessibleDescription(`${OWING_REFUSAL} ${failed}`))
})

test('only method A, refused by the server, the list read again still holding A: the unavailable line shows with no empty-list text, and Owes it clears it', async () => {
  handler = (path, init) => {
    if (path === '/api/payment-methods') return Promise.resolve(json(200, [METHODS_ANSWER[0]]))
    if (init?.method === 'POST' && path === '/sales') {
      sent.push({ body: JSON.parse(String(init.body)) })
      return Promise.resolve(sent.length === 1 ? json(404, { code: 'payment_method.unavailable' }) : json(201, { id: 55 }))
    }
    return undefined
  }
  sent = []
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), customerId: 4, customerName: 'Ana', proposal: 1 })
  await ready()
  await user.click(collect())
  expect(await screen.findByText('no longer available')).toBeInTheDocument()
  await waitFor(() => expect(screen.getAllByText('Cash').length).toBeGreaterThan(0))
  expect(screen.queryByText(/No payment methods yet/)).not.toBeInTheDocument()

  await pickMethod(user, 'Owes it')
  expect(screen.queryByText('no longer available')).not.toBeInTheDocument()
  expect(screen.queryByText(/No payment methods yet/)).not.toBeInTheDocument()
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toMatchObject({ payment: { kind: 'owing' } })
})

const ROW_TITLE = /^Date, shipping and note/

test('the row sits first in the block that locks while saving, collapsed, with date, shipping and note all editable', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  const row = screen.getByRole('button', { name: ROW_TITLE })
  expect(row).toHaveAttribute('aria-expanded', 'false')
  expect(row.closest('[inert]')).toBeNull()
  await user.click(row)
  for (const name of ['Date', 'Shipping charged', 'Note']) expect(screen.getByLabelText(name)).toBeEnabled()
  expect(screen.queryByText(/The price is set when you tap Collect/)).not.toBeInTheDocument()
})

test('a note typed in the row reaches the body, and the body still carries the total and shipping of priced', async () => {
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000, 2, 500), proposal: 1 })
  await ready()
  await user.click(screen.getByRole('button', { name: ROW_TITLE }))
  await user.type(screen.getByLabelText('Note'), 'Leave at the door')
  expect(screen.getByRole('button', { name: ROW_TITLE })).toHaveTextContent('Note')
  await user.click(collect())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    date: '2026-10-02',
    shipping_charged: 500,
    note: 'Leave at the door',
    payment: { kind: 'paid', payment_method_id: 1 },
  })
})

test('during a held save the whole row is inert, and Total stays outside the inert block', async () => {
  stubFetch({ reply: 'held' })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 1 })
  await ready()
  await user.click(screen.getByRole('button', { name: ROW_TITLE }))
  await act(async () => {
    collect().click()
  })
  const saving = await screen.findByRole('button', { name: 'Saving…' })
  expect(saving).not.toHaveAttribute('aria-disabled')
  expect(saving).toHaveAttribute('aria-busy', 'true')
  expect(screen.getByLabelText('Note').closest('[inert]')).not.toBeNull()
  expect(screen.getByRole('button', { name: ROW_TITLE }).closest('[inert]')).not.toBeNull()
  expect(screen.getByText('Total').closest('[inert]')).toBeNull()
  await act(async () => answerSave?.(json(201, { id: 55 })))
})

const PAST = '2026-09-28'

/** A Sale of one Product (quantity 1) whose price on `PAST` is `onPast` (`null`: no price that day). */
function mountReprice(onPast: number | null, shipping = '0'): RenderedCollect {
  rendered = renderCollect({
    lines: [{ productId: 7, quantity: '1' }],
    products: (date) => [productOf(7, 'Rosa', date === PAST ? onPast : 1000)],
    shipping,
    fetch: (path, init) => handler(path, init),
  })
  return rendered
}

async function changeDate(user: ReturnType<typeof userEvent.setup>, date: string): Promise<void> {
  await user.click(screen.getByRole('button', { name: ROW_TITLE }))
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } })
}

test('a date with other prices re-prices the Sale: the Total follows and one note says so', async () => {
  const user = userEvent.setup()
  mountReprice(2000)
  await ready()
  const before = screen.getByRole('button', { name: /^Collect/ }).textContent
  await changeDate(user, PAST)
  await waitFor(() => expect(screen.getByText('Prices updated for 28/09')).toBeInTheDocument())
  expect(screen.getByRole('button', { name: /^Collect/ }).textContent).not.toBe(before)
})

test('a Product with no price on the date shows its warning and Collect sends nothing', async () => {
  const user = userEvent.setup()
  mountReprice(null)
  await ready()
  await changeDate(user, PAST)
  await waitFor(() => expect(screen.getByText(/Rosa/, { selector: '[role="status"] *' })).toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Collect' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Collect' }))
  await expectPosts(0)
})

test('a negative shipping shows its refusal in the row and Collect sends nothing', async () => {
  const user = userEvent.setup()
  mountReprice(2000, '-5')
  await ready()
  await user.click(screen.getByRole('button', { name: /^Collect/ }))
  await expectPosts(0)
  expect(screen.getByRole('alert')).toHaveTextContent('Shipping cannot be negative')
})

// The re-pricing on a date change, through the harness: `products` answers per date and call.
const OTHER = '2026-09-27'
const rosa = (price: number | null) => [productOf(7, 'Rosa', price)]

function mountOn(spec: Pick<CollectSpec, 'products'> & Partial<CollectSpec>): RenderedCollect {
  rendered = renderCollect({ lines: [{ productId: 7, quantity: '1' }], ...spec, fetch: (path, init) => handler(path, init) })
  return rendered
}

/** Opens the row if it is closed, then types `date` in the Date field. */
async function setDate(user: ReturnType<typeof userEvent.setup>, date: string): Promise<void> {
  const row = screen.getByRole('button', { name: ROW_TITLE })
  if (row.getAttribute('aria-expanded') !== 'true') await user.click(row)
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } })
}

const totalRow = () => {
  const row = screen.getByText('Total').parentElement
  if (row === null) throw new Error('the Total row is not drawn')
  return row
}
const NOTE_PAST = 'Prices updated for 28/09'
const noPriceLine = (name: string) => `${name} has no price on 28/09`

const GETTING_TOTAL = 'Getting total…'
/** The loading mark has no role, name or text: it is the only thing the Total row hides from assistive technology. */
const totalMark = () => totalRow().querySelector('[aria-hidden="true"]')

/** No total and nothing to fix: the button says so, is unavailable and busy, and the Total row has its mark. */
function expectWaiting(): void {
  const button = screen.getByRole('button', { name: GETTING_TOTAL })
  expect(button).toHaveTextContent(GETTING_TOTAL)
  expect(button).toHaveAttribute('aria-disabled', 'true')
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(totalMark()).not.toBeNull()
  expect(totalRow().textContent).toMatch(/^Total\s*$/)
}

/** Something to fix: "Collect", unavailable and not busy, with no figure and no loading mark anywhere. */
function expectFix(): void {
  const button = screen.getByRole('button', { name: 'Collect' })
  expect(button).toHaveAttribute('aria-disabled', 'true')
  expect(button).toHaveAttribute('aria-busy', 'false')
  expect(totalMark()).toBeNull()
  expect(totalRow().textContent).toMatch(/^Total\s*$/)
  expect(noteRegion()).toBeEmptyDOMElement()
}

test.each<[string, 'held' | 'broken']>([
  ['held', 'held'],
  ['failed with a 500', 'broken'],
])('a price read %s is waiting, sends nothing and lets Close work', async (_name, answer) => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  mountOn({ products: (date) => (date === PAST ? answer : rosa(1000)), onClose })
  await ready()
  await setDate(user, PAST)
  await screen.findByRole('button', { name: GETTING_TOTAL })
  expectWaiting()
  await user.click(screen.getByRole('button', { name: GETTING_TOTAL }))
  await expectPosts(0)
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test.each<[string, () => RenderedCollect, string | null, string]>([
  ['held', () => mountOn({ products: (date) => (date === PAST ? 'held' : rosa(1000)) }), PAST, GETTING_TOTAL],
  ['failed', () => mountOn({ products: (date) => (date === PAST ? 'broken' : rosa(1000)) }), PAST, GETTING_TOTAL],
  ['unpriced', () => mountOn({ products: (date) => rosa(date === PAST ? null : 1000) }), PAST, 'Collect'],
  ['refused', () => mountOn({ products: rosa(1000), shipping: '-5' }), null, 'Collect'],
])('a tap or Enter with no total (%s) changes nothing: focus stays, no message, no request', async (_name, mountIt, date, label) => {
  const user = userEvent.setup()
  mountIt()
  if (date === null) await screen.findByRole('button', { name: ROW_TITLE })
  else {
    await ready()
    await setDate(user, date)
  }
  const button = await screen.findByRole('button', { name: label })
  const received = screen.getByRole('textbox', { name: 'Received' })
  await user.type(received, '5000')
  // Enter in a field submits the form even though Collect is `aria-disabled`.
  await user.keyboard('{Enter}')
  expect(received).toHaveFocus()
  await user.click(button)
  await user.keyboard('{Enter}')
  await expectPosts(0)
  expect(button).toHaveFocus()
  expect(field()).not.toHaveFocus()
  expect(received).toHaveValue('5000')
  expect(screen.queryByText('Choose how they pay to collect.')).not.toBeInTheDocument()
})

/** `PAST`'s first read is held; `release` answers it with the same price as every other date. */
const heldThenRosa = (date: string, call: number) => (date === PAST && call === 1 ? 'held' : rosa(1000))

test('a tap while waiting is not sent when the total arrives: the same button keeps the focus and the next tap sends once', async () => {
  const user = userEvent.setup()
  const view = mountOn({ products: heldThenRosa, proposal: 1 })
  // The payment methods list is read before the Products read is held.
  await ready()
  await setDate(user, PAST)
  const button = await screen.findByRole('button', { name: GETTING_TOTAL })
  await user.type(screen.getByLabelText('Note'), 'Leave at the door')
  await user.type(screen.getByRole('textbox', { name: 'Received' }), '5000')
  await user.click(button)
  await user.keyboard('{Enter}')
  view.release(PAST)
  await waitFor(() => expect(button).toHaveAccessibleName('Collect $ 1.000'))
  await expectPosts(0)
  expect(button).toHaveFocus()
  expect(button).not.toHaveAttribute('aria-disabled')
  expect(button).toHaveAttribute('aria-busy', 'false')
  expect(screen.getByLabelText('Note')).toHaveValue('Leave at the door')
  expect(screen.getByRole('textbox', { name: 'Received' })).toHaveValue('5000')
  await user.click(button)
  await waitFor(() => expect(sent).toHaveLength(1))
  await expectPosts(1)
  expect(sent[0]?.body).toMatchObject({ date: PAST, note: 'Leave at the door' })
})

test('the missing-method message appears only on a tap made with a total', async () => {
  const user = userEvent.setup()
  const view = mountOn({ products: heldThenRosa })
  await ready()
  await setDate(user, PAST)
  const button = await screen.findByRole('button', { name: GETTING_TOTAL })
  await user.click(button)
  view.release(PAST)
  await waitFor(() => expect(button).toHaveAccessibleName('Collect $ 1.000'))
  expect(screen.queryByText('Choose how they pay to collect.')).not.toBeInTheDocument()
  await user.click(button)
  expect(screen.getByText('Choose how they pay to collect.')).toBeInTheDocument()
  await expectPosts(0)
})

test('owing with no Customer keeps its line while waiting, and the tap leaves the focus on Collect', async () => {
  const user = userEvent.setup()
  mountOn({ products: (date) => (date === PAST ? 'held' : rosa(1000)) })
  await ready()
  await pickMethod(user, 'Owes it')
  await setDate(user, PAST)
  const button = await screen.findByRole('button', { name: GETTING_TOTAL })
  const owingLine = 'Owing needs a customer. Pick one, or choose how they pay.'
  expect(screen.getByText(owingLine)).toBeInTheDocument()
  await user.click(button)
  await expectPosts(0)
  expect(button).toHaveFocus()
  expect(screen.getByText(owingLine)).toBeInTheDocument()
})

test('while saving Collect is never aria-disabled, even if the sale stops being ready', async () => {
  stubFetch({ reply: 'held' })
  const user = userEvent.setup()
  const view = mountOn({ products: rosa(1000), proposal: 1 })
  await ready()
  await user.click(collect())
  const button = await screen.findByRole('button', { name: 'Saving…' })
  act(() => view.draft().setShipping('-5'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Shipping cannot be negative')
  expect(button).not.toHaveAttribute('aria-disabled')
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(button).toHaveAccessibleName('Saving…')
  await act(async () => answerSave?.(json(201, { id: 55 })))
})

test('a failed read for date A, then B, then A again refetches each date and prices again', async () => {
  const user = userEvent.setup()
  const view = mountOn({
    products: (date, call) => (date === PAST && call === 1 ? 'broken' : rosa(date === PAST ? 2000 : 1000)),
  })
  await ready()
  await setDate(user, PAST)
  await waitFor(() => expect(view.requests).toContain(`GET /api/products?on=${PAST}`))
  await waitFor(() => expectWaiting())
  await setDate(user, OTHER)
  await waitFor(() => expect(screen.getByRole('button', { name: /^Collect \$/ })).toBeInTheDocument())
  await setDate(user, PAST)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect $ 2.000' })).toBeInTheDocument())
  expect(view.requests.filter((request) => request === `GET /api/products?on=${PAST}`)).toHaveLength(2)
  expect(view.requests.filter((request) => request === `GET /api/products?on=${OTHER}`)).toHaveLength(1)
})

test('with the stock and suggestions reads both failing, a date change still re-prices and Collect sends', async () => {
  const user = userEvent.setup()
  mountOn({ products: (date) => rosa(date === PAST ? 2000 : 1000), broken: ['stock', 'suggestions'], proposal: 1 })
  await ready()
  await setDate(user, PAST)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect $ 2.000' })).toBeInTheDocument())
  await user.click(screen.getByRole('button', { name: 'Collect $ 2.000' }))
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ date: PAST, shipping_charged: 0 })
})

test('clearing the date keeps the date, makes no request and keeps the total', async () => {
  const user = userEvent.setup()
  const view = mountOn({ products: (date) => rosa(date === PAST ? 2000 : 1000) })
  await ready()
  await setDate(user, PAST)
  await screen.findByRole('button', { name: 'Collect $ 2.000' })
  const asked = view.requests.length
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '' } })
  // The shared date row settles the emptied input when the field is left.
  fireEvent.blur(screen.getByLabelText('Date'))
  expect(screen.getByLabelText('Date')).toHaveValue(PAST)
  expect(screen.getByRole('button', { name: 'Collect $ 2.000' })).toBeInTheDocument()
  expect(totalRow()).toHaveTextContent('$ 2.000')
  await expectPosts(0)
  expect(view.requests).toHaveLength(asked)
})

/** The Date, shipping and note row's status region: after the Sheet's warnings, before Change. */
const noteRegion = () => screen.getAllByRole('status')[1] as HTMLElement

test('while the prices load the date row shows no loading mark: the Total row has the only one', async () => {
  const user = userEvent.setup()
  mountOn({ products: (date) => (date === PAST ? 'held' : rosa(1000)) })
  await ready()
  await setDate(user, PAST)
  await waitFor(() => expect(totalRow().querySelector('[aria-hidden="true"]')).not.toBeNull())
  expect(noteRegion()).toBeEmptyDOMElement()
})

test("the reprice note's space is held for the chosen date from the opening date on, and stays empty of text", async () => {
  const user = userEvent.setup()
  mountOn({ products: (date) => (date === PAST ? 'held' : rosa(1000)) })
  await ready()
  // The sizer has no role, name or text to be found by, only the words it draws.
  const sizer = () => document.querySelector('.cobro__repreciado-medida')
  expect(sizer()).toBeNull()
  await setDate(user, PAST)
  await user.click(screen.getByRole('button', { name: ROW_TITLE }))
  expect(sizer()).toHaveAttribute('data-sizer', NOTE_PAST)
  expect(screen.queryByText(NOTE_PAST)).not.toBeInTheDocument()
  await setDate(user, TODAY)
  await user.click(screen.getByRole('button', { name: ROW_TITLE }))
  expect(sizer()).toBeNull()
})

describe('the reprice note', () => {
  test('a shipping-only change never shows it, and the Total follows the shipping', async () => {
    const user = userEvent.setup()
    mountOn({ products: rosa(1000) })
    await ready()
    await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    await user.type(screen.getByLabelText('Shipping charged'), '300')
    await screen.findByRole('button', { name: 'Collect $ 1.300' })
    expect(screen.queryByText(/Prices updated/)).not.toBeInTheDocument()
  })

  test('a date whose refetch gives the same goods total shows none', async () => {
    const user = userEvent.setup()
    const view = mountOn({ products: rosa(1000) })
    await ready()
    await setDate(user, PAST)
    await waitFor(() => expect(view.requests).toContain(`GET /api/products?on=${PAST}`))
    await screen.findByRole('button', { name: 'Collect $ 1.000' })
    expect(screen.queryByText(/Prices updated/)).not.toBeInTheDocument()
  })

  test('it shows in a status region, and goes when the date goes back', async () => {
    const user = userEvent.setup()
    mountOn({ products: (date) => rosa(date === PAST ? 2000 : 1000) })
    await ready()
    await setDate(user, PAST)
    const note = await screen.findByText(NOTE_PAST)
    expect(note.closest('[role="status"]')).not.toBeNull()
    await setDate(user, TODAY)
    await waitFor(() => expect(screen.queryByText(NOTE_PAST)).not.toBeInTheDocument())
    expect(await screen.findByRole('button', { name: 'Collect $ 1.000' })).toBeInTheDocument()
  })

  test('it is absent after Close and reopening, whose snapshot is the new date and goods', async () => {
    const user = userEvent.setup()
    const view = mountOn({ products: (date) => rosa(date === PAST ? 2000 : 1000) })
    await ready()
    await setDate(user, PAST)
    await screen.findByText(NOTE_PAST)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    view.reopen()
    await screen.findByRole('button', { name: 'Collect $ 2.000' })
    expect(screen.queryByText(/Prices updated/)).not.toBeInTheDocument()
  })
})

test('with shipping above $0 at opening the Total row, the label and Change read the total with shipping', async () => {
  const user = userEvent.setup()
  mountOn({ products: rosa(1000), shipping: '500' })
  await ready()
  expect(screen.getByRole('button', { name: 'Collect $ 1.500' })).toBeInTheDocument()
  expect(totalRow()).toHaveTextContent('$ 1.500')
  await user.type(screen.getByRole('textbox', { name: 'Received' }), '2000')
  expect(screen.getAllByRole('status').some((region) => /Change\s*\$ 500/.test(region.textContent ?? ''))).toBe(true)
})

describe('lines without a price on the date', () => {
  test('the warning shows with the row collapsed, names the Product, and goes when the date goes back', async () => {
    const user = userEvent.setup()
    mountOn({
      lines: [
        { productId: 7, quantity: '1' },
        { productId: 8, quantity: '1' },
      ],
      products: (date) => (date === PAST ? rosa(1000) : [productOf(7, 'Rosa', 1000), productOf(8, 'Lirio', 500)]),
    })
    await ready()
    await setDate(user, PAST)
    await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    expect(screen.getByRole('button', { name: ROW_TITLE })).toHaveAttribute('aria-expanded', 'false')
    const warning = await screen.findByText(noPriceLine('Lirio'))
    expect(warning.closest('[role="status"]')).not.toBeNull()
    expect(warning.closest('[inert]')).toBeNull()
    expectFix()
    await setDate(user, TODAY)
    await waitFor(() => expect(screen.queryByText(noPriceLine('Lirio'))).not.toBeInTheDocument())
    expect(await screen.findByRole('button', { name: /^Collect \$/ })).toBeInTheDocument()
  })

  test.each<[string, Pick<CollectSpec, 'lines'>]>([
    ['a Gift', { lines: [{ productId: 7, quantity: '1', gift: true }] }],
    ['a Special price', { lines: [{ productId: 7, quantity: '1', special: '500' }] }],
  ])('%s line never warns, and the Sheet still collects', async (_name, lines) => {
    const user = userEvent.setup()
    mountOn({ ...lines, products: (date) => rosa(date === PAST ? null : 1000), proposal: 1 })
    await ready()
    await setDate(user, PAST)
    await waitFor(() => expect(screen.getByRole('button', { name: /^Collect \$/ })).toBeEnabled())
    expect(screen.queryByText(/has no price on/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Collect \$/ }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.body).toMatchObject({ date: PAST })
  })
})

describe('a save held in flight', () => {
  test('sends the body of the tap whatever the form does after, ignores Close, Escape and a history pop, and releases on a failure', async () => {
    stubFetch({ reply: 'held' })
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onSavingChange = vi.fn()
    const view = mountOn({
      lines: [
        { productId: 8, quantity: '1' },
        { productId: 7, quantity: '1' },
      ],
      products: [productOf(7, 'Rosa', 1000), productOf(8, 'Lirio', 500)],
      proposal: 1,
      shipping: '300',
      note: 'first',
      onClose,
      onSavingChange,
    })
    await ready()
    await act(async () => {
      collect().click()
    })
    await screen.findByRole('button', { name: 'Saving…' })
    act(() => {
      view.draft().setNote('second')
      view.draft().setShipping('900')
    })
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.keyboard('{Escape}')
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument()
    expect(sent).toHaveLength(1)
    expect(sent[0]?.body).toEqual({
      date: '2026-10-02',
      customer_id: null,
      shipping_charged: 300,
      note: 'first',
      payment: { kind: 'paid', payment_method_id: 1 },
      lines: [
        { product_id: 8, quantity: '1', gift: false, special_price: null },
        { product_id: 7, quantity: '1', gift: false, special_price: null },
      ],
      save_key: newSaveKey(),
    })
    await act(async () => answerSave?.(json(500, { detail: 'no' })))
    await waitFor(() => expect(onSavingChange.mock.calls).toEqual([[true], [false]]))
    expect(await screen.findByRole('button', { name: /^Collect \$/ })).toBeInTheDocument()
  })
})

describe('the shipping amount', () => {
  test('a blank shipping saves 0', async () => {
    const user = userEvent.setup()
    mountOn({ products: rosa(1000), proposal: 1, shipping: '' })
    await ready()
    await user.click(collect())
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.body).toMatchObject({ shipping_charged: 0 })
  })

  test.each([
    ['collapsed', false],
    ['open', true],
  ])('-5 shows the refusal once with the row %s and no figure, and fixing it brings the total back', async (_name, opened) => {
    const user = userEvent.setup()
    mountOn({ products: rosa(1000), shipping: '-5' })
    await screen.findByRole('button', { name: ROW_TITLE })
    if (opened) await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('Shipping cannot be negative')
    expectFix()
    if (!opened) await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    const shipping = screen.getByLabelText('Shipping charged')
    await user.clear(shipping)
    await user.type(shipping, '200')
    await screen.findByRole('button', { name: 'Collect $ 1.200' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test.each<[string, 'held' | 'broken']>([
    ['held', 'held'],
    ['failed', 'broken'],
  ])('-5 is fix with the date read %s, its refusal visible with the row closed', async (_name, answer) => {
    const user = userEvent.setup()
    const view = mountOn({ products: (date) => (date === PAST ? answer : rosa(1000)), shipping: '-5' })
    await screen.findByRole('button', { name: ROW_TITLE })
    await setDate(user, PAST)
    await waitFor(() => expect(view.requests).toContain(`GET /api/products?on=${PAST}`))
    await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    expect(screen.getByRole('button', { name: ROW_TITLE })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('alert')).toHaveTextContent('Shipping cannot be negative')
    expectFix()
  })

  test('-5 with an unpriced line shows both causes with the row closed', async () => {
    const user = userEvent.setup()
    mountOn({ products: (date) => rosa(date === PAST ? null : 1000), shipping: '-5' })
    await screen.findByRole('button', { name: ROW_TITLE })
    await setDate(user, PAST)
    await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    expect(await screen.findByText(noPriceLine('Rosa'))).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Shipping cannot be negative')
    expectFix()
  })
})

// The sender knows there is a Session by `me` in the app's own cache, not the harness's. The stack
// of an error thrown under test names files that are not the app's, so it would be ignored as
// foreign (see `errorReports/report.test.ts`).
test('a save that fails unexpectedly after it was accepted sends one report and shows the not-saved text', async () => {
  const stackTraceLimit = Error.stackTraceLimit
  Error.stackTraceLimit = 0
  queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
  const removeQueries = QueryClient.prototype.removeQueries
  let broken = false
  const spy = vi.spyOn(QueryClient.prototype, 'removeQueries').mockImplementation(function (this: QueryClient, filters) {
    if (!broken && String(filters?.queryKey) === String(keys.panel())) {
      broken = true
      throw new TypeError('the Panel cannot be dropped')
    }
    removeQueries.call(this, filters)
  })
  onTestFinished(() => {
    spy.mockRestore()
    Error.stackTraceLimit = stackTraceLimit
    queryClient.clear()
  })
  const user = userEvent.setup()
  mount({ priced: pricedOf(3000), proposal: 2 })
  await ready()

  await user.click(collect())

  expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument()
  const reports = vi.mocked(fetch).mock.calls.filter(([path]) => path === '/error-reports')
  expect(reports.map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)).toEqual(['TypeError'])
})

describe('each problem of the lines', () => {
  const QUANTITY_WARNING = 'Rosa: Enter a quantity above 0.'
  const LINES = [
    { productId: 8, quantity: '1' },
    { productId: 7, quantity: '1' },
    { productId: 9, quantity: '1' },
  ]
  const ALL = [productOf(8, 'Lirio', 500), productOf(7, 'Rosa', 1000), productOf(9, 'Dalia', 700)]
  /** `PAST` has no price for Lirio or Rosa and no longer offers Dalia. */
  const PAST_PRODUCTS = [productOf(8, 'Lirio', null), productOf(7, 'Rosa', null)]
  /** The Sheet's own warnings, under Total: the first status region, one child per warning. */
  const warningTexts = () => Array.from((screen.getAllByRole('status')[0] as HTMLElement).children, (child) => child.textContent)
  const rowExpanded = () => screen.getByRole('button', { name: ROW_TITLE }).getAttribute('aria-expanded')

  async function closeRow(user: ReturnType<typeof userEvent.setup>): Promise<void> {
    await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    expect(rowExpanded()).toBe('false')
  }

  test.each<[string, 'held' | 'broken']>([
    ['held', 'held'],
    ['failed', 'broken'],
  ])("a quantity refused after opening is fix with its sentence while the new date's Products are %s", async (_name, answer) => {
    const user = userEvent.setup()
    mountOn({ products: (date) => (date === PAST ? answer : rosa(1000)) })
    await ready()
    await setDate(user, PAST)
    await screen.findByRole('button', { name: GETTING_TOTAL })
    drive((draft) => draft.writeQuantity(7, '0', false))
    const warning = await screen.findByText(QUANTITY_WARNING)
    expect(warning.closest('[role="status"]')).not.toBeNull()
    expect(warning.closest('[inert]')).toBeNull()
    expectFix()
    expect(warningTexts()).toEqual([QUANTITY_WARNING])
    await user.click(screen.getByRole('button', { name: 'Collect' }))
    await expectPosts(0)
  })

  test.each<[string, 'held' | 'broken', CollectSpec['settingsLater']]>([
    ['held', 'held', undefined],
    ['failed', 'broken', undefined],
    ['held, with the settings then failing', 'held', 'broken'],
    ['held, with the settings then held', 'held', 'held'],
  ])(
    "a missing price and a gone Product are waiting while the new date's Products are %s, and fix once they are in",
    async (_name, answer, settingsLater) => {
      const user = userEvent.setup()
      const view = mountOn({
        lines: LINES,
        products: (date, call) => (date !== PAST ? ALL : call === 1 ? answer : PAST_PRODUCTS),
        settingsLater,
      })
      await ready()
      await setDate(user, PAST)
      await screen.findByRole('button', { name: GETTING_TOTAL })
      expectWaiting()
      expect(warningTexts()).toEqual([])
      // A held read is answered; a failed one is read again by choosing its date again.
      if (answer === 'held') view.release(PAST)
      else {
        await setDate(user, OTHER)
        await screen.findByRole('button', { name: /^Collect \$/ })
        await setDate(user, PAST)
      }
      await screen.findByText(noPriceLine('Dalia'))
      expectFix()
      expect(warningTexts()).toEqual([noPriceLine('Lirio'), noPriceLine('Rosa'), noPriceLine('Dalia')])
      await user.click(screen.getByRole('button', { name: 'Collect' }))
      await expectPosts(0)
    },
  )

  test('with the row closed every warning shows, in line order, quantity first on one Product', async () => {
    const user = userEvent.setup()
    mountOn({ lines: LINES, products: (date) => (date === PAST ? PAST_PRODUCTS : ALL) })
    await ready()
    await setDate(user, PAST)
    await closeRow(user)
    drive((draft) => draft.writeQuantity(7, '0', false))
    await screen.findByText(QUANTITY_WARNING)
    expect(warningTexts()).toEqual([
      noPriceLine('Lirio'),
      QUANTITY_WARNING,
      noPriceLine('Rosa'),
      noPriceLine('Dalia'),
    ])
    expectFix()
    expect(screen.queryByText(/no longer available/)).not.toBeInTheDocument()
  })

  test('a date change away from a date with no price is waiting until the new Products are in', async () => {
    const user = userEvent.setup()
    const view = mountOn({
      products: (date, call) => (date === PAST ? rosa(null) : date === OTHER && call === 1 ? 'held' : rosa(1000)),
    })
    await ready()
    await setDate(user, PAST)
    await screen.findByText(noPriceLine('Rosa'))
    await setDate(user, OTHER)
    await screen.findByRole('button', { name: GETTING_TOTAL })
    expectWaiting()
    expect(warningTexts()).toEqual([])
    view.release(OTHER)
    expect(await screen.findByRole('button', { name: 'Collect $ 1.000' })).toBeInTheDocument()
  })

  test('once everything is fixed the total is back, with the shipping, the Note and the payment choice kept', async () => {
    const user = userEvent.setup()
    mountOn({ products: rosa(1000) })
    await ready()
    await pickMethod(user, 'Owes it')
    await user.click(screen.getByRole('button', { name: ROW_TITLE }))
    await user.clear(screen.getByLabelText('Shipping charged'))
    await user.type(screen.getByLabelText('Shipping charged'), '300')
    await user.type(screen.getByLabelText('Note'), 'Leave at the door')
    drive((draft) => draft.writeQuantity(7, '0', false))
    await screen.findByText(QUANTITY_WARNING)
    await user.click(screen.getByRole('button', { name: 'Collect' }))
    drive((draft) => draft.writeQuantity(7, '2', false))
    expect(await screen.findByRole('button', { name: 'Collect $ 2.300' })).toBeInTheDocument()
    expect(warningTexts()).toEqual([])
    expect(screen.getByLabelText('Shipping charged')).toHaveValue('300')
    expect(screen.getByLabelText('Note')).toHaveValue('Leave at the door')
    expect(field()).toHaveAccessibleName(/Owes it/)
    await expectPosts(0)
  })
})
