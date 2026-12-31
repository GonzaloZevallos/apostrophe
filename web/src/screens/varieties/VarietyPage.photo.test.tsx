/**
 * The "Photo" section of a Product's page (varieties.md, "A Product's page"; product-photo.md):
 * when it is there, where, which address it asks for, what a slow or failed photo shows, and that
 * no state of one photo reaches another Product or version. Read through the real shell, with
 * `fetch` faked. jsdom loads no images, so `load` and `error` are fired by hand; geometry and
 * painting are `e2e/productPage.spec.ts`'s.
 */

import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import Icono from '../../components/Icono'
import { VARIETY, pathTo } from '../../routes'
import { api, jsonResponse, renderVarietiesInShell, VARIETY_ROW } from './renderVarieties'

const PAGE = pathTo(VARIETY, { id: 1 })
const VERSION = 'v7f3a'
const NAME = '24K Gold'

const STOCK_ROW = { product_id: 1, unit: 'gram', quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }
const STOCK = { total: 18, entries: [], products: [STOCK_ROW] }
const CATALOG_ROW = { product_id: 1, name: NAME, emoji: null, indica_share: null, aroma: null, shown: true, state: 'in' }
const CATALOG = { text: 'text', header: '', footer: '', products: [CATALOG_ROW] }

const KINDS = ['active', 'archived'] as const
type Kind = (typeof KINDS)[number]

