import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { invalidateProductUnit, invalidateResource, keys, refreshAfterSaleDeletion, rereadFrozenReads } from './keys'
import type { Variety } from '../screens/Variedades'

function clientWithData(): QueryClient {
  const queryClient = new QueryClient()
  queryClient.setQueryData(keys.customers('ana'), [{ id: '1' }])
  queryClient.setQueryData(keys.expenses('2026-10'), { total: 0 })
  queryClient.setQueryData(keys.expenseCategories(), [])
  queryClient.setQueryData(keys.me(), { businessName: 'x' })
  queryClient.setQueryData(keys.business(), { name: 'x' })
  return queryClient
}

function isInvalidated(queryClient: QueryClient, key: readonly unknown[]): boolean {
  return queryClient.getQueryState(key)?.isInvalidated ?? false
}

describe('keys', () => {
  test('builds hierarchical keys by resource', () => {
    expect(keys.customers('ana')).toEqual(['customers', { q: 'ana' }])
    expect(keys.varieties()).toEqual(['varieties'])
    expect(keys.variety('v1')).toEqual(['varieties', 'v1'])
    expect(keys.varietyPrices('v1')).toEqual(['varieties', 'v1', 'prices'])
    expect(keys.expenseCategories()).toEqual(['expense-categories'])
  })

  test('a Product\'s new Unit marks both the products and the stock reads stale', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.varieties(), [])
    queryClient.setQueryData(keys.stock(), {})

    invalidateProductUnit(queryClient)

    expect(isInvalidated(queryClient, keys.varieties())).toBe(true)
    expect(isInvalidated(queryClient, keys.stock())).toBe(true)
  })

  test('the first-run read keys outside every resource prefix', () => {
    expect(keys.firstRun()).toEqual(['first-run'])
  })

  test('a customer\'s account and the debtors list key under "payments"', () => {
    expect(keys.customerAccount('1')).toEqual(['payments', 'account', '1'])
    expect(keys.debtors()).toEqual(['payments', 'debtors'])
    expect(keys.debtors({ withLines: true })).toEqual(['payments', 'debtors', { withLines: true }])
  })

  test.each(['payments', 'sales'] as const)('a %s write invalidates the debtors read under both keys', (resource) => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.debtors(), {})
    queryClient.setQueryData(keys.debtors({ withLines: true }), {})

    invalidateResource(queryClient, resource)

    expect(isInvalidated(queryClient, keys.debtors())).toBe(true)
    expect(isInvalidated(queryClient, keys.debtors({ withLines: true }))).toBe(true)
  })

  test('a catalog write leaves the debtors read alone', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.debtors({ withLines: true }), {})

    invalidateResource(queryClient, 'catalog')

    expect(isInvalidated(queryClient, keys.debtors({ withLines: true }))).toBe(false)
  })

  test('the customer search Sheet\'s list keys outside every resource prefix', () => {
    expect(keys.saleFormCustomers()).toEqual(['sale-form', 'customers'])
  })

  test('the Registrar cobro preview keys outside the payments resource, by its inputs', () => {
    expect(keys.paymentPreview('1', '2026-10-02', 5000)).toEqual([
      'payment-form',
      'preview',
      '1',
      '2026-10-02',
      5000,
    ])
  })
})

describe('the lenient stock lists', () => {
  test('key under the stock prefix, each apart from the strict stock keys', () => {
    expect(keys.stockEntryList()).toEqual(['stock', 'entry-list'])
    expect(keys.stockMovementList('7')).toEqual(['stock', 'movement-list', '7'])
    const strict = [JSON.stringify(keys.stock()), JSON.stringify(keys.stockMovements('7')), JSON.stringify(keys.stockEntry('7'))]
    expect(strict).not.toContain(JSON.stringify(keys.stockEntryList()))
    expect(strict).not.toContain(JSON.stringify(keys.stockMovementList('7')))
  })

  test('a stock write invalidates both', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.stockEntryList(), [])
    queryClient.setQueryData(keys.stockMovementList('7'), [])

    invalidateResource(queryClient, 'stock')

    expect(isInvalidated(queryClient, keys.stockEntryList())).toBe(true)
    expect(isInvalidated(queryClient, keys.stockMovementList('7'))).toBe(true)
  })

  test('a withdrawal reasons write reaches both through the stock prefix', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.stockEntryList(), [])
    queryClient.setQueryData(keys.stockMovementList('7'), [])

    invalidateResource(queryClient, 'withdrawalReasons')

    expect(isInvalidated(queryClient, keys.stockEntryList())).toBe(true)
    expect(isInvalidated(queryClient, keys.stockMovementList('7'))).toBe(true)
  })
})

