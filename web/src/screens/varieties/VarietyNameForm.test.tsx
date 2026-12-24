/**
 * `VarietyNameForm` at the component seam: adds a variety (`POST /api/products`). Its host owns
 * the exits, so a tiny host stands in for `VarietyNew`. A refusal shows under the name and keeps
 * what was typed and picked.
 */

import { VARIETY_NAME_HELP } from '../../copy/varieties'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { jsonResponse, writes, type FetchImpl } from './renderVarieties'
import VarietyNameForm from './VarietyNameForm'
import type { Variety } from '../Variedades'

afterEach(() => {
  vi.unstubAllGlobals()
})

function Host() {
  const [state, setState] = useState<string>('open')
  const [dirty, setDirty] = useState(false)
  return (
    <div>
      <span>{`state: ${state}; dirty: ${String(dirty)}`}</span>
      <VarietyNameForm
        onSaved={(saved) => setState(`saved ${String(saved.id)} ${saved.name}`)}
        onDirtyChange={setDirty}
      />
    </div>
  )
}

function renderHost(fetchImpl: FetchImpl) {
  const fetchMock = vi.fn(fetchImpl)
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <Host />
    </QueryClientProvider>,
  )
  return { fetchMock, queryClient }
}

const soldBy = () => screen.getByRole('radiogroup', { name: 'Sold by' })
const option = (name: string) => within(soldBy()).getByRole('radio', { name })

test('"Sold by" offers the seven Units with "Unit" picked', () => {
  renderHost(async () => jsonResponse(201, {}))

  const options = within(soldBy()).getAllByRole('radio')
  expect(options.map((radio) => radio.textContent)).toEqual([
    'Unit',
    'Gram',
    'Kilogram',
    'Liter',
    'Milliliter',
    'Meter',
    'Centimeter',
  ])
  expect(option('Unit')).toBeChecked()
})

test('a save sends the picked Unit', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(201, { id: 7, name: 'Oil' }))

  await user.type(screen.getByLabelText(/^Name/), 'Oil')
  await user.click(option('Liter'))
  await user.click(screen.getByRole('button', { name: 'Add the product' }))

  await screen.findByText(/state: saved/)
  expect(writes(fetchMock)).toEqual([{ call: 'POST /api/products', body: { name: 'Oil', unit: 'liter' } }])
})

test('a Unit other than "Unit" is an unsaved change with no name, and going back to "Unit" is not', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(201, {}))

  await user.click(option('Gram'))
  expect(screen.getByText(/dirty: true/)).toBeInTheDocument()
  await user.click(option('Unit'))
  expect(screen.getByText(/dirty: false/)).toBeInTheDocument()
})

test.each([
  ['refused', async () => jsonResponse(409, { code: 'variety.name_taken' }), 'A product with that name already exists'],
  [
    'failed',
    async () => {
      throw new TypeError('Failed to fetch')
    },
    "You're offline",
  ],
] satisfies [string, FetchImpl, string][])('a %s save keeps the name and the Unit', async (_case, answer, notice) => {
  const user = userEvent.setup()
  renderHost(answer)

  await user.type(screen.getByLabelText(/^Name/), 'Gold')
  await user.click(option('Kilogram'))
  await user.click(screen.getByRole('button', { name: 'Add the product' }))

  expect(await screen.findByText(notice)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Name/)).toHaveValue('Gold')
  expect(option('Kilogram')).toBeChecked()
})

test('a save posts the name and "Unit" to the owner route and hands the id and name to its host', async () => {
  const user = userEvent.setup()
  const { fetchMock } = renderHost(async () => jsonResponse(201, { id: 7, name: 'Gold 24K' }))

  await user.type(screen.getByLabelText(/^Name/), 'Gold 24K')
  await user.click(screen.getByRole('button', { name: 'Add the product' }))

  expect(await screen.findByText(/state: saved 7 Gold 24K/)).toBeInTheDocument()
  expect(writes(fetchMock)).toEqual([{ call: 'POST /api/products', body: { name: 'Gold 24K', unit: 'unit' } }])
})

test('a save marks the varieties stale', async () => {
  const user = userEvent.setup()
  const { queryClient } = renderHost(async () => jsonResponse(201, { id: 1, name: 'Gold' }))
  queryClient.setQueryData<Variety[]>(keys.varieties(), [])

  await user.type(screen.getByLabelText(/^Name/), 'Gold')
  await user.click(screen.getByRole('button', { name: 'Add the product' }))
  await screen.findByText(/state: saved/)

  expect(queryClient.getQueryState(keys.varieties())?.isInvalidated).toBe(true)
})

test('it starts empty and tells its host when something was typed', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(201, {}))

  expect(screen.getByLabelText(/^Name/)).toHaveValue('')
  expect(screen.getByText(/dirty: false/)).toBeInTheDocument()
  await user.type(screen.getByLabelText(/^Name/), 'x')
  expect(screen.getByText(/dirty: true/)).toBeInTheDocument()
})

test('a taken name is refused under the name and keeps what was typed', async () => {
  const user = userEvent.setup()
  renderHost(async () => jsonResponse(409, { code: 'variety.name_taken' }))

  await user.type(screen.getByLabelText(/^Name/), 'Gold')
  await user.click(screen.getByRole('button', { name: 'Add the product' }))

  const alert = await screen.findByRole('alert')
  expect(alert.closest('label')).toHaveTextContent('Name')
  expect(alert).toHaveTextContent('A product with that name already exists')
  expect(screen.getByLabelText(/^Name/)).toHaveValue('Gold')
  expect(screen.getByText(/state: open/)).toBeInTheDocument()
})

test('the help under the name is the field help, never the centred caption', () => {
  renderHost(async () => jsonResponse(201, {}))

  const help = screen.getByText(VARIETY_NAME_HELP)
  expect(help).toHaveClass('campo__ayuda')
  expect(help).not.toHaveClass('pie')
})
