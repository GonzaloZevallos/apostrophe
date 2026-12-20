/**
 * `NewSaleSheetHost` (unrouted) after a save and after a discard, at the plan's seam: where the sale lands
 * for each entry state it can be opened in. `mountHost` builds the history with the real `createMemoryRouter`
 * (no mocked navigate), so the host's `-(depth + 1)` traversal is what moves the router: a save runs from
 * depth 1 (Collect open over the sale) and a discard from depth 0. Every state comes from `inAppState(...)`
 * (`newSaleFor` only as its extra).
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { customerQueryOptions, type Customer } from '../../api/customers'
import { newSaleFor } from '../../components/feedback'
import { COMMON_TEXT } from '../../copy/common'
import { SALES_TEXT } from '../../copy/sales'
import { CUSTOMERS, HOME, SALES } from '../../routes'
import { addLine, ANA, type Harness, json, mountHost, sale } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

interface Row {
  name: string
  mount: () => Harness
  landing: string
  /** The name the toast carries. */
  customer: string
  /** `REPLACE` when there is no entry below the host to go back to, `POP` otherwise. */
  action: 'POP' | 'REPLACE'
  /** A reload that kept the marker: the Customer is read again and nothing else was kept. */
  reloaded?: boolean
}

/** Ana as the Customer read returns her (the harness's `ANA` types `standing` as a bare string). */
const CACHED_ANA: Customer = { ...ANA, standing: 'settled' }
const FILE = `/customers/${ANA.id}`
const openedForAna = { entry: newSaleFor(String(ANA.id)), start: { pathname: FILE } }

/** Answers only the one read `customerQueryOptions` makes; the default `/customers` fallback is a list. */
const serveAna = (url: string): Response | undefined => (url === `/customers/${ANA.id}` ? json(200, ANA) : undefined)

const ROWS: readonly Row[] = [
  { name: 'the phone, from Home', mount: () => mountHost({ start: { pathname: HOME } }), landing: HOME, customer: SALES_TEXT.noCustomer, action: 'POP' },
  {
    name: 'the phone, from Customers',
    mount: () => mountHost({ start: { pathname: CUSTOMERS } }),
    landing: CUSTOMERS,
    customer: SALES_TEXT.noCustomer,
    action: 'POP',
  },
  { name: 'the rail, from Sales', mount: () => mountHost({ start: { pathname: SALES } }), landing: SALES, customer: SALES_TEXT.noCustomer, action: 'POP' },
  {
    name: "the Customer's file",
    mount: () =>
      mountHost({
        ...openedForAna,
        // The seeded Customer is read again on mount; the default `/customers` fallback would answer a list.
        serve: serveAna,
        seed: (client) => client.setQueryData(customerQueryOptions(String(ANA.id)).queryKey, CACHED_ANA),
      }),
    landing: FILE,
    customer: ANA.name,
    action: 'POP',
  },
  // Listo.tsx:52-53 replaces Done with HOME, then pushes the sale with inAppState({ pathname: HOME }): the
  // entry below the sale is Home, as in the first row.
  { name: 'Listo', mount: () => mountHost({ start: { pathname: HOME } }), landing: HOME, customer: SALES_TEXT.noCustomer, action: 'POP' },
  { name: 'no state', mount: () => mountHost({ start: null }), landing: SALES, customer: SALES_TEXT.noCustomer, action: 'REPLACE' },
  {
    name: 'a reload that kept the marker',
    mount: () => mountHost({ ...openedForAna, serve: serveAna }),
    landing: FILE,
    customer: ANA.name,
    action: 'POP',
    reloaded: true,
  },
]

const ROW = /^Date, shipping and note/

/** What the sale looks like straight after a reload: the Customer read again, nothing else kept. */
async function expectOpenedBare(): Promise<void> {
  expect(await within(sale()).findByText(ANA.name)).toBeInTheDocument()
  expect(within(sale()).getByText('Add a product to collect')).toBeInTheDocument()
}

const landed = (h: Harness, row: Row) => waitFor(() => expect(h.router.state.location.pathname).toBe(row.landing))

describe.each(ROWS)('opened from $name', (row) => {
  test('a save lands on the starting place with the toast', async () => {
    const h = row.mount()
    if (row.reloaded === true) await expectOpenedBare()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
    if (row.reloaded === true) {
      await h.user.click(within(dialog).getByRole('button', { name: ROW }))
      expect(within(dialog).getByLabelText('Shipping charged')).toHaveValue('0')
      expect(within(dialog).getByLabelText('Note')).toHaveValue('')
    }
    await h.user.click(await within(dialog).findByRole('button', { name: /^How they pay/ }))
    await h.user.click(await screen.findByRole('button', { name: 'Cash' }))
    await h.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))

    await landed(h, row)
    expect(h.router.state.historyAction).toBe(row.action)
    expect(await screen.findByRole('status')).toHaveTextContent(`Sale to ${row.customer} saved`)
    expect(h.saves).toHaveLength(1)
  })

  test('a discard lands on the starting place with no toast', async () => {
    const h = row.mount()
    if (row.reloaded === true) await expectOpenedBare()
    await addLine(h)
    await h.user.click(within(sale()).getByRole('button', { name: 'Close' }))
    await h.user.click(await screen.findByRole('button', { name: COMMON_TEXT.yesDiscard }))

    await landed(h, row)
    expect(h.router.state.historyAction).toBe(row.action)
    expect(screen.queryByRole('status')).toBeNull()
    expect(h.saves).toHaveLength(0)
  })
})
