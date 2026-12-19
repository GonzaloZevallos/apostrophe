/**
 * Shipping charged through `NewSaleSheetHost` at its screen seam (`mountHost`, `fetch` faked): what the
 * seller typed in the layout's own Date, shipping and note row, or left as the draft opened it, is what
 * `POST /sales` carries. Over the phone (the row inside Collect) and the register (the row in the panel).
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderWithViewport } from '../../test-viewport'
import type { Viewport } from '../../routes'
import { addLine, type Harness, mountHost } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const ROW = /^Date, shipping and note/

/** Opens the sale's Collect and picks Cash, so the next tap on its Collect button saves. */
async function pickCash(h: Harness): Promise<void> {
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  await screen.findByRole('dialog', { name: /^The sale/ })
  await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
  await h.user.click(screen.queryByRole('option', { name: 'Cash' }) ?? (await screen.findByRole('button', { name: 'Cash' })))
}

const collectDialog = () => within(screen.getByRole('dialog', { name: /^The sale/ }))
const collectButton = () => collectDialog().getByRole('button', { name: /^Collect/ })

/** The layout's own row: inside Collect on the phone, in the Sale in progress panel on the register. */
const LAYOUTS: ReadonlyArray<{
  viewport: Viewport
  /** Types `text` into the shipping field over a cleared one, then leaves Collect ready to save. */
  typeShipping: (h: Harness, text: string) => Promise<void>
}> = [
  {
    viewport: 'phone',
    typeShipping: async (h, text) => {
      await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
      await screen.findByRole('dialog', { name: /^The sale/ })
      await h.user.click(collectDialog().getByRole('button', { name: ROW }))
      const field = collectDialog().getByLabelText('Shipping charged')
      await h.user.clear(field)
      await h.user.type(field, text)
      await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
      await h.user.click(await screen.findByRole('button', { name: 'Cash' }))
    },
  },
  {
    viewport: 'computer',
    typeShipping: async (h, text) => {
      const panel = within(screen.getByRole('region', { name: 'Sale in progress' }))
      await h.user.click(panel.getByRole('button', { name: ROW }))
      const field = panel.getByLabelText('Shipping charged')
      await h.user.clear(field)
      await h.user.type(field, text)
      await pickCash(h)
    },
  },
]

describe.each(LAYOUTS)('Shipping charged on the $viewport', ({ viewport, typeShipping }) => {
  test('the sale sent carries the shipping typed over the cleared field', async () => {
    const h = renderWithViewport(viewport, () => mountHost())
    await addLine(h)
    await typeShipping(h, '1500')
    await h.user.click(collectButton())
    await waitFor(() => expect(h.saves).toHaveLength(1))
    expect(h.saves[0]).toMatchObject({ shipping_charged: 1500 })
  })

  test('a field left untouched sends shipping 0', async () => {
    const h = renderWithViewport(viewport, () => mountHost())
    await addLine(h)
    await pickCash(h)
    await h.user.click(collectButton())
    await waitFor(() => expect(h.saves).toHaveLength(1))
    expect(h.saves[0]).toMatchObject({ shipping_charged: 0 })
  })
})