describe('the withdrawal reasons', () => {
  test('key under their own prefix', () => {
    expect(keys.withdrawalReasons()).toEqual(['withdrawal-reasons'])
  })

  test('a reasons write invalidates the list and the stock rows that carry a reason name', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.withdrawalReasons(), [{ id: 1, name: 'Marketing' }])
    queryClient.setQueryData(keys.stockWithdrawal('1'), { id: 1 })
    queryClient.setQueryData(keys.stockMovements('1'), [])

    invalidateResource(queryClient, 'withdrawalReasons')

    expect(isInvalidated(queryClient, keys.withdrawalReasons())).toBe(true)
    expect(isInvalidated(queryClient, keys.stockWithdrawal('1'))).toBe(true)
    expect(isInvalidated(queryClient, keys.stockMovements('1'))).toBe(true)
  })
})

describe('invalidateResource and the catalog', () => {
  test.each(['stock', 'varieties'] as const)('a %s write also invalidates the catalog', (resource) => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.catalog(), { text: 'x' })

    invalidateResource(queryClient, resource)

    expect(isInvalidated(queryClient, keys.catalog())).toBe(true)
  })

  test('a catalog write does not invalidate stock or varieties', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.stock(), {})
    queryClient.setQueryData<Variety[]>(keys.varieties(), [])

    invalidateResource(queryClient, 'catalog')

    expect(isInvalidated(queryClient, keys.stock())).toBe(false)
    expect(isInvalidated(queryClient, keys.varieties())).toBe(false)
  })
})

describe('invalidateResource and the Global search', () => {
  test('keys under its own prefix, by the query', () => {
    expect(keys.search('José')).toEqual(['search', { q: 'José' }])
  })

  test.each(['sales', 'payments', 'customers', 'stock', 'varieties'] as const)(
    'a %s write also invalidates the search',
    (resource) => {
      const queryClient = clientWithData()
      queryClient.setQueryData(keys.search('x'), { sales: [], customers: [], products: [] })

      invalidateResource(queryClient, resource)

      expect(isInvalidated(queryClient, keys.search('x'))).toBe(true)
    },
  )

  test('a withdrawal reasons write reaches stock but leaves the search valid', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.search('x'), { sales: [], customers: [], products: [] })

    invalidateResource(queryClient, 'withdrawalReasons')

    expect(isInvalidated(queryClient, keys.search('x'))).toBe(false)
  })
})

