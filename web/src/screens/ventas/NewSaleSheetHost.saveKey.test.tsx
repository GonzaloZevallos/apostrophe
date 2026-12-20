/**
 * The Save key `NewSaleSheetHost` sends, at the plan's seam: Testing Library over `test/newSaleHost.tsx`,
 * `fetch` faked. One key per Sale in progress: a retry, a corrected save and another method all carry the
 * first POST's `save_key`, a replay exits like any save, and the key is never shown anywhere. The key is
 * real here (`crypto.randomUUID` is spied with distinct values), so a test only compares keys, never a literal.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { SALES_TEXT } from '../../copy/sales'
import { SALE_NEW, SALES } from '../../routes'
import { addLine, back, chooseMethod, type Harness, json, mountHost, saveSale, tapCollect } from '../../test/newSaleHost'

type Reply = () => Response | Promise<Response>
const NETWORK: Reply = () => Promise.reject(new TypeError('network down'))
const NOT_SAVED = /The sale was not saved/
const FAILED = /You're offline|The sale was not saved/

let counter = 0
beforeEach(() => {
  counter = 0
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Mounts the host with `POST /sales` answered by these replies in turn (the last one repeats). */
function mountScripted(
  replies: Reply[],
  options: Parameters<typeof mountHost>[0] = {},
): { h: Harness; sent: () => unknown[]; bodies: { save_key: unknown; lines: unknown[] }[] } {
  const bodies: { save_key: unknown; lines: unknown[] }[] = []
  const h = mountHost({
    ...options,
    serve: (url, init) => {
      const other = options.serve?.(url, init)
      if (other !== undefined) return other
      if (url !== '/sales' || init?.method !== 'POST') return undefined
      bodies.push(JSON.parse(String(init.body)))
      return replies[Math.min(bodies.length, replies.length) - 1]?.() as Response
    },
  })
  return { h, sent: () => bodies.map((body) => body.save_key), bodies }
}

const dialog = () => screen.getByRole('dialog', { name: /^The sale/ })

describe('one key across the saves of one Sale in progress', () => {
  test('a retry after fetch rejects sends the same non-empty key', async () => {
    const { h, sent } = mountScripted([NETWORK, () => json(201, { id: 55 })])
    await saveSale(h)
    expect(await within(dialog()).findByText(FAILED)).toBeInTheDocument()
    await tapCollect(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    const [first, second] = sent()
    expect(typeof first).toBe('string')
    expect(first).not.toBe('')
    expect(second).toBe(first)
  })

  test('a 422-refused save, then a corrected save, sends the same key', async () => {
    const { h, sent } = mountScripted([() => json(422, { detail: 'invalid' }), () => json(201, { id: 55 })])
    await saveSale(h)
    expect(await within(dialog()).findByText(NOT_SAVED)).toBeInTheDocument()
    await h.user.click(within(dialog()).getByRole('button', { name: /^How they pay/ }))
    await h.user.click(await screen.findByRole('button', { name: 'Transfer' }))
    await tapCollect(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).toBe(sent()[0])
  })

  test('a payment_method.unavailable refusal, then another method, sends the same key', async () => {
    const { h, sent, bodies } = mountScripted([
      () => json(404, { code: 'payment_method.unavailable' }),
      () => json(201, { id: 55 }),
    ])
    await saveSale(h)
    await waitFor(() => expect(sent()).toHaveLength(1))
    await h.user.click(await within(dialog()).findByRole('button', { name: /^How they pay/ }))
    await h.user.click(await screen.findByRole('button', { name: 'Transfer' }))
    await tapCollect(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).toBe(sent()[0])
    expect(bodies[1]).toMatchObject({ payment: { kind: 'paid', payment_method_id: 2 } })
  })

  test('under StrictMode every POST carries one key', async () => {
    const { h, sent } = mountScripted([NETWORK, () => json(201, { id: 55 })], { strict: true })
    await saveSale(h)
    await within(dialog()).findByText(FAILED)
    await tapCollect(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(new Set(sent()).size).toBe(1)
  })

  test('a change of the outlet today after mount keeps the earlier key', async () => {
    const { h, sent } = mountScripted([NETWORK, () => json(201, { id: 55 })])
    await saveSale(h)
    await within(dialog()).findByText(FAILED)
    h.setToday('2026-10-03')
    await tapCollect(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).toBe(sent()[0])
  })

  test('a reject, an edit of the lines, then a 409 keeps the key and the lines and shows the already-saved notice', async () => {
    const { h, sent, bodies } = mountScripted([NETWORK, () => json(409, { code: 'sale.key_already_used' })])
    await saveSale(h)
    await within(dialog()).findByText(FAILED)
    await h.user.click(within(dialog()).getByRole('button', { name: 'Close' }))
    await h.user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    await tapCollect(h)
    expect(await within(dialog()).findByText(SALES_TEXT.saleKeyAlreadyUsed)).toBeInTheDocument()
    expect(within(dialog()).queryByText(NOT_SAVED)).not.toBeInTheDocument()
    expect(sent()).toHaveLength(2)
    expect(sent()[1]).toBe(sent()[0])
    expect(bodies[1]?.lines).toHaveLength(2)
    expect(h.router.state.location.pathname).not.toBe(SALES)
  })
})

describe('a replay', () => {
  test('a reject, then a 201 with the first body, exits like any save', async () => {
    const { h, sent } = mountScripted([NETWORK, () => json(201, { id: 55 })], { sales: <h1>Sales list</h1> })
    await saveSale(h)
    await within(dialog()).findByText(FAILED)
    await tapCollect(h)
    expect(await screen.findByRole('heading', { name: 'Sales list' })).toBeInTheDocument()
    expect(h.router.state.location.pathname).toBe(SALES)
    expect(sent()[1]).toBe(sent()[0])
  })
})

describe('the key stays out of sight', () => {
  test('after a save it is in no console call, storage entry or location', async () => {
    const consoleCalls = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method))
    const { h, sent } = mountScripted([() => json(201, { id: 55 })], { sales: <h1>Sales list</h1> })
    await addLine(h)
    await chooseMethod(h, 'Cash')
    await tapCollect(h)
    await screen.findByRole('heading', { name: 'Sales list' })
    const saved = String(sent()[0])
    expect(saved).not.toBe('')
    expect(JSON.stringify(consoleCalls.map((spy) => spy.mock.calls))).not.toContain(saved)
    expect(JSON.stringify({ ...localStorage })).not.toContain(saved)
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(saved)
    const { pathname, search, hash, state } = h.router.state.location
    expect(JSON.stringify([pathname, search, hash, state])).not.toContain(saved)
  })
})

