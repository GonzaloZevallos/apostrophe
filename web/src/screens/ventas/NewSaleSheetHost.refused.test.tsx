/**
 * `NewSaleSheetHost` (unrouted) at its seam, for lines the single read refuses or holds: a line whose
 * Product is gone on the sale's date blocks Save and Collect, the Products read held or refreshing blocks
 * them without refusing anything, and a date that keeps the Products keeps the lines valid. Testing
 * Library over `test/newSaleHost.tsx`, `fetch` faked, Products answered per date. The Products list's own
 * price, stepper and Loading-mark checks for a refused line belong to the issue numbered 1535.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { sheetDepth } from '../../components/useSheetStack'
import { SALE_NEW } from '../../routes'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import { type Harness, mountHost } from '../../test/newSaleHost'
import { OTHER_DAY, PRODUCTS, TODAY } from './renderNuevaVentaSheet'

// The draft the host drives, captured so a test can set the date (the Sheet has no control for it yet).
const captured = vi.hoisted(() => ({ draft: null as SaleDraftApi | null }))
vi.mock('../../sales/useSaleDraft', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../sales/useSaleDraft')>()
  return {
    ...original,
    useSaleDraft: (args: Parameters<typeof original.useSaleDraft>[0]) => {
      const draft = original.useSaleDraft(args)
      captured.draft = draft
      return draft
    },
  }
})
const currentDraft = (): SaleDraftApi => {
  if (captured.draft === null) throw new Error('the host is not mounted')
  return captured.draft
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Rosa (id 1) is not sold on OTHER_DAY; Árbol (id 2) is. */
const withoutRosaOnOtherDay = (date: string) => (date === OTHER_DAY ? PRODUCTS.filter((product) => product.id !== 1) : PRODUCTS)

const collectInBar = () => screen.queryByRole('button', { name: 'Collect' })
const GONE = 'This product is no longer available. Remove the line.'
const gone = () => screen.queryAllByText(GONE)
const dialog = () => screen.getByRole('dialog', { name: /^The sale/ })

async function addRosaAndArbol(h: Harness): Promise<void> {
  await h.user.click(await screen.findByRole('button', { name: 'Add Rosa' }))
  await h.user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
  expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
}

const setDate = (date: string) => act(() => currentDraft().setDate(date))

describe('a line whose Product is gone on the date', () => {
  test('shows no price in the bar, blocks Collect, and removing it through the line detail unblocks it', async () => {
    const h = mountHost({ productsOn: withoutRosaOnOtherDay })
    await addRosaAndArbol(h)

    await setDate(OTHER_DAY)
    await waitFor(() => expect(gone().length).toBeGreaterThan(0))
    expect(collectInBar()).toBeNull()

    await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'no longer available' })
    await h.user.click(within(detail).getByRole('button', { name: 'Remove line' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'no longer available' })).toBeNull())
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
    expect(currentDraft().state.lines.map((line) => line.productId)).toEqual([2])
  })

  test('refresh flip: held answer disables Collect, the release without the Product keeps it disabled, removing the line enables it', async () => {
    const h = mountHost({ productsOn: withoutRosaOnOtherDay })
    await addRosaAndArbol(h)

    h.hold(OTHER_DAY)
    await setDate(OTHER_DAY)
    await waitFor(() => expect(collectInBar()).toBeNull())
    // Held, not refused: nothing says the Product is gone yet.
    expect(gone()).toHaveLength(0)

    await act(async () => h.release(OTHER_DAY))
    await waitFor(() => expect(gone().length).toBeGreaterThan(0))
    expect(collectInBar()).toBeNull()

    await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'no longer available' })
    await h.user.click(within(detail).getByRole('button', { name: 'Remove line' }))
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
  })
})

describe('the Products read held', () => {
  test('lines are not refused and Collect is absent while it is held; the answer with the Product brings Collect back', async () => {
    const h = mountHost()
    await addRosaAndArbol(h)

    h.hold(OTHER_DAY)
    await setDate(OTHER_DAY)
    await waitFor(() => expect(collectInBar()).toBeNull())
    expect(gone()).toHaveLength(0)

    await act(async () => h.release(OTHER_DAY))
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
    expect(gone()).toHaveLength(0)
  })
})

describe('a date change on which the Product stays', () => {
  test('keeps the lines valid: Collect is there once the answer is in', async () => {
    const h = mountHost()
    await addRosaAndArbol(h)

    await setDate(OTHER_DAY)
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
    expect(gone()).toHaveLength(0)
    expect(currentDraft().state.lines).toHaveLength(2)
  })
})

describe('Collect open over a date change to a date without the Product', () => {
  const setDateInCollect = async (h: Harness, date: string) => {
    // The row toggles the fields: open it only when the Date field is not there yet.
    if (within(dialog()).queryByLabelText('Date') === null) {
      await h.user.click(within(dialog()).getByRole('button', { name: /^Date, shipping and note/ }))
    }
    fireEvent.change(within(dialog()).getByLabelText('Date'), { target: { value: date } })
  }

  test('shows the no-price warning for the gone Product, cannot send, and sends once the date is back', async () => {
    const h = mountHost({ productsOn: withoutRosaOnOtherDay })
    await h.user.click(await screen.findByRole('button', { name: 'Add Rosa' }))
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    await screen.findByRole('dialog', { name: /^The sale/ })

    await setDateInCollect(h, OTHER_DAY)
    expect(await within(dialog()).findByText(/^Rosa has no price on /)).toBeInTheDocument()
    await h.user.click(within(dialog()).getByRole('button', { name: 'Collect' }))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(h.saves).toHaveLength(0)
    expect(h.router.state.location.pathname).toBe(SALE_NEW)

    await setDateInCollect(h, TODAY)
    await waitFor(() => expect(within(dialog()).queryByText(/^Rosa has no price on /)).toBeNull())
    await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
    await h.user.click(await screen.findByRole('button', { name: 'Cash' }))
    await waitFor(() => expect(sheetDepth(h.router.state.location.state)).toBe(1))
    await h.user.click(within(dialog()).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(h.saves).toHaveLength(1))
  })
})