describe('invalidateResource', () => {
  test('invalidates every query under the resource\'s own prefix', () => {
    const queryClient = clientWithData()

    invalidateResource(queryClient, 'customers')

    expect(isInvalidated(queryClient, keys.customers('ana'))).toBe(true)
  })

  test('a category write also refreshes expenses', () => {
    const queryClient = clientWithData()

    invalidateResource(queryClient, 'expenseCategories')

    expect(isInvalidated(queryClient, keys.expenseCategories())).toBe(true)
    expect(isInvalidated(queryClient, keys.expenses('2026-10'))).toBe(true)
  })

  test('a business rename also refreshes what /auth/me cached', () => {
    const queryClient = clientWithData()

    invalidateResource(queryClient, 'business')

    expect(isInvalidated(queryClient, keys.business())).toBe(true)
    expect(isInvalidated(queryClient, keys.me())).toBe(true)
  })

  test('invalidating customers never touches an unrelated resource', () => {
    const queryClient = clientWithData()

    invalidateResource(queryClient, 'customers')

    expect(isInvalidated(queryClient, keys.expenses('2026-10'))).toBe(false)
    expect(isInvalidated(queryClient, keys.me())).toBe(false)
  })

  test('a payment also refreshes the customer it belongs to and the sale it settled', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.sales('2026-10-01', '2026-10-31'), [])

    invalidateResource(queryClient, 'payments')

    expect(isInvalidated(queryClient, keys.customers('ana'))).toBe(true)
    expect(isInvalidated(queryClient, keys.sales('2026-10-01', '2026-10-31'))).toBe(true)
  })

  test('a payment leaves no cached panel for the next Home mount to reuse', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.panel(), { debts: { total_owed: 5000 } })

    invalidateResource(queryClient, 'payments')

    expect(queryClient.getQueryData(keys.panel())).toBeUndefined()
    expect(queryClient.getQueryState(keys.panel())).toBeUndefined()
  })

  test.each(['customers', 'sales', 'stock', 'expenses'] as const)(
    'a %s write leaves the cached panel alone',
    (resource) => {
      const queryClient = clientWithData()
      queryClient.setQueryData(keys.panel(), { debts: { total_owed: 5000 } })

      invalidateResource(queryClient, resource)

      expect(queryClient.getQueryData(keys.panel())).toEqual({ debts: { total_owed: 5000 } })
    },
  )

  test('a sale also refreshes its customer\'s balance and "Owed to you"', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.debtors(), { total_owed: 0 })

    invalidateResource(queryClient, 'sales')

    expect(isInvalidated(queryClient, keys.customers('ana'))).toBe(true)
    expect(isInvalidated(queryClient, keys.debtors())).toBe(true)
  })

  test('a customer rename also refreshes "Owed to you", where it shows', () => {
    const queryClient = clientWithData()
    queryClient.setQueryData(keys.debtors(), { total_owed: 0 })

    invalidateResource(queryClient, 'customers')

    expect(isInvalidated(queryClient, keys.debtors())).toBe(true)
  })
})

/** A query on screen, already loaded, whose spy counts only the reads made from now on. */
async function onScreen(queryClient: QueryClient, queryKey: readonly unknown[]) {
  const read = vi.fn(async () => 'read')
  new QueryObserver(queryClient, { queryKey, queryFn: read, staleTime: Infinity }).subscribe(() => undefined)
  await waitFor(() => expect(queryClient.getQueryData(queryKey)).toBe('read'))
  read.mockClear()
  return read
}

const FROZEN_READS = [keys.panel(), keys.analysis('2026-12'), keys.paymentPreview('1', '2026-12-26', 5000)]

describe('rereadFrozenReads', () => {
  test('reads again the Home, Analysis and Record payment preview on screen', async () => {
    const queryClient = new QueryClient()
    const reads = await Promise.all(FROZEN_READS.map((key) => onScreen(queryClient, key)))

    rereadFrozenReads(queryClient)

    await waitFor(() => reads.forEach((read) => expect(read).toHaveBeenCalledTimes(1)))
  })

  test('reads nothing else: no open form, settings, onboarding, Sale or resource list', async () => {
    const queryClient = new QueryClient()
    const others = [
      keys.saleFormVarieties('2026-12-26'),
      keys.saleFormCustomer('1'),
      keys.sameName('Ana', null),
      keys.pricingSettings(),
      keys.paymentMethods(),
      keys.onboardingProgress(),
      keys.sale('10'),
      keys.customer('1'),
      keys.stock(),
    ]
    const reads = await Promise.all(others.map((key) => onScreen(queryClient, key)))

    rereadFrozenReads(queryClient)

    reads.forEach((read) => expect(read).not.toHaveBeenCalled())
  })

  test('leaves a read that is not on screen alone', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(keys.panel(), 'old')

    rereadFrozenReads(queryClient)

    expect(queryClient.getQueryState(keys.panel())?.fetchStatus).toBe('idle')
    expect(queryClient.getQueryData(keys.panel())).toBe('old')
  })
})

