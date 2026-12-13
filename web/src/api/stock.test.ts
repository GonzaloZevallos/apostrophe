import { afterEach, describe, expect, test, vi } from 'vitest'
import { UnreadableAnswer } from './client'
import {
  entriesOf,
  readArchivedStock,
  readMovements,
  readStock,
  setThreshold,
  type Movement,
  type StockEntry,
  type StockView,
  type VarietyStock,
} from './stock'

function entry(id: number, varietyId: number): StockEntry {
  return {
    id,
    date: '2026-10-01',
    product_id: varietyId,
    origin: 'purchase',
    unit: 'gram',
    quantity: 10,
    total_cost: null,
    cost_per_gram: null,
    note: null,
  }
}

function view(entries: StockEntry[]): StockView {
  return { total: 0, products: [], entries }
}

describe('entriesOf', () => {
  test("keeps only the variety's entries, in the server's order", () => {
    const stock = view([entry(5, 1), entry(4, 2), entry(3, 1), entry(2, 2), entry(1, 1)])

    expect(entriesOf(stock, 1).map((e) => e.id)).toEqual([5, 3, 1])
    expect(entriesOf(stock, 2).map((e) => e.id)).toEqual([4, 2])
  })

  test('a variety with no entries has none', () => {
    expect(entriesOf(view([entry(1, 1)]), 9)).toEqual([])
    expect(entriesOf(view([]), 1)).toEqual([])
  })
})

describe('setThreshold', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function stubFetch() {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    )
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  test('puts {quantity} under the new name', async () => {
    const fetchMock = stubFetch()

    await setThreshold(3, 15.5)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/stock/products/3/threshold')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(String(init.body))).toEqual({ quantity: 15.5 })
  })

  test('turning it off always sends the key, null included, never an empty body', async () => {
    const fetchMock = stubFetch()

    await setThreshold(3, null)

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(String(init.body)).toBe('{"quantity":null}')
  })
})

describe('the readers refuse an unreadable quantity', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function answer(body: unknown) {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }),
        ),
      ),
    )
  }

  function product(quantity: number): VarietyStock {
    return {
      product_id: 1,
      unit: 'gram',
      quantity,
      status: 'ok',
      sold_out_since: null,
      threshold: null,
      days_left: null,
    }
  }

  function movements(quantity: number): Movement[] {
    return [
      { ...entry(1, 1), kind: 'entry' },
      { kind: 'withdrawal', id: 2, date: '2026-10-02', reason_id: 1, reason_name: 'Merma', unit: 'gram', quantity },
    ]
  }

  const unreadable: [string, () => unknown, () => Promise<unknown>][] = [
    ['readStock, a product row', () => ({ ...view([]), products: [product(0.001)] }), readStock],
    ['readStock, an entry row', () => view([{ ...entry(1, 1), quantity: 0.001 }]), readStock],
    ['readArchivedStock, a product row', () => ({ ...view([]), products: [product(0.001)] }), readArchivedStock],
    ['readArchivedStock, an entry row', () => view([{ ...entry(1, 1), quantity: 0.001 }]), readArchivedStock],
    ['readMovements, a movement row', () => movements(0.001), () => readMovements('1')],
  ]

  test.each(unreadable)('%s with quantity 0.001 rejects with UnreadableAnswer', async (_name, body, read) => {
    answer(body())

    await expect(read()).rejects.toBeInstanceOf(UnreadableAnswer)
  })

  test('the rejection carries the constant message and no figure', async () => {
    answer(view([{ ...entry(1, 1), quantity: 0.001 }]))

    await expect(readStock()).rejects.toMatchObject({ message: 'quantity.unreadable' })
  })

  test('a well-formed answer resolves unchanged', async () => {
    const stock = { ...view([entry(2, 1), entry(1, 1)]), products: [product(12.5)] }
    answer(stock)
    await expect(readStock()).resolves.toEqual(stock)
    await expect(readArchivedStock()).resolves.toEqual(stock)
    const moves = movements(3)
    answer(moves)
    await expect(readMovements('1')).resolves.toEqual(moves)
  })
})
