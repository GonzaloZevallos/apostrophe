/**
 * The Stock entry form harness at its own seam, `renderStockForm`: one smoke test per host (today's form
 * mounts, inside the content area the host owns, and nothing is written while the reads are held or after
 * they are released), the reads are independent and a held read answers the next one differently, and a
 * request no route matches fails the test.
 */

import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { CONTENT_AREA } from '../mobile-standard/contentArea'
import { aProduct } from './products'
import { type Host, renderStockForm } from './stockEntryFormHarness'

const PRODUCTS = [aProduct({ id: 3, name: 'Sir Jack' }), aProduct({ id: 4, name: 'Gelato' })]
const SECOND_LIST = [aProduct({ id: 5, name: 'Moon' })]
const STOCK = { total: 0, products: [], entries: [] }

/** How many elements each host makes the loading owner: the Sheet's and the step's, and none on `open`. */
const OWNERS: Record<Host, number> = { open: 0, sheet: 1, step: 1 }

test.each<Host>(['open', 'sheet', 'step'])('the %s host mounts today\'s form and sends nothing', async (host) => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: STOCK,
    host,
    held: ['products', 'stock', 'progress'],
  })
  // Held, nothing has answered and nothing is written.
  harness.expectNothingSent()
  expect(harness.requests.every(({ method }) => method === 'GET')).toBe(true)

  harness.release('progress')
  harness.release('products')
  harness.release('stock')

  // `open` and `sheet` offer the Product to choose; the locked step names the Product it is for.
  const shown = host === 'step' ? await screen.findByText('Sir Jack') : await screen.findByRole('button', { name: /^Product/ })
  expect(document.body.querySelectorAll(CONTENT_AREA.any)).toHaveLength(OWNERS[host])
  if (host !== 'open') {
    expect(shown.closest(CONTENT_AREA.any)).not.toBeNull()
    expect(document.body.querySelectorAll('main, [role="dialog"]').length).toBeGreaterThan(0)
  }
  await waitFor(() => expect(harness.busyOwner()).toBeNull())
  harness.expectNothingSent()
  expect(harness.takeUnmatched()).toEqual([])
})

test('the reads are independent, and a released read answers its next request with the second list', async () => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [aProduct({ id: 9, name: 'Old', archived: true })],
    stock: STOCK,
    host: 'open',
    held: ['products', 'archived'],
  })
  let listedSettled = false
  const listed = fetch('/api/products').then((response) => {
    listedSettled = true
    return response.json() as Promise<unknown>
  })
  const asked = fetch('/api/products?archived=true')
  harness.release('archived')
  const archived = await asked
  expect(await archived.json()).toEqual([expect.objectContaining({ id: 9 })])
  // The archived read is out; the listed one is still waiting.
  expect(listedSettled).toBe(false)

  harness.release('products', SECOND_LIST)
  expect(await listed).toEqual(PRODUCTS)
  // The form on screen took the same release: it shows its list before the test goes on.
  await screen.findByRole('button', { name: /^Product/ })
  const again = await fetch('/api/products')
  expect(await again.json()).toEqual(SECOND_LIST)
})

test('a request no route matches rejects, is recorded and is told to the test', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })

  await expect(fetch('/api/products?archived=false')).rejects.toThrow('unexpected request: GET /api/products?archived=false')
  await expect(fetch('/stock', { method: 'PUT', body: '{}' })).rejects.toThrow('unexpected request: PUT /stock')
  expect(harness.takeUnmatched()).toEqual(['GET /api/products?archived=false', 'PUT /stock'])
  // The harness recorded them as it records everything, and the PUT is a write that went out.
  expect(harness.requests.map(({ method, path }) => `${method} ${path}`)).toContain('PUT /stock')
  expect(() => harness.expectNothingSent()).toThrow()
})