describe('refreshAfterSaleDeletion', () => {
  test('reads again the Sales list, Customer and Stock on screen, never the deleted Sale or a frozen read with figures', async () => {
    const queryClient = new QueryClient()
    const resources = [keys.sales('2026-12-01', '2026-12-31'), keys.sale('11'), keys.customer('1'), keys.customerAccount('1'), keys.stock()]
    const reads = await Promise.all(resources.map((key) => onScreen(queryClient, key)))
    const untouched = await Promise.all([keys.sale('10'), ...FROZEN_READS].map((key) => onScreen(queryClient, key)))

    refreshAfterSaleDeletion(queryClient, '10')

    await waitFor(() => reads.forEach((read) => expect(read).toHaveBeenCalled()))
    untouched.forEach((read) => expect(read).not.toHaveBeenCalled())
    expect(isInvalidated(queryClient, keys.sale('10'))).toBe(true)
  })

  test("removes none of the Customer card's cached reads", () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(keys.customer('1'), 'card')
    queryClient.setQueryData(keys.customerAccount('1'), 'account')

    refreshAfterSaleDeletion(queryClient, '10')

    expect(queryClient.getQueryData(keys.customer('1'))).toBe('card')
    expect(queryClient.getQueryData(keys.customerAccount('1'))).toBe('account')
  })
})

describe('invalidateResource refetchType', () => {
  // `VentaDetalle` (`screens/ventas/VentaDetalle.tsx`) invalidates `'sales'` right
  // before navigating away from a sale it just deleted or undid. `keys.sale(id)`
  // shares `keys.sales(...)`'s own `'sales'` prefix, so the bare, default
  // invalidate used to refetch that very detail query — still mounted for one more
  // tick — straight into a 404 the browser logs on its own (review finding,
  // e2e-sales). `refetchType: 'none'` is the fix: these two tests pin both halves
  // of it, so a regression on either side is caught here, not only by the e2e
  // run's own console assertion.
  async function clientWithActiveObserver(): Promise<{ queryClient: QueryClient; calls: number[] }> {
    const queryClient = new QueryClient()
    const calls: number[] = []
    const queryFn = (): Promise<string> => {
      calls.push(calls.length)
      return Promise.resolve('data')
    }
    const key = keys.sale('1')
    await queryClient.fetchQuery({ queryKey: key, queryFn })
    // An observer with no unmount in sight: the same shape a mounted `useQuery`
    // leaves behind while its screen is still on screen. `staleTime: Infinity` so
    // subscribing alone never triggers a second fetch — only `invalidateQueries`
    // below does, the same way a real mutation elsewhere in the app would.
    const observer = new QueryObserver(queryClient, { queryKey: key, queryFn, staleTime: Infinity })
    observer.subscribe(() => undefined)
    return { queryClient, calls }
  }

  afterEach(() => {
    vi.useRealTimers()
  })

  test('"none" leaves a still-mounted query stale, without refetching it', async () => {
    const { queryClient, calls } = await clientWithActiveObserver()
    expect(calls).toHaveLength(1)

    // A refetch that must never happen cannot be waited for: the fake clock is advanced
    // explicitly instead, so the "nothing happened" check holds at any machine speed.
    vi.useFakeTimers({ now: new Date('2026-01-05T12:00:00Z') })
    invalidateResource(queryClient, 'sales', { refetchType: 'none' })
    await vi.advanceTimersByTimeAsync(1000)

    expect(calls).toHaveLength(1) // never refetched while still mounted.
    expect(isInvalidated(queryClient, keys.sale('1'))).toBe(true) // still marked stale.
  })

  test('without it, every other call site keeps refetching a mounted query right away', async () => {
    const { queryClient, calls } = await clientWithActiveObserver()
    expect(calls).toHaveLength(1)

    invalidateResource(queryClient, 'sales')

    await waitFor(() => expect(calls).toHaveLength(2)) // the default every other mutation still relies on.
  })

  test('"none" still reads a mounted first-run query again: it is not the deleted record', async () => {
    const queryClient = new QueryClient()
    const queryFn = vi.fn(() => Promise.resolve('data'))
    await queryClient.fetchQuery({ queryKey: keys.firstRun(), queryFn })
    // The Shell's read on a card, which stays mounted when the card is left.
    new QueryObserver(queryClient, { queryKey: keys.firstRun(), queryFn, staleTime: Infinity }).subscribe(() => undefined)

    invalidateResource(queryClient, 'varieties', { refetchType: 'none' })

    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2))
  })
})
