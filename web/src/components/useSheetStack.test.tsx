import { act, render as renderBare, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { expect, test, vi } from 'vitest'
import { HOME } from '../routes'
import LeaveConfirm from './LeaveConfirm'
import { useLeaveGuard } from './useLeaveGuard'
import { SheetRouterProvider, SheetStackProvider, useCloseTop, useSheet } from './useSheetStack'
import ContentArea from './ContentArea'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'

function Business({ children }: { children: ReactNode }) {
  return <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>{children}</MoneyFormatProvider>
}

/** Rendered for a "$"/0-decimals business, the one the strings below were written for. */
function render(ui: ReactElement) {
  return renderBare(ui, { wrapper: Business })
}

let latest: { closeAll: () => void; closeTop: () => void } | null = null

function Screen({ startDirty }: { startDirty: boolean }) {
  const [dirty, setDirty] = useState(startDirty)
  const { blocker } = useLeaveGuard(dirty)
  const one = useSheet(1)
  const two = useSheet(2)
  const { closeAll } = two
  const closeTop = useCloseTop()
  useEffect(() => {
    latest = { closeAll, closeTop }
  }, [closeAll, closeTop])
  return (
    <ContentArea as="main">
      <h1>Formulario</h1>
      <button type="button" onClick={() => setDirty(true)}>
        Escribir
      </button>
      <button type="button" onClick={one.open}>
        Abrir uno
      </button>
      <button type="button" onClick={closeTop}>
        Cerrar arriba
      </button>
      {one.isOpen && (
        <section aria-label="Uno">
          <button type="button" onClick={two.open}>
            Abrir dos
          </button>
          <button type="button" onClick={one.close}>
            Cerrar uno
          </button>
        </section>
      )}
      {two.isOpen && (
        <section aria-label="Dos">
          <button type="button" onClick={two.closeAll}>
            Cerrar todo
          </button>
        </section>
      )}
      {blocker.state === 'blocked' && (
        <LeaveConfirm
          blocker={blocker}
          question="¿Descartás la venta?"
          detail="Detalle"
          keepLabel="No, keep entering"
          discardLabel="Yes, discard it"
        />
      )}
    </ContentArea>
  )
}

function renderScreen(startDirty: boolean, initialState?: unknown) {
  const router = createMemoryRouter(
    [
      {
        path: HOME,
        element: (
          <SheetStackProvider>
            <Screen startDirty={startDirty} />
          </SheetStackProvider>
        ),
      },
      { path: '/afuera', element: <h1>Afuera</h1> },
    ],
    {
      initialEntries: ['/afuera', { pathname: '/', state: initialState }],
      initialIndex: 1,
    },
  )
  render(
    <SheetRouterProvider router={router}>
      <RouterProvider router={router} />
    </SheetRouterProvider>,
  )
  return router
}

const sheets = () => [screen.queryByLabelText('Uno'), screen.queryByLabelText('Dos')]

test('back closes the top sheet only, level by level, without asking', async () => {
  const user = userEvent.setup()
  const router = renderScreen(true)

  await user.click(screen.getByRole('button', { name: 'Abrir uno' }))
  await user.click(screen.getByRole('button', { name: 'Abrir dos' }))
  expect(sheets()[1]).toBeInTheDocument()

  await act(() => router.navigate(-1))
  expect(sheets()[0]).toBeInTheDocument()
  expect(sheets()[1]).not.toBeInTheDocument()

  await act(() => router.navigate(-1))
  expect(sheets()).toEqual([null, null])
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(router.state.location.pathname).toBe(HOME)
})

test('closeAll from level 2 leaves exactly the form entry, and the next back asks', async () => {
  const user = userEvent.setup()
  const router = renderScreen(true)

  await user.click(screen.getByRole('button', { name: 'Abrir uno' }))
  await user.click(screen.getByRole('button', { name: 'Abrir dos' }))
  await user.click(screen.getByRole('button', { name: 'Cerrar todo' }))

  expect(sheets()).toEqual([null, null])
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  await act(() => router.navigate(-1))
  expect(screen.getByRole('alertdialog', { name: '¿Descartás la venta?' })).toBeInTheDocument()
})

test('a dirty form asks on back, and asks again after keeping it', async () => {
  const user = userEvent.setup()
  const router = renderScreen(false)
  await user.click(screen.getByRole('button', { name: 'Escribir' }))

  await act(() => router.navigate(-1))
  expect(screen.getByRole('alertdialog', { name: '¿Descartás la venta?' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'No, keep entering' }))
  expect(router.state.location.pathname).toBe(HOME)

  await act(() => router.navigate(-1))
  expect(screen.getByRole('alertdialog', { name: '¿Descartás la venta?' })).toBeInTheDocument()
})

test('an entry that already carries a sheet on mount opens nothing and loses the marker', async () => {
  const user = userEvent.setup()
  const router = renderScreen(false, { sheet: 1 })

  await waitFor(() => expect(router.state.location.state).toEqual({}))
  expect(sheets()).toEqual([null, null])

  // One back now leaves the form, and a dirty one asks first.
  await user.click(screen.getByRole('button', { name: 'Escribir' }))
  await act(() => router.navigate(-1))
  expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(HOME)
})

test('forward into a closed sheet entry does not reopen it', async () => {
  const user = userEvent.setup()
  const router = renderScreen(false)

  await user.click(screen.getByRole('button', { name: 'Abrir uno' }))
  await act(() => router.navigate(-1))
  await act(() => router.navigate(1))

  await waitFor(() => expect(router.state.location.state).toEqual({}))
  expect(sheets()).toEqual([null, null])
})

async function openTwo() {
  const user = userEvent.setup()
  const router = renderScreen(false)
  await user.click(screen.getByRole('button', { name: 'Abrir uno' }))
  await user.click(screen.getByRole('button', { name: 'Abrir dos' }))
  const deferred = latest?.closeAll
  if (!deferred) throw new Error('closeAll was not captured')
  return { router, deferred, spy: vi.spyOn(router, 'navigate') }
}

test('a deferred closeAll after the user pressed back twice does not navigate at all', async () => {
  const { router, deferred, spy } = await openTwo()
  await act(() => router.navigate(-1))
  await act(() => router.navigate(-1))
  spy.mockClear()

  deferred()
  await act(() => Promise.resolve())

  expect(spy).not.toHaveBeenCalled()
  expect(router.state.location.pathname).toBe(HOME)
})

test('a deferred closeAll after one back pops exactly one entry', async () => {
  const { router, deferred, spy } = await openTwo()
  await act(() => router.navigate(-1))
  spy.mockClear()

  deferred()
  await act(() => Promise.resolve())

  expect(spy).toHaveBeenCalledTimes(1)
  expect(spy).toHaveBeenCalledWith(-1)
  expect(sheets()).toEqual([null, null])
  expect(router.state.location.pathname).toBe(HOME)
})

test('useSheet outside a provider throws', () => {
  function Orphan() {
    useSheet(1)
    return null
  }
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  expect(() => render(<Orphan />)).toThrow('SheetStackProvider')
  quiet.mockRestore()
})

test('closeAll racing a pop that React has not rendered yet reads the router, not the screen', async () => {
  const { router, deferred, spy } = await openTwo()
  spy.mockClear()

  // Inside one act the pop reaches router.state but React renders it only on leaving.
  await act(async () => {
    void router.navigate(-1)
    expect(router.state.location.state).toEqual({ sheet: 1 })
    expect(sheets()[1]).toBeInTheDocument()
    deferred()
  })

  expect(spy.mock.calls).toEqual([[-1], [-1]])
  expect(router.state.location.state).toBeNull()
  expect(sheets()).toEqual([null, null])

  // Two pops already in the router: a deferred closeAll navigates no further.
  await act(() => router.navigate('/afuera'))
  await act(() => router.navigate(-1))
  spy.mockClear()
  deferred()
  expect(spy).not.toHaveBeenCalled()
})

test('a provider without SheetRouterProvider throws', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  expect(() =>
    render(
      <MemoryRouter>
        <SheetStackProvider>
          <p>x</p>
        </SheetStackProvider>
      </MemoryRouter>,
    ),
  ).toThrow('SheetRouterProvider')
  quiet.mockRestore()
})

test('closeTop closes exactly one entry whatever the level, and nothing at depth 0', async () => {
  const user = userEvent.setup()
  const router = renderScreen(false)
  const spy = vi.spyOn(router, 'navigate')

  await user.click(screen.getByRole('button', { name: 'Cerrar arriba' }))
  expect(spy).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Abrir uno' }))
  await user.click(screen.getByRole('button', { name: 'Abrir dos' }))
  spy.mockClear()

  await user.click(screen.getByRole('button', { name: 'Cerrar arriba' }))
  expect(spy).toHaveBeenCalledTimes(1)
  expect(spy).toHaveBeenCalledWith(-1)
  expect(sheets()[0]).toBeInTheDocument()
  expect(sheets()[1]).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Cerrar arriba' }))
  expect(sheets()).toEqual([null, null])
  expect(router.state.location.pathname).toBe(HOME)
})

test('useCloseTop outside a provider throws', () => {
  function Orphan() {
    useCloseTop()
    return null
  }
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  expect(() => render(<Orphan />)).toThrow('useCloseTop needs a SheetStackProvider')
  quiet.mockRestore()
})
