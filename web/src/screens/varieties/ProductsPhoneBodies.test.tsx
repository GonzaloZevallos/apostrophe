/**
 * The phone Products leaves, rendered from a `ProductsView`: what each segment's body draws and
 * never draws, the held data (no empty wording, no digit), a failure shown once, and the
 * Publish catalog button drawn at once.
 */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, test, vi } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { EMPTY_TITLE, VARIETIES_TEXT } from '../../copy/varieties'
import { aProduct } from '../../test/products'
import type { ProductsView } from './ProductsBody'
import { CatalogBody, ProductsNotices, StockBody } from './ProductsPhoneBodies'
import { publishGated, showsData } from './showsData'
import { withProductsSearch } from './renderVarieties'

const ROW = {
  variety: aProduct({ id: 1, name: '24K Gold', archived: false, current_price: null }),
  row: { status: 'ok' as const, sold_out_since: null, threshold: null, days_left: 30, quantity: 135, unit: 'gram' as const },
}

function viewOf(overrides: Partial<ProductsView> = {}): ProductsView {
  return {
    rows: [ROW],
    hidden: new Set<number>(),
    summary: '1 product in stock',
    failure: null,
    ready: true,
    publish: { pending: false, line: null, onTap: () => undefined, settled: true },
    archivedCount: 3,
    feedback: null,
    goneExited: false,
    today: '2026-10-02',
    computer: false,
    ...overrides,
  }
}

/** `ui` as a data router's one route, under the Products search store (which reads the matches). */
function inRouter(ui: React.ReactNode) {
  const router = createMemoryRouter([
    {
      path: '*',
      element: withProductsSearch(<MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>{ui}</MoneyFormatProvider>),
    },
  ])
  return <RouterProvider router={router} />
}

function renderLeaf(ui: React.ReactNode) {
  return render(inRouter(ui))
}

const HELD: Partial<ProductsView> = { ready: false, rows: [], summary: null }
/** The reserved summary line: a paragraph holding only a non-breaking space. */
const isBlankLine = (_: string, element: Element | null) => element?.tagName === 'P' && element.textContent === '\u00a0'
const publishCatalog = () => screen.queryByRole('button', { name: 'Publish catalog' })
const stockEntry = () => screen.queryByRole('link', { name: VARIETIES_TEXT.entradaDeStock })

describe('publishGated', () => {
  const settled = (value: boolean) => ({ pending: false, line: null, onTap: () => undefined, settled: value })

  test('holds a ready view until the publish readiness has settled', () => {
    const held = publishGated(viewOf({ ready: true, publish: settled(false) }))
    expect(held.ready).toBe(false)
    expect(showsData(held)).toBe(false)
  })

  test('keeps a ready, settled view ready and a view not yet ready not ready', () => {
    expect(publishGated(viewOf({ ready: true, publish: settled(true) })).ready).toBe(true)
    expect(publishGated(viewOf({ ready: false, publish: settled(true) })).ready).toBe(false)
  })

  test('changes nothing but ready, and never changes its input', () => {
    const view = viewOf({ publish: settled(false) })
    const gated = publishGated(view)
    expect(gated).toEqual({ ...view, ready: false })
    expect(view.ready).toBe(true)
  })
})

describe('showsData', () => {
  test('is true only when the data is in and nothing failed', () => {
    expect(showsData(viewOf())).toBe(true)
    expect(showsData(viewOf({ ready: false }))).toBe(false)
    expect(showsData(viewOf({ failure: 'other' }))).toBe(false)
  })
})

