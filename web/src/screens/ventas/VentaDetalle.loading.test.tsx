/**
 * `VentaDetalle`'s loading state at the screen seam: Testing Library, `fetch` faked, the detail
 * request held. While the sale loads the content area is named "Loading sale" and busy (through
 * `LoadingWhile`), draws no figure, no heading and no Copy, and its title-row Share is the disabled
 * one only where the device can share.
 */

import { SALE as SALE_ROUTE, SALES, pathTo } from '../../routes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SALE from '../../api/fixtures/sale-detail.json'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import VentaDetalle from './VentaDetalle'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Answers the detail with `answer` once released; until then the request is held. */
function holdDetail() {
  let release: (response: Response) => void = () => undefined
  vi.mocked(fetch).mockReturnValue(
    new Promise<Response>((resolve) => {
      release = resolve
    }),
  )
  return (response: Response) => release(response)
}

function renderDetalle() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: SALES, element: <span>lista de ventas</span> },
      { path: SALE_ROUTE, element: <VentaDetalle /> },
    ],
    { initialEntries: [pathTo(SALE_ROUTE, { id: 10 })] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
})

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(navigator, 'share')
  vi.unstubAllGlobals()
})

test('on a device that can share, the loading screen is busy, named, figure-free, with a disabled Share', () => {
  Object.defineProperty(navigator, 'share', { value: vi.fn(() => Promise.resolve()), configurable: true })
  holdDetail()
  renderDetalle()

  const area = screen.getByRole('main', { name: 'Loading sale' })
  expect(area).toHaveAttribute('aria-busy', 'true')
  expect(area.textContent).not.toMatch(/\d/)
  expect(area.textContent).not.toContain('$')
  expect(area.textContent).not.toMatch(/Loading|Copy/)
  expect(within(area).getByRole('button', { name: 'Share' })).toBeDisabled()
  expect(within(area).queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  expect(screen.queryAllByRole('group')).toHaveLength(0)
})

test('on a device that cannot share, the loading screen has no Share', () => {
  holdDetail()
  renderDetalle()

  const area = screen.getByRole('main', { name: 'Loading sale' })
  expect(area).toHaveAttribute('aria-busy', 'true')
  expect(within(area).queryByRole('button')).not.toBeInTheDocument()
})

test('the loaded sale replaces the loading screen whole', async () => {
  const answer = holdDetail()
  renderDetalle()
  expect(screen.getByRole('main', { name: 'Loading sale' })).toBeInTheDocument()

  answer(jsonResponse(200, SALE))

  expect(await screen.findByRole('heading', { level: 1, name: 'Sale #2' })).toBeInTheDocument()
  expect(screen.queryByRole('main', { name: 'Loading sale' })).not.toBeInTheDocument()
  expect(screen.getByRole('main')).not.toHaveAttribute('aria-busy', 'true')
})

test('a gone answer shows the gone screen and no loading screen remains', async () => {
  const answer = holdDetail()
  renderDetalle()

  answer(jsonResponse(404, { code: 'sale.not_found' }))

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(screen.queryByRole('main', { name: 'Loading sale' })).not.toBeInTheDocument()
})
