/**
 * `RenameForm` at the component seam: the "Edit product" form, which changes a Product's name
 * and the Unit it is sold by (`PATCH /api/products/{id}`). Its host owns the exits, so a tiny
 * host stands in for the Product's page, which opens the form through history state. A refusal
 * shows under its field and keeps what was typed and picked.
 */

import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { catalogQueryOptions } from '../../api/catalog'
import { keys } from '../../api/keys'
import { jsonResponse, writes, type FetchImpl } from './renderVarieties'
import RenameForm from './RenameForm'

afterEach(() => {
  vi.unstubAllGlobals()
})

type Edited = ComponentProps<typeof RenameForm>['variety']

const GOLD: Edited = { id: 1, name: '24K Gold', unit: 'gram', unit_locked: false }

interface HostProps {
  variety?: Edited
  hasPrices?: boolean
}

function Host({ variety = GOLD, hasPrices = false }: HostProps) {
  const [state, setState] = useState<string>('open')
  const [dirty, setDirty] = useState(false)
  return (
    <div>
      <span>{`state: ${state}; dirty: ${String(dirty)}`}</span>
      {state === 'open' && (
        <RenameForm
          variety={variety}
          hasPrices={hasPrices}
          onDone={(saved) => setState(`saved ${saved}`)}
          onCancel={() => setState('closed')}
          onDirtyChange={setDirty}
          onGone={() => setState('gone')}
        />
      )}
    </div>
  )
}

function renderHost(fetchImpl: FetchImpl, props: HostProps = {}) {
  const fetchMock = vi.fn(fetchImpl)
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const tree = (hostProps: HostProps) => (
    <QueryClientProvider client={queryClient}>
      <Host {...hostProps} />
    </QueryClientProvider>
  )
  const { rerender } = render(tree(props))
  return { fetchMock, queryClient, rerender: (next: HostProps) => rerender(tree(next)) }
}

test('starts on the saved name; a save patches the new name and hands "Product saved" to its host', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(200, { id: 1, name: 'Gold 24K' }))

  const input = screen.getByLabelText('Name')
  expect(input).toHaveValue('24K Gold')
  await user.clear(input)
  await user.type(input, 'Gold 24K')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(/state: saved Product saved/)).toBeInTheDocument()
  expect(writes(fetchMock)).toEqual([{ call: 'PATCH /api/products/1', body: { name: 'Gold 24K' } }])
})

test('a save marks the catalog stale', async () => {
  const user = userEvent.setup()
  const { queryClient } = renderHost(async () => jsonResponse(200, { id: 1, name: 'Gold' }))
  queryClient.setQueryData(catalogQueryOptions().queryKey, { text: null, header: '', footer: '', catalog_language: 'english', products: [] })

  await user.type(screen.getByLabelText('Name'), 'x')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(queryClient.getQueryState(catalogQueryOptions().queryKey)?.isInvalidated).toBe(true)
})

test('it tells its host when something was typed', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(200, {}))

  expect(screen.getByText(/dirty: false/)).toBeInTheDocument()
  await user.type(screen.getByLabelText('Name'), 'x')
  expect(screen.getByText(/dirty: true/)).toBeInTheDocument()
})

test('a taken name is refused under the name and keeps what was typed', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(409, { code: 'variety.name_taken' }))

  await user.type(screen.getByLabelText('Name'), ' 2')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  const alert = await screen.findByRole('alert')
  expect(alert.closest('label')).toHaveTextContent('Name')
  expect(alert).toHaveTextContent('A product with that name already exists')
  expect(screen.getByLabelText(/^Name/)).toHaveValue('24K Gold 2')
  expect(screen.getByText(/state: open/)).toBeInTheDocument()
})

test('a name held by an archived variety is refused under the name with its own text', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(409, { code: 'variety.name_archived' }))

  await user.type(screen.getByLabelText('Name'), ' 2')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  const alert = await screen.findByRole('alert')
  expect(alert.closest('label')).toHaveTextContent('Name')
  expect(alert).toHaveTextContent('That name belongs to an archived product. Look for it in Archived.')
  expect(screen.getByLabelText(/^Name/)).toHaveValue('24K Gold 2')
})

test('an invalid name is refused under the name', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(422, { code: 'variety.name_invalid' }))

  await user.type(screen.getByLabelText('Name'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.getByText(/state: open/)).toBeInTheDocument()
})

