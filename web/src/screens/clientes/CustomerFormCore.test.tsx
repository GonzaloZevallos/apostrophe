/**
 * `CustomerFormCore` at its component seam, apart from any route: it imports the core and its
 * state hook only (never `ClienteForm`, so an import cycle would fail here first), and reports what
 * a save did through its callbacks.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, type Mock, test, vi } from 'vitest'
import type { Customer } from '../../api/customers'
import { CUSTOMER_NEW } from '../../routes'
import { SheetRouterProvider, SheetStackProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { testT } from '../../i18n/testing'
import { stubFetchWithSettings } from '../stubFetchWithSettings'
import CustomerFormCore from './CustomerFormCore'
import { type CustomerFormInitial, useCustomerFormState } from './useCustomerFormState'

const TYPES = [
  { id: 1, name: 'Friends', icon: 'heart', is_vip: false },
  { id: 2, name: 'Wholesale', icon: 'star', is_vip: true },
]

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

let api: ReturnType<typeof stubFetchWithSettings>

beforeEach(() => {
  api = stubFetchWithSettings(true, true, TYPES)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

interface Callbacks {
  onSaved: Mock<(customer: Customer) => void>
  onGone: Mock<() => void>
  onClose: Mock<() => void>
  onSavingChange: Mock<(saving: boolean) => void>
}

function Harness({ initial, callbacks }: { initial: CustomerFormInitial; callbacks: Callbacks }) {
  const state = useCustomerFormState(initial)
  return (
    <CustomerFormCore
      mode="nuevo"
      customerId=""
      state={state}
      computer={false}
      computerClass="pantalla"
      computerDialog={false}
      {...callbacks}
    />
  )
}

function mount(initial: CustomerFormInitial = { name: '', phone: '', typeId: '', phoneLocal: null }): Callbacks {
  const callbacks: Callbacks = {
    onSaved: vi.fn(),
    onGone: vi.fn(),
    onClose: vi.fn(),
    onSavingChange: vi.fn(),
  }
  const router = createMemoryRouter(
    [
      {
        path: CUSTOMER_NEW,
        element: (
          <SheetStackProvider>
            <Harness initial={initial} callbacks={callbacks} />
          </SheetStackProvider>
        ),
      },
    ],
    { initialEntries: [CUSTOMER_NEW] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
  return callbacks
}

async function clickSave(): Promise<void> {
  const button = await screen.findByRole('button', { name: 'Save' })
  await waitFor(() => expect(button).toBeEnabled())
  await userEvent.click(button)
}

test('a save calls onSaved with the customer, and onSavingChange goes true then false', async () => {
  const saved = {
    id: 9,
    name: 'Nico',
    phone: null,
    phone_display: null,
    vip: false,
  }
  api.mockResolvedValue(jsonResponse(201, saved))
  const callbacks = mount()

  await userEvent.type(await screen.findByLabelText('Name'), 'Nico')
  await clickSave()

  await waitFor(() => expect(callbacks.onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9, name: 'Nico' })))
  expect(callbacks.onSavingChange.mock.calls).toEqual([[true], [false]])
  expect(callbacks.onGone).not.toHaveBeenCalled()
  expect(callbacks.onClose).not.toHaveBeenCalled()
})

test('a type deleted meanwhile clears the type and shows its notice, without calling onSaved', async () => {
  api.mockResolvedValue(jsonResponse(404, { detail: 'gone', code: 'customer_type.not_found' }))
  const callbacks = mount({ name: 'Ana', phone: '', typeId: '2', phoneLocal: null })

  const field = await screen.findByRole('button', { name: /^Customer type/ })
  await waitFor(() => expect(field).toHaveTextContent('Wholesale'))
  await clickSave()

  expect(await screen.findByText('That type no longer exists. Pick another one.')).toBeInTheDocument()
  await waitFor(() => expect(field).toHaveTextContent('No type'))
  expect(callbacks.onSaved).not.toHaveBeenCalled()
  expect(callbacks.onSavingChange.mock.calls).toEqual([[true], [false]])
})

test('a 401 calls no callback and shows no error', async () => {
  api.mockResolvedValue(jsonResponse(401, { detail: 'not signed in' }))
  const callbacks = mount()

  await userEvent.type(await screen.findByLabelText('Name'), 'Nico')
  await clickSave()

  await waitFor(() => expect(callbacks.onSavingChange).toHaveBeenLastCalledWith(false))
  expect(callbacks.onSaved).not.toHaveBeenCalled()
  expect(callbacks.onGone).not.toHaveBeenCalled()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText(testT('common:offline'))).not.toBeInTheDocument()
})

test('a network failure shows the offline notice', async () => {
  api.mockRejectedValue(new TypeError('offline'))
  const callbacks = mount()

  await userEvent.type(await screen.findByLabelText('Name'), 'Nico')
  await clickSave()

  expect(await screen.findByText(testT('common:offline'))).toBeInTheDocument()
  expect(callbacks.onSaved).not.toHaveBeenCalled()
})
