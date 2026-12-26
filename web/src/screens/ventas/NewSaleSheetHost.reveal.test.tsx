/**
 * The note a saved Sale leaves for the Customer's card to reveal its row (Payment reveal,
 * docs/product/payment-reveal.md), at the host's seam: `mountHost` with `fetch` faked, read through
 * `takeJustRecorded`. `ScrollSync` is not mounted here, so nothing else takes the note. A caller's own
 * `onSaved` is in `NewSaleSheetHost.test.tsx`, which can pass one.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { newSaleFor } from '../../components/feedback'
import { takeJustRecorded } from '../../justRecorded'
import { CUSTOMER, pathTo, SALES } from '../../routes'
import { addLine, ANA, back, type Harness, json, mountHost, openSearch, sale, saveSale } from '../../test/newSaleHost'

afterEach(() => {
  takeJustRecorded()
  cleanup()
  vi.unstubAllGlobals()
})

const FILE = pathTo(CUSTOMER, { id: ANA.id })

/** New sale opened from Ana's card; her own read answers, the list stays the harness's. */
const mountFromCard = (options: Parameters<typeof mountHost>[0] = {}): Harness =>
  mountHost({
    entry: newSaleFor(String(ANA.id)),
    start: { pathname: FILE },
    serve: (url) => (url === FILE ? json(200, ANA) : undefined),
    ...options,
  })

const landsOn = (h: Harness, path: string) => waitFor(() => expect(h.router.state.location.pathname).toBe(path))

test('a saved Sale leaves the note of its Customer, its kind and its id', async () => {
  const h = mountFromCard()
  await saveSale(h)
  await landsOn(h, FILE)
  expect(takeJustRecorded()).toEqual({ customerId: ANA.id, kind: 'sale', id: 55 })
})

const close = (h: Harness) => h.user.click(within(sale()).getByRole('button', { name: 'Close' }))

test.each([
  ['Close', close],
  ['system back', back],
  [
    'a discard',
    async (h: Harness) => {
      await addLine(h)
      await close(h)
      await h.user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    },
  ],
] as const)('leaving by %s leaves no note', async (_name, exit) => {
  const h = mountFromCard()
  await within(sale()).findByText(ANA.name)
  await exit(h)
  await landsOn(h, FILE)
  expect(takeJustRecorded()).toBeNull()
})

test('a failed save leaves no note', async () => {
  const h = mountFromCard({ save: 'network' })
  await saveSale(h)
  await screen.findByText(/offline/i)
  expect(h.saves).toHaveLength(1)
  expect(takeJustRecorded()).toBeNull()
})

test('a Customer changed inside New sale gets the note, not the one New sale opened with', async () => {
  const beto = { ...ANA, id: 6, name: 'Beto' }
  const h = mountFromCard({
    serve: (url, init) => {
      if (url === FILE) return json(200, ANA)
      return url.startsWith('/customers') && init?.method !== 'POST' ? json(200, [ANA, beto]) : undefined
    },
  })
  const search = await openSearch(h)
  await h.user.type(within(search).getByRole('searchbox', { name: 'Search customers' }), beto.name)
  await h.user.click(await within(search).findByRole('button', { name: /^Beto/ }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull())
  await saveSale(h)
  await landsOn(h, FILE)
  expect(takeJustRecorded()).toEqual({ customerId: beto.id, kind: 'sale', id: 55 })
})

test('a Sale with no Customer leaves no note', async () => {
  const h = mountHost()
  await saveSale(h)
  await landsOn(h, SALES)
  expect(h.saves).toHaveLength(1)
  expect(takeJustRecorded()).toBeNull()
})