/** The API's answers for Product 1 of `kind`, its `photo_version` as given. */
function answers(kind: Kind, photo: { photo_version?: string | null }) {
  const { photo_version: _none, ...row } = VARIETY_ROW
  const product = { ...row, ...photo, archived: kind === 'archived', removal: kind === 'archived' ? null : 'archive' }
  return {
    'GET /api/products/1': () => jsonResponse(200, product),
    'GET /stock': () => jsonResponse(200, STOCK),
    'GET /stock?archived=true': () => jsonResponse(200, STOCK),
    'GET /catalog': () => jsonResponse(200, CATALOG),
    'GET /catalog/archived': () => jsonResponse(200, [CATALOG_ROW]),
    'GET /stock/products/1/movements': () => jsonResponse(200, []),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/** The section labelled "Photo", once the page is drawn. */
function photoSection(): Promise<HTMLElement> {
  return screen.findByRole('region', { name: 'Photo' })
}

function headings(): (string | null)[] {
  return within(screen.getByRole('main'))
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent)
}

/** Prices and Stock are on the page, whatever the photo does. */
function expectPricesAndStock(product = NAME): void {
  const main = screen.getByRole('main')
  for (const name of ["Today's prices", 'Prices', 'Stock and entries']) {
    expect(within(main).getByRole('heading', { level: 2, name })).toBeVisible()
  }
  expect(within(within(main).getByRole('region', { name: "Today's prices" })).getByText('$ 11.000')).toBeVisible()
  expect(within(main).getByRole('list', { name: product })).toHaveTextContent('18')
}

/** The failed area: the Attention icon, decorative, beside the sentence, and no image at all. */
function expectFailed(section: HTMLElement): void {
  const sentence = within(section).getByText('The photo did not load.')
  expect(sentence).toBeVisible()
  const attention = render(<Icono nombre="atencion" />)
  expect(sentence.querySelector('svg')?.outerHTML).toBe(attention.container.innerHTML)
  expect(sentence.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  attention.unmount()
  expect(section.querySelector('img')).toBeNull()
}

describe('the Photo section of the Product page', () => {
  test.each(KINDS)('an %s Product with a photo shows it between the prices of today and Prices', async (kind) => {
    renderVarietiesInShell([PAGE], api(answers(kind, { photo_version: VERSION })))

    const section = await photoSection()

    expect(headings().slice(0, 3)).toEqual(["Today's prices", 'Photo', 'Prices'])
    const image = within(section).getByRole('img', { name: `Photo of ${NAME}` })
    expect(image).toHaveAttribute('src', `/api/products/1/photo/${VERSION}`)
  })

  test.each(KINDS)('an %s Product with no photo has no section', async (kind) => {
    renderVarietiesInShell([PAGE], api(answers(kind, { photo_version: null })))

    await screen.findByRole('heading', { level: 2, name: 'Prices' })

    expect(screen.queryByRole('heading', { name: 'Photo' })).toBeNull()
    expect(screen.queryByRole('img', { name: `Photo of ${NAME}` })).toBeNull()
    expectPricesAndStock()
  })

  test('an answer without the field has no section either', async () => {
    renderVarietiesInShell([PAGE], api(answers('active', {})))

    await screen.findByRole('heading', { level: 2, name: 'Prices' })

    expect(screen.queryByRole('heading', { name: 'Photo' })).toBeNull()
    expectPricesAndStock()
  })

  test.each(KINDS)('while the photo of an %s Product loads, its area has no text', async (kind) => {
    renderVarietiesInShell([PAGE], api(answers(kind, { photo_version: VERSION })))

    const section = await photoSection()

    expect(section).toHaveTextContent(/^Photo$/)
    expect(within(section).queryByRole('button')).toBeNull()
    expect(within(section).queryByRole('link')).toBeNull()
    expectPricesAndStock()
  })

  test.each(KINDS)('a photo of an %s Product that fails gives way to the icon and the sentence', async (kind) => {
    renderVarietiesInShell([PAGE], api(answers(kind, { photo_version: VERSION })))
    const section = await photoSection()

    fireEvent.error(within(section).getByRole('img'))

    expectFailed(section)
    expect(within(section).queryByRole('button')).toBeNull()
    expect(within(section).queryByRole('link')).toBeNull()
    expectPricesAndStock()
  })

  test.each(KINDS)('a photo of an %s Product that loads stays, with no other text', async (kind) => {
    renderVarietiesInShell([PAGE], api(answers(kind, { photo_version: VERSION })))
    const section = await photoSection()

    fireEvent.load(within(section).getByRole('img'))

    expect(within(section).getByRole('img', { name: `Photo of ${NAME}` })).toBeInTheDocument()
    expect(section).toHaveTextContent(/^Photo$/)
    expectPricesAndStock()
  })

  test('moving to another Product carries no photo failure over', async () => {
    // The same version for both on purpose: versions are random in production, so only the
    // Product tells the two photos apart here, and the page must not keep the first one's state.
    const second = { ...VARIETY_ROW, id: 2, name: 'Silver Haze', removal: 'archive', photo_version: VERSION }
    const { router } = renderVarietiesInShell(
      [PAGE],
      api({
        ...answers('active', { photo_version: VERSION }),
        'GET /api/products/2': () => jsonResponse(200, second),
        'GET /api/products/2/prices': () => jsonResponse(200, []),
        'GET /stock': () => jsonResponse(200, { ...STOCK, products: [STOCK_ROW, { ...STOCK_ROW, product_id: 2 }] }),
        'GET /catalog': () => jsonResponse(200, { ...CATALOG, products: [CATALOG_ROW, { ...CATALOG_ROW, product_id: 2, name: second.name }] }),
        'GET /stock/products/2/movements': () => jsonResponse(200, []),
      }),
    )
    // Both pages are read once first: a page still loading would remount whatever the keys.
    await photoSection()
    await act(() => router.navigate(pathTo(VARIETY, { id: 2 })))
    await screen.findByRole('img', { name: `Photo of ${second.name}` })
    await act(() => router.navigate(PAGE))
    fireEvent.error(screen.getByRole('img', { name: `Photo of ${NAME}` }))
    expectFailed(await photoSection())

    await act(() => router.navigate(pathTo(VARIETY, { id: 2 })))

    expect(screen.getByRole('heading', { level: 1, name: second.name })).toBeVisible()
    const section = await photoSection()
    expect(within(section).getByRole('img', { name: `Photo of ${second.name}` })).toHaveAttribute('src', `/api/products/2/photo/${VERSION}`)
    expect(screen.queryByText('The photo did not load.')).toBeNull()
    expectPricesAndStock(second.name)
  })

  test('after a failure, a new version of the photo is asked for and shows no failure', async () => {
    let version = VERSION
    const base = answers('active', { photo_version: VERSION })
    const { queryClient } = renderVarietiesInShell(
      [PAGE],
      api({ ...base, 'GET /api/products/1': () => jsonResponse(200, { ...VARIETY_ROW, removal: 'archive', photo_version: version }) }),
    )
    const section = await photoSection()
    fireEvent.error(within(section).getByRole('img'))
    expectFailed(section)

    version = 'b91c4'
    await act(() => queryClient.invalidateQueries({ queryKey: keys.variety('1') }))

    expect(await within(section).findByRole('img')).toHaveAttribute('src', '/api/products/1/photo/b91c4')
    expect(screen.queryByText('The photo did not load.')).toBeNull()
    expectPricesAndStock()
  })
})
