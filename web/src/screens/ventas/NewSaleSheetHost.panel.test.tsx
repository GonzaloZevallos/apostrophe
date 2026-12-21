/**
 * `NewSaleSheetHost` (unrouted) and Home's Panel, at the plan's seam: after a recorded Collect save the
 * `keys.panel()` query is gone from the cache (so Home's next mount reads it fresh), and a save that fails
 * leaves it in place. Testing Library over `test/newSaleHost.tsx`, read through its `QueryClient`.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { SALES } from '../../routes'
import { addLine, type Harness, mountHost } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PANEL = { today: 1 }

/** A line, Collect and Cash, then the save tapped. */
async function saveWithCash(h: Harness): Promise<void> {
  await addLine(h)
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
  await h.user.click(await within(dialog).findByRole('button', { name: /^How they pay/ }))
  await h.user.click(await screen.findByRole('button', { name: 'Cash' }))
  await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
}

describe('the Panel query after Collect saves', () => {
  test('a recorded save drops it from the cache', async () => {
    const h = mountHost({ seed: (client) => client.setQueryData(keys.panel(), PANEL) })
    expect(h.client.getQueryState(keys.panel())?.data).toEqual(PANEL)

    await saveWithCash(h)
    await waitFor(() => expect(h.router.state.location.pathname).toBe(SALES))

    expect(h.saves).toHaveLength(1)
    expect(h.client.getQueryState(keys.panel())).toBeUndefined()
  })

  test('a save that fails leaves it in place', async () => {
    const h = mountHost({ save: 'network', seed: (client) => client.setQueryData(keys.panel(), PANEL) })

    await saveWithCash(h)
    await screen.findByText("You're offline")

    expect(h.saves).toHaveLength(1)
    expect(h.client.getQueryData(keys.panel())).toEqual(PANEL)
  })
})