describe('CatalogBody', () => {
  test('draws Publish catalog and the rows, and never a stock block', () => {
    renderLeaf(<CatalogBody view={viewOf()} />)
    expect(publishCatalog()).toBeTruthy()
    expect(screen.getByText('24K Gold')).toBeTruthy()
    expect(screen.queryByText('1 product in stock')).toBeNull()
    expect(stockEntry()).toBeNull()
    expect(screen.queryByRole('link', { name: /take from stock/i })).toBeNull()
    expect(screen.queryByText(/all entries/i)).toBeNull()
    expect(screen.queryByText(/^Archived \(/)).toBeNull()
  })

  test('with no rows it draws the empty state, once ready', () => {
    renderLeaf(<CatalogBody view={viewOf({ rows: [] })} />)
    expect(screen.getByText(EMPTY_TITLE)).toBeTruthy()
  })

  test('Publish catalog is never disabled, and a tap calls onTap', async () => {
    const onTap = vi.fn()
    renderLeaf(<CatalogBody view={viewOf({ publish: { pending: false, line: null, onTap, settled: true } })} />)
    const button = screen.getByRole('button', { name: 'Publish catalog' })
    expect(button.hasAttribute('disabled')).toBe(false)
    await userEvent.click(button)
    expect(onTap).toHaveBeenCalledTimes(1)
  })

  test('a pending tap reads Publishing… and stays enabled and aria-busy', () => {
    renderLeaf(<CatalogBody view={viewOf({ publish: { pending: true, line: null, onTap: () => undefined, settled: true } })} />)
    const button = screen.getByRole('button', { name: 'Publishing…' })
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.getAttribute('aria-busy')).toBe('true')
  })

  test('its one line sits under the button', () => {
    renderLeaf(
      <CatalogBody view={viewOf({ publish: { pending: false, line: { kind: 'nothingToOffer' }, onTap: () => undefined, settled: true } })} />,
    )
    expect(screen.getByText('Add a product with a price and its stock')).toBeTruthy()
  })

  test('held data draws no empty wording and no digit', () => {
    const { container } = renderLeaf(<CatalogBody view={viewOf(HELD)} />)
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull()
    expect(container.textContent).not.toMatch(/\d/)
    expect(screen.queryByText('24K Gold')).toBeNull()
  })

  test('the button is drawn while the data is held, with no busy placeholder in its place', () => {
    const { container } = renderLeaf(<CatalogBody view={viewOf(HELD)} />)
    const button = screen.getByRole('button', { name: 'Publish catalog' })
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })
})

describe('StockBody', () => {
  test('draws the summary, both actions, the rows, All entries and Archived (N), and never Publish catalog', () => {
    renderLeaf(<StockBody view={viewOf()} />)
    expect(screen.getByText('1 product in stock')).toBeTruthy()
    expect(stockEntry()).toBeTruthy()
    expect(screen.getByRole('link', { name: /take from stock/i })).toBeTruthy()
    expect(screen.getByText('24K Gold')).toBeTruthy()
    expect(screen.getByText(/all entries/i)).toBeTruthy()
    expect(screen.getByText('Archived (3)')).toBeTruthy()
    expect(publishCatalog()).toBeNull()
  })

  test('held data keeps the actions, a blank reserved line, and no empty wording or digit', () => {
    const { container } = renderLeaf(<StockBody view={viewOf({ ...HELD, archivedCount: 3 })} />)
    expect(stockEntry()).toBeTruthy()
    expect(screen.getByText(isBlankLine)).toBeTruthy()
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull()
    expect(container.textContent).not.toMatch(/\d/)
  })

  test('with no rows it draws the empty state beside the actions', () => {
    renderLeaf(<StockBody view={viewOf({ rows: [], summary: null })} />)
    expect(screen.getByText(EMPTY_TITLE)).toBeTruthy()
    expect(stockEntry()).toBeTruthy()
  })

  test('a failure draws no summary line, no rows and no empty state, and keeps the actions', () => {
    renderLeaf(<StockBody view={viewOf({ failure: 'other', ready: false, rows: [] })} />)
    expect(screen.queryByText(isBlankLine)).toBeNull()
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull()
    expect(stockEntry()).toBeTruthy()
  })
})

describe('ProductsNotices', () => {
  test('a failure shows once, with no Loading', () => {
    renderLeaf(<ProductsNotices view={viewOf({ failure: 'other', ready: false, rows: [] })} />)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  test('Loading shows once while the data is held', () => {
    renderLeaf(<ProductsNotices view={viewOf(HELD)} />)
    expect(screen.getAllByRole('progressbar')).toHaveLength(1)
  })

  test('the notice shows instead of the gone notice, once', () => {
    renderLeaf(
      <ProductsNotices view={viewOf({ feedback: { kind: 'toast', message: 'common:entrySaved' }, goneExited: true })} />,
    )
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  test('a ready view with nothing to say draws nothing', () => {
    const { container } = renderLeaf(<ProductsNotices view={viewOf()} />)
    expect(container.textContent).toBe('')
  })
})