test('a variety that is gone is handed to the host', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(404, { code: 'variety.not_found' }))

  await user.type(screen.getByLabelText('Name'), 'x')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(/state: gone/)).toBeInTheDocument()
})

test('"Close" hands the exit to the host', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(200, {}))

  await user.click(screen.getByRole('button', { name: 'Close' }))

  expect(screen.getByText(/state: closed/)).toBeInTheDocument()
})

/** The options of "Sold by", as they read on screen. */
function soldBy() {
  return within(screen.getByRole('radiogroup', { name: 'Sold by' }))
}

test('it is titled "Edit product" and offers the seven Units under "Sold by", the current one checked', () => {
  renderHost(async () => jsonResponse(200, {}), { variety: { ...GOLD, unit: 'liter' } })

  expect(screen.getByText('Edit product')).toBeInTheDocument()
  expect(soldBy().getAllByRole('radio').map((option) => option.textContent)).toEqual([
    'Unit',
    'Gram',
    'Kilogram',
    'Liter',
    'Milliliter',
    'Meter',
    'Centimeter',
  ])
  expect(soldBy().getByRole('radio', { checked: true })).toHaveTextContent('Liter')
})

test('a changed Unit is sent with the name', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(200, {}))

  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(writes(fetchMock)).toEqual([{ call: 'PATCH /api/products/1', body: { name: '24K Gold', unit: 'unit' } }])
})

test('a Unit picked and then picked back is not sent', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(200, {}))

  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))
  await user.click(soldBy().getByRole('radio', { name: 'Gram' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(writes(fetchMock)).toEqual([{ call: 'PATCH /api/products/1', body: { name: '24K Gold' } }])
})

test('a picked Unit tells the host something changed, and picking the saved one back clears it', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(200, {}))

  await user.click(soldBy().getByRole('radio', { name: 'Meter' }))
  expect(screen.getByText(/dirty: true/)).toBeInTheDocument()
  await user.click(soldBy().getByRole('radio', { name: 'Gram' }))
  expect(screen.getByText(/dirty: false/)).toBeInTheDocument()
})

test('a save that changed the Unit marks the products and the stock reads stale', async () => {
  const user = userEvent.setup()
  const { queryClient } = renderHost(async () => jsonResponse(200, {}))
  queryClient.setQueryData(keys.varieties(), [])
  queryClient.setQueryData(keys.stock(), {})

  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(queryClient.getQueryState(keys.varieties())?.isInvalidated).toBe(true)
  expect(queryClient.getQueryState(keys.stock())?.isInvalidated).toBe(true)
})

test('a save of the name alone leaves the stock read alone', async () => {
  const user = userEvent.setup()
  const { queryClient } = renderHost(async () => jsonResponse(200, {}))
  queryClient.setQueryData(keys.stock(), {})

  await user.type(screen.getByLabelText('Name'), 'x')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(queryClient.getQueryState(keys.stock())?.isInvalidated).toBe(false)
})

const LOCKED_LINE = "Can't change: this Product already has sales, stock or withdrawals."

test('a locked Unit offers no options, reads its name and why, and the name can still be saved', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(200, {}), { variety: { ...GOLD, unit_locked: true } })

  expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  expect(screen.getByText('Sold by')).toBeInTheDocument()
  expect(screen.getByText('Gram')).toBeInTheDocument()
  expect(screen.getByText(LOCKED_LINE)).toBeInTheDocument()

  await user.type(screen.getByLabelText('Name'), 'x')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(writes(fetchMock)).toEqual([{ call: 'PATCH /api/products/1', body: { name: '24K Goldx' } }])
})

test('a locked Product of an unknown Unit reads no Unit name, only why it cannot change', () => {
  renderHost(async () => jsonResponse(200, {}), {
    variety: { ...GOLD, unit: 'stone' as Edited['unit'], unit_locked: true },
  })

  expect(screen.getByText(LOCKED_LINE)).toBeInTheDocument()
  expect(screen.queryByText('Gram')).not.toBeInTheDocument()
})

