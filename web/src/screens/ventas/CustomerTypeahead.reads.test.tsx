/**
 * When CustomerTypeahead reads the Customers (`GET /api/customers`): only when its field gains focus
 * from outside it. Testing Library, `fetch` stubbed and counting.
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { ANA, LUCIA, stubCustomers, newClient } from '../../test/customerTypeaheadHarness'
import CustomerTypeahead from './CustomerTypeahead'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mount() {
  const api = stubCustomers()
  const onChosen = vi.fn()
  render(
    <QueryClientProvider client={newClient()}>
      <button type="button">Outside</button>
      <CustomerTypeahead recentIds={[ANA.id, LUCIA.id]} onChosen={onChosen} onCreate={vi.fn()} />
    </QueryClientProvider>,
  )
  return { api, onChosen, field: screen.getByRole('combobox', { name: 'Customer' }) }
}

test('mounting reads nothing', () => {
  const { api } = mount()
  expect(api.count()).toBe(0)
})

test('the first focus reads once', async () => {
  const { api, field } = mount()
  await userEvent.click(field)
  await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeTruthy())
  expect(api.count()).toBe(1)
})

test('typing reads nothing more', async () => {
  const { api, field } = mount()
  await userEvent.click(field)
  await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeTruthy())
  await userEvent.type(field, 'luc')
  expect(api.count()).toBe(1)
})

test('leaving and coming back reads again and the earlier rows stay while it is pending', async () => {
  const { api, field } = mount()
  await userEvent.click(field)
  await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeTruthy())
  api.hold()
  await userEvent.click(screen.getByRole('button', { name: 'Outside' }))
  await userEvent.click(field)
  await waitFor(() => expect(api.count()).toBe(2))
  expect(screen.getByText('Ana Pérez')).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  await act(async () => api.release())
  expect(api.count()).toBe(2)
})

test('a blur toward an element stays armed even when the page reports no focus', async () => {
  const { api, field } = mount()
  await userEvent.click(field)
  await waitFor(() => expect(api.count()).toBe(1))
  vi.spyOn(document, 'hasFocus').mockReturnValue(false)
  await userEvent.click(screen.getByRole('button', { name: 'Outside' }))
  await userEvent.click(field)
  await waitFor(() => expect(api.count()).toBe(2))
})

test('after a window return the next arrival from an element reads again', async () => {
  const { api, field } = mount()
  await userEvent.click(field)
  await waitFor(() => expect(api.count()).toBe(1))
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
  act(() => field.blur())
  act(() => field.focus())
  expect(api.count()).toBe(1)
  hasFocus.mockRestore()
  await userEvent.click(screen.getByRole('button', { name: 'Outside' }))
  await userEvent.click(field)
  await waitFor(() => expect(api.count()).toBe(2))
})

test('choosing a customer reads nothing', async () => {
  const { api, onChosen, field } = mount()
  await userEvent.click(field)
  await userEvent.click(await screen.findByText('Ana Pérez'))
  expect(onChosen).toHaveBeenCalledWith(ANA)
  expect(api.count()).toBe(1)
})