describe('another key on each exit', () => {
  const reopen = async (h: Harness) => {
    await waitFor(() => expect(h.lifecycle.unmounted).toBe(1))
    await act(() => h.router.navigate(SALE_NEW))
  }
  const sentKey = (index: number) => vi.mocked(crypto.randomUUID).mock.results[index]?.value as string

  test('a save, then a new New sale, mints a second key', async () => {
    const { h, sent } = mountScripted([() => json(201, { id: 55 })], { sales: <h1>Sales list</h1> })
    await saveSale(h)
    await screen.findByRole('heading', { name: 'Sales list' })
    await reopen(h)
    await saveSale(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).not.toBe(sent()[0])
  })

  test.each([
    ['Close on a clean sale', false],
    ['"Yes, discard it"', true],
  ])('%s, then reopening, sends a key born by the new mount', async (_name, dirty) => {
    const { h, sent } = mountScripted([() => json(201, { id: 55 })], { sales: <h1>Sales list</h1> })
    if (dirty) await addLine(h)
    await h.user.click(await within(await screen.findByRole('dialog', { name: 'New sale' })).findByRole('button', { name: 'Close' }))
    if (dirty) await h.user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    await screen.findByRole('heading', { name: 'Sales list' })
    await reopen(h)
    await saveSale(h)
    await waitFor(() => expect(sent()).toHaveLength(1))
    expect(h.lifecycle.mounted).toBe(2)
    expect(sent()[0]).toBe(sentKey(1))
    expect(sent()[0]).not.toBe(sentKey(0))
  })

  test('Undo of a saved sale, then a new New sale, mints a second key', async () => {
    const { h, sent } = mountScripted([() => json(201, { id: 55 })], {
      sales: <h1>Sales list</h1>,
      serve: (url, init) => (url === '/sales/55' && init?.method === 'DELETE' ? json(200, { returned: [] }) : undefined),
    })
    await saveSale(h)
    await h.user.click(await screen.findByRole('button', { name: 'Undo' }))
    await screen.findByText(/Sale deleted/)
    await reopen(h)
    await saveSale(h)
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(h.lifecycle.mounted).toBe(2)
    expect(sent()[1]).not.toBe(sent()[0])
  })

  test('system back on a dirty draft, confirmed, then reopening, sends a key born by the new mount', async () => {
    const { h, sent } = mountScripted([() => json(201, { id: 55 })], { sales: <h1>Sales list</h1> })
    await addLine(h)
    await back(h)
    await h.user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    await screen.findByRole('heading', { name: 'Sales list' })
    await reopen(h)
    await saveSale(h)
    await waitFor(() => expect(sent()).toHaveLength(1))
    expect(h.lifecycle.mounted).toBe(2)
    expect(sent()[0]).toBe(sentKey(1))
    expect(sent()[0]).not.toBe(sentKey(0))
  })
})