test('an unknown Unit checks no option, is not sent, and the name can still be saved', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(200, {}), {
    variety: { ...GOLD, unit: 'stone' as Edited['unit'] },
  })

  expect(soldBy().queryByRole('radio', { checked: true })).not.toBeInTheDocument()
  expect(screen.getByText(/dirty: false/)).toBeInTheDocument()
  await user.type(screen.getByLabelText('Name'), 'x')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByText(/state: saved/)

  expect(writes(fetchMock)).toEqual([{ call: 'PATCH /api/products/1', body: { name: '24K Goldx' } }])
})

test('with Price entries, a picked Unit says the saved prices keep their amounts, until the saved one is picked back', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(200, {}), { hasPrices: true })

  expect(screen.queryByText(/Saved prices keep their amounts/)).not.toBeInTheDocument()
  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))
  expect(screen.getByText('Saved prices keep their amounts, now per u.')).toBeInTheDocument()
  await user.click(soldBy().getByRole('radio', { name: 'Kilogram' }))
  expect(screen.getByText('Saved prices keep their amounts, now per kg.')).toBeInTheDocument()
  await user.click(soldBy().getByRole('radio', { name: 'Gram' }))
  expect(screen.queryByText(/Saved prices keep their amounts/)).not.toBeInTheDocument()
})

test('with no Price entry, a picked Unit says nothing about saved prices', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(200, {}))

  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))

  expect(screen.queryByText(/Saved prices keep their amounts/)).not.toBeInTheDocument()
})

test.each([
  [
    'a locked Unit',
    { code: 'product.unit_locked' },
    'Cannot change: this product already has sales, stock or withdrawals.',
  ],
  [
    'a bulk minimum that does not fit',
    { code: 'quantity.too_many_decimals', field: 'bulk_minimum' },
    'A saved bulk minimum has too many decimals for this unit. Pick another unit.',
  ],
  [
    'a low stock warning that does not fit',
    { code: 'quantity.too_many_decimals', field: 'low_stock_threshold' },
    'Warn when below has too many decimals for this unit. Pick another unit.',
  ],
  ['a quantity refusal of an unknown field', { code: 'quantity.too_many_decimals' }, 'Check the details and try again.'],
])('%s is refused under "Sold by" and keeps the typed name and the picked Unit', async (_case, body, text) => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(409, body))

  await user.type(screen.getByLabelText('Name'), ' 2')
  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(text)
  expect(alert.closest('label')).toBeNull()
  // Right after the options of "Sold by", not under Name.
  expect(screen.getByRole('radiogroup', { name: 'Sold by' }).compareDocumentPosition(alert)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  expect(screen.getByLabelText('Name')).toHaveValue('24K Gold 2')
  expect(soldBy().getByRole('radio', { checked: true })).toHaveTextContent('Unit')
  expect(screen.getByText(/state: open/)).toBeInTheDocument()
})

test('a locked Unit refusal marks the products read stale without reading it again under the form', async () => {
  const user = userEvent.setup()
  const { fetchMock, queryClient } = renderHost(async () => jsonResponse(409, { code: 'product.unit_locked' }))
  queryClient.setQueryData(keys.variety('1'), GOLD)
  // The page under the sheet observes this key, and only an observed query is read again.
  const read = vi.fn(async () => GOLD)
  const observer = new QueryObserver(queryClient, { queryKey: keys.variety('1'), queryFn: read, staleTime: Infinity })
  const unsubscribe = observer.subscribe(() => {})

  await user.click(soldBy().getByRole('radio', { name: 'Unit' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await screen.findByRole('alert')

  expect(read).not.toHaveBeenCalled()
  expect(queryClient.getQueryState(keys.variety('1'))?.isInvalidated).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  unsubscribe()
})

test('the Unit and its lock are read when the form opens: a later change of the Product does not swap them', async () => {
  const user = userEvent.setup()
  const { fetchMock, rerender } = renderHost(async () => jsonResponse(200, { id: 1, name: '24K Gold' }))

  rerender({ variety: { ...GOLD, unit: 'meter', unit_locked: true } })

  expect(soldBy().getByRole('radio', { name: 'Gram' })).toBeChecked()
  expect(screen.queryByText(LOCKED_LINE)).not.toBeInTheDocument()
  expect(screen.getByText('state: open; dirty: false')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Save' }))

  await screen.findByText(/state: saved/)
  expect(writes(fetchMock)).toEqual([{ call: 'PATCH /api/products/1', body: { name: '24K Gold' } }])
})
