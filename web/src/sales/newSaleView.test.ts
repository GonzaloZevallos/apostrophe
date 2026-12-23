/**
 * The New sale bar and Customer row decisions at their own seam: every branch of `saleBarState`,
 * `priceLineOf` and `customerTypeIdOf`, with expected values written by hand. No DOM.
 */

import { describe, expect, test } from 'vitest'
import type { Variety } from '../screens/Variedades'
import { pricedSaleOf, type NewSaleInputs, type NewSalePricing } from './newSalePricing'
import {
  customerPriceLineOf,
  customerTypeIdOf,
  customerViewOf,
  effectiveCustomerOf,
  isRealCustomerChange,
  lineStateOf,
  priceLineOf,
  pricingKeyOf,
  repricingLatchStep,
  repricingNoteOf,
  type RepricingLatch,
  saleBarState,
  saleLineStateOf,
  customerNoticeOf,
  nameCauseOf,
  openingReadOf,
  typesReadNeedsRetry,
  type CustomerView,
  type TypesRead,
} from './newSaleView'
import { ApiError, NetworkError } from '../api/client'
import type { Customer } from '../api/customers'
import { saleTotals, type LinePricing, type PricedSale, type PricedSaleLine } from './pricing'
import { draftLineOf, type DraftLine } from './saleDraft'
import { lineReadOf as readOf } from '../test/pricedLines'
import type { NewSaleStatus } from './useNewSaleReads'
import { aProduct } from '../test/products'

/** Products 1 and 2 are in grams; any other id has no Product, so its line is refused. */
function lineReadOf(lines: readonly DraftLine[]) {
  return readOf(lines, (id) => (id <= 2 ? 'gram' : null))
}

const FORMAT = { symbol: '$', decimals: 0 }
const price = { id: 1, effective_from: '2026-09-01', list_price: 1000, bulk_price: null, bulk_minimum: null, vip_price: null }
const PRODUCTS: Variety[] = [
  aProduct({ id: 1, name: 'Rosa', archived: false, current_price: price }),
  aProduct({ id: 2, name: 'Sin precio', archived: false, current_price: null }),
]
const READY: NewSaleInputs = {
  status: 'ready',
  products: PRODUCTS,
  settings: { bulk: false, vip: false },
  mostSoldIds: [1],
  customerTypeId: null,
}
const PRICED_LINES: DraftLine[] = [{ ...draftLineOf(1), quantityText: '2' }]
const WITH_UNPRICED: DraftLine[] = [...PRICED_LINES, draftLineOf(2)]

function pricing(lines: DraftLine[], shipping: string, reads: NewSaleInputs = READY): NewSalePricing {
  return pricedSaleOf({ ...reads, lineRead: lineReadOf(lines), shipping, format: FORMAT })
}

const COMPLETE = pricing(PRICED_LINES, '0')
const NO_COMPLETE = pricing(PRICED_LINES, 'abc')
const UNPRICED_LINE = pricing(WITH_UNPRICED, '0')
const NOT_READY = pricing(PRICED_LINES, '0', { ...READY, status: 'loading' })

const NONE: CustomerView = { kind: 'none' }
const KNOWN: CustomerView = { kind: 'known', name: 'Ana', typeId: 7, typeName: 'Mayorista' }
const KNOWN_NO_TYPE: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: null }
const NAME_ONLY: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: 'Mayorista' }
const ID_ONLY: CustomerView = { kind: 'known', name: 'Ana', typeId: 7, typeName: null }
const NAME_PENDING: CustomerView = { kind: 'namePending' }
const TYPE_PENDING: CustomerView = { kind: 'typePending', name: 'Ana' }
const FAILED: CustomerView = { kind: 'failed', name: 'Ana', cause: 'server' }
const NAME_FAILED: CustomerView = { kind: 'nameFailed', cause: 'network' }

describe('the fixtures', () => {
  test('are the price results the table needs', () => {
    expect(COMPLETE.kind).toBe('priced')
    expect(COMPLETE.kind === 'priced' && COMPLETE.complete !== null).toBe(true)
    expect(NO_COMPLETE.kind === 'priced' && NO_COMPLETE.complete === null).toBe(true)
    expect(UNPRICED_LINE.kind === 'priced' && UNPRICED_LINE.complete === null).toBe(true)
    expect(NOT_READY.kind).toBe('notReady')
  })
})

describe('saleBarState', () => {
  const ROWS: [string, NewSaleStatus, CustomerView, NewSalePricing, number, string][] = [
    ['no lines', 'ready', NONE, COMPLETE, 0, 'empty'],
    ['empty over a failed status', 'failed', NONE, NOT_READY, 0, 'empty'],
    ['empty over a failed Customer', 'ready', FAILED, COMPLETE, 0, 'empty'],
    ['empty over a loading status', 'loading', NONE, NOT_READY, 0, 'empty'],
    ['empty over a pending Customer', 'ready', NAME_PENDING, NOT_READY, 0, 'empty'],
    ['loading status', 'loading', NONE, NOT_READY, 1, 'counting'],
    ['refreshing status', 'refreshing', KNOWN, COMPLETE, 1, 'counting'],
    ['name pending', 'ready', NAME_PENDING, NOT_READY, 1, 'counting'],
    ['type pending', 'ready', TYPE_PENDING, NOT_READY, 1, 'counting'],
    ['failed status over a name pending Customer', 'failed', NAME_PENDING, NOT_READY, 1, 'counting'],
    ['failed status over a type pending Customer', 'failed', TYPE_PENDING, NOT_READY, 1, 'counting'],
    ['loading status over a failed Customer', 'loading', FAILED, NOT_READY, 1, 'counting'],
    ['name failed Customer over a loading status', 'loading', NAME_FAILED, NOT_READY, 1, 'counting'],
    ['name failed Customer with a ready status', 'ready', NAME_FAILED, COMPLETE, 1, 'count'],
    ['empty over a name failed Customer', 'ready', NAME_FAILED, COMPLETE, 0, 'empty'],
    ['failed status', 'failed', NONE, NOT_READY, 1, 'count'],
    ['failed status over a complete price', 'failed', KNOWN, COMPLETE, 1, 'count'],
    ['failed Customer with a ready status', 'ready', FAILED, NOT_READY, 1, 'count'],
    ['failed Customer over a complete price', 'ready', FAILED, COMPLETE, 1, 'count'],
    ['priced without complete', 'ready', NONE, NO_COMPLETE, 2, 'count'],
    ['priced with an unpriced line', 'ready', NONE, UNPRICED_LINE, 2, 'count'],
    ['not ready pricing with a ready status', 'ready', NONE, NOT_READY, 1, 'count'],
  ]

  test.each(ROWS)('%s', (_name, status, customer, priced, lineCount, expected) => {
    expect(saleBarState({ status, customer, pricing: priced, lineCount }).kind).toBe(expected)
  })

  test('total carries the line count and the very sale pricedSaleOf returned', () => {
    if (COMPLETE.kind !== 'priced') throw new Error('expected a priced sale')
    const bar = saleBarState({ status: 'ready', customer: KNOWN, pricing: COMPLETE, lineCount: 3 })
    expect(bar.kind).toBe('total')
    if (bar.kind !== 'total') return
    expect(bar.n).toBe(3)
    expect(bar.sale).toBe(COMPLETE.kind === 'priced' ? COMPLETE.complete?.sale : undefined)
  })

  test('total with no Customer', () => {
    expect(saleBarState({ status: 'ready', customer: NONE, pricing: COMPLETE, lineCount: 1 }).kind).toBe('total')
  })
})

describe('priceLineOf', () => {
  test.each([
    ['none, switch on', NONE, true, { kind: 'list' }],
    ['none, switch off', NONE, false, { kind: 'list' }],
    ['typed known, switch on', KNOWN, true, { kind: 'type', name: 'Mayorista' }],
    ['typed known, switch off', KNOWN, false, { kind: 'list' }],
    ['known without a type, switch on', KNOWN_NO_TYPE, true, { kind: 'list' }],
    ['typeName with a null typeId', NAME_ONLY, true, { kind: 'list' }],
    ['typeId with a null typeName', ID_ONLY, true, { kind: 'list' }],
    ['name pending, switch on', NAME_PENDING, true, { kind: 'loading' }],
    ['name pending, switch off', NAME_PENDING, false, { kind: 'loading' }],
    ['type pending, switch on', TYPE_PENDING, true, { kind: 'loading' }],
    ['type pending, switch off', TYPE_PENDING, false, { kind: 'loading' }],
    ['failed, switch on', FAILED, true, { kind: 'none' }],
    ['failed, switch off', FAILED, false, { kind: 'none' }],
    ['name failed, switch on', NAME_FAILED, true, { kind: 'none' }],
    ['name failed, switch off', NAME_FAILED, false, { kind: 'none' }],
  ])('%s', (_name, view, on, expected) => {
    expect(priceLineOf(view, on)).toEqual(expected)
  })
})

describe('customerTypeIdOf', () => {
  test.each([
    ['none', NONE, null],
    ['typed known', KNOWN, 7],
    ['known without a type', KNOWN_NO_TYPE, null],
    ['typeName with a null typeId', NAME_ONLY, null],
    ['typeId with a null typeName', ID_ONLY, null],
    ['name pending', NAME_PENDING, 'pending'],
    ['type pending', TYPE_PENDING, 'pending'],
    ['failed', FAILED, 'pending'],
    ['name failed', NAME_FAILED, 'pending'],
  ])('%s', (_name, view, expected) => {
    expect(customerTypeIdOf(view)).toBe(expected)
  })
})

describe('customerPriceLineOf', () => {
  const SWITCHES_ON = { bulk: false, vip: true }
  const SWITCHES_OFF = { bulk: false, vip: false }
  const FAILED_NAMED: CustomerView = { kind: 'failed', name: 'Ana', cause: 'network' }

  test.each<[string, CustomerView, NewSaleStatus, typeof SWITCHES_ON | null, unknown]>([
    ['settings pending with a typed Customer', KNOWN, 'refreshing', null, { kind: 'loading' }],
    ['settings failed with a typed Customer', KNOWN, 'failed', null, { kind: 'none' }],
    ['products failed with the settings in', KNOWN, 'failed', SWITCHES_ON, { kind: 'none' }],
    ['failed Customer read with settings pending', FAILED, 'loading', null, { kind: 'none' }],
    ['failed Customer read with a name and the settings in', FAILED_NAMED, 'ready', SWITCHES_ON, { kind: 'none' }],
    ['typed Customer with the switch on', KNOWN, 'ready', SWITCHES_ON, { kind: 'type', name: 'Mayorista' }],
    ['typed Customer with the switch off', KNOWN, 'ready', SWITCHES_OFF, { kind: 'list' }],
    ['no Customer with the settings in', NONE, 'ready', SWITCHES_ON, { kind: 'list' }],
    ['no Customer with settings pending', NONE, 'loading', null, { kind: 'loading' }],
    ['name pending with the settings in', NAME_PENDING, 'ready', SWITCHES_ON, { kind: 'loading' }],
    ['type pending with the settings in', TYPE_PENDING, 'ready', SWITCHES_ON, { kind: 'loading' }],
    ['name failed Customer read with settings pending', NAME_FAILED, 'loading', null, { kind: 'none' }],
    ['name failed Customer read with the settings in', NAME_FAILED, 'ready', SWITCHES_ON, { kind: 'none' }],
  ])('%s', (_name, customer, status, settings, expected) => {
    expect(customerPriceLineOf({ customer, status, settings })).toEqual(expected)
  })
})

describe('customerViewOf', () => {
  const CHOSEN = { id: 7, name: 'Ana', typeId: 3 }
  const TYPES = [{ id: 3, name: 'Mayorista' }]
  const read = (over: Partial<TypesRead> = {}): TypesRead => ({
    data: TYPES,
    status: 'success',
    fetching: false,
    cause: null,
    ...over,
  })
  const NO_DATA = { data: undefined, status: 'pending' as const, fetching: false, cause: null }

  test('no customer id is none, whatever record is held', () => {
    expect(customerViewOf(null, CHOSEN, read())).toEqual({ kind: 'none' })
  })

  test('an id with no record is name pending', () => {
    expect(customerViewOf(7, null, read())).toEqual({ kind: 'namePending' })
  })

  test('a record of another id is name pending, never shown for this id', () => {
    expect(customerViewOf(8, CHOSEN, read())).toEqual({ kind: 'namePending' })
  })

  test('a Customer with no type is known and needs no read', () => {
    const view: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: null }
    expect(customerViewOf(7, { ...CHOSEN, typeId: null }, read(NO_DATA))).toEqual(view)
    expect(customerViewOf(7, { ...CHOSEN, typeId: null }, read({ ...NO_DATA, status: 'error', cause: 'server' }))).toEqual(view)
  })

  test('a read that has not answered is type pending', () => {
    expect(customerViewOf(7, CHOSEN, read({ ...NO_DATA, fetching: true }))).toEqual({ kind: 'typePending', name: 'Ana' })
    expect(customerViewOf(7, CHOSEN, read(NO_DATA))).toEqual({ kind: 'typePending', name: 'Ana' })
  })

  test.each<['network' | 'server']>([['network'], ['server']])('a read that failed with no data is failed, cause %s', (cause) => {
    expect(customerViewOf(7, CHOSEN, read({ ...NO_DATA, status: 'error', cause }))).toEqual({
      kind: 'failed',
      name: 'Ana',
      cause,
    })
  })

  test('a paused read with no data is failed with the network cause the host gave', () => {
    expect(customerViewOf(7, CHOSEN, read({ ...NO_DATA, cause: 'network' }))).toEqual({
      kind: 'failed',
      name: 'Ana',
      cause: 'network',
    })
  })

  test('data that holds the type is known with its name', () => {
    expect(customerViewOf(7, CHOSEN, read())).toEqual({ kind: 'known', name: 'Ana', typeId: 3, typeName: 'Mayorista' })
  })

  test('stale data while a refetch runs, or after one failed, stays known', () => {
    const known: CustomerView = { kind: 'known', name: 'Ana', typeId: 3, typeName: 'Mayorista' }
    expect(customerViewOf(7, CHOSEN, read({ fetching: true }))).toEqual(known)
    expect(customerViewOf(7, CHOSEN, read({ status: 'error', cause: 'server' }))).toEqual(known)
  })

  test('settled data without the type is failed with the server cause, never no type', () => {
    expect(customerViewOf(7, CHOSEN, read({ data: [{ id: 9, name: 'Otro' }] }))).toEqual({
      kind: 'failed',
      name: 'Ana',
      cause: 'server',
    })
  })

  test('data without the type while fetching is type pending', () => {
    expect(customerViewOf(7, CHOSEN, read({ data: [], fetching: true }))).toEqual({ kind: 'typePending', name: 'Ana' })
  })

  test('settled data without the type whose refetch failed on the network is failed with that cause', () => {
    expect(customerViewOf(7, CHOSEN, read({ data: [{ id: 9, name: 'Otro' }], status: 'error', cause: 'network' }))).toEqual({
      kind: 'failed',
      name: 'Ana',
      cause: 'network',
    })
  })
})

describe('typesReadNeedsRetry', () => {
  const TYPES = [{ id: 3, name: 'Mayorista' }]
  const read = (over: Partial<TypesRead> = {}): TypesRead => ({
    data: TYPES,
    status: 'success',
    fetching: false,
    cause: null,
    ...over,
  })
  const NO_DATA = { data: undefined, status: 'pending' as const, fetching: false, cause: null }

  test('a Customer with no type never needs a retry, whatever the read did', () => {
    expect(typesReadNeedsRetry(null, read({ ...NO_DATA, status: 'error', cause: 'server' }))).toBe(false)
    expect(typesReadNeedsRetry(null, read({ data: [] }))).toBe(false)
  })

  test('data that holds the type needs none', () => {
    expect(typesReadNeedsRetry(3, read())).toBe(false)
  })

  test('stale data without the type while fetching needs none: the answer is on its way', () => {
    expect(typesReadNeedsRetry(3, read({ data: [], fetching: true }))).toBe(false)
  })

  test('a read in flight with no data needs none', () => {
    expect(typesReadNeedsRetry(3, read({ ...NO_DATA, fetching: true }))).toBe(false)
  })

  test('settled data without the type needs one', () => {
    expect(typesReadNeedsRetry(3, read({ data: [{ id: 9, name: 'Otro' }] }))).toBe(true)
  })

  test.each<['network' | 'server']>([['network'], ['server']])('an error with no data, cause %s, needs one', (cause) => {
    expect(typesReadNeedsRetry(3, read({ ...NO_DATA, status: 'error', cause }))).toBe(true)
  })

  test('a paused read (network cause, no data) needs one', () => {
    expect(typesReadNeedsRetry(3, read({ ...NO_DATA, cause: 'network' }))).toBe(true)
  })

  test('data held without the type and a network cause needs one', () => {
    expect(typesReadNeedsRetry(3, read({ data: [], status: 'error', cause: 'network' }))).toBe(true)
  })

  test('agrees with customerViewOf: it needs a retry exactly when the view is failed', () => {
    const reads = [
      read(),
      read({ data: [], fetching: true }),
      read({ data: [] }),
      read({ ...NO_DATA, fetching: true }),
      read({ ...NO_DATA, status: 'error', cause: 'server' }),
      read({ ...NO_DATA, cause: 'network' }),
    ]
    for (const each of reads) {
      const view = customerViewOf(7, { id: 7, name: 'Ana', typeId: 3 }, each)
      expect(typesReadNeedsRetry(3, each)).toBe(view.kind === 'failed')
    }
  })
})

describe('customerNoticeOf', () => {
  const FAILED_NETWORK: CustomerView = { kind: 'failed', name: 'Ana', cause: 'network' }
  const FAILED_SERVER: CustomerView = { kind: 'failed', name: 'Ana', cause: 'server' }
  const NAME_FAILED_NETWORK: CustomerView = { kind: 'nameFailed', cause: 'network' }
  const NAME_FAILED_SERVER: CustomerView = { kind: 'nameFailed', cause: 'server' }
  const STATUSES: NewSaleStatus[] = ['loading', 'refreshing', 'failed', 'ready']

  test.each<[string, CustomerView, NewSaleStatus, 'network' | 'server' | null]>([
    ['failed network, ready', FAILED_NETWORK, 'ready', 'network'],
    ['failed network, refreshing', FAILED_NETWORK, 'refreshing', 'network'],
    ['failed network, loading: the list is loading, no notice yet', FAILED_NETWORK, 'loading', null],
    ['failed network, failed: the list failure notice is the only one', FAILED_NETWORK, 'failed', null],
    ['failed server, ready', FAILED_SERVER, 'ready', 'server'],
    ['failed server, refreshing', FAILED_SERVER, 'refreshing', 'server'],
    ['failed server, loading', FAILED_SERVER, 'loading', null],
    ['failed server, failed', FAILED_SERVER, 'failed', null],
    ['name failed network, ready', NAME_FAILED_NETWORK, 'ready', 'network'],
    ['name failed network, refreshing', NAME_FAILED_NETWORK, 'refreshing', 'network'],
    ['name failed network, loading', NAME_FAILED_NETWORK, 'loading', null],
    ['name failed network, failed', NAME_FAILED_NETWORK, 'failed', null],
    ['name failed server, ready', NAME_FAILED_SERVER, 'ready', 'server'],
    ['name failed server, refreshing', NAME_FAILED_SERVER, 'refreshing', 'server'],
    ['name failed server, loading', NAME_FAILED_SERVER, 'loading', null],
    ['name failed server, failed', NAME_FAILED_SERVER, 'failed', null],
  ])('%s', (_name, customer, status, expected) => {
    expect(customerNoticeOf(customer, status)).toBe(expected)
  })

  test.each<[string, CustomerView]>([
    ['type pending', TYPE_PENDING],
    ['known typed', KNOWN],
    ['known with no type', KNOWN_NO_TYPE],
    ['name pending', NAME_PENDING],
    ['none', NONE],
  ])('%s never has a notice, whatever the status', (_name, customer) => {
    for (const status of STATUSES) expect(customerNoticeOf(customer, status)).toBeNull()
  })
})

describe('nameCauseOf', () => {
  test.each<[string, Error | null, 'fetching' | 'paused' | 'idle', 'gone' | 'network' | 'server' | null]>([
    ['a 404 ApiError', new ApiError(404, 'customer.not_found'), 'idle', 'gone'],
    ['a 404 ApiError while paused', new ApiError(404, 'customer.not_found'), 'paused', 'gone'],
    ['a 500 ApiError', new ApiError(500, 'server_error'), 'idle', 'server'],
    ['a 403 ApiError', new ApiError(403, 'forbidden'), 'idle', 'server'],
    ['a NetworkError', new NetworkError(), 'idle', 'network'],
    ['a plain Error', new Error('unreadable'), 'idle', 'server'],
    ['a paused fetch with no error', null, 'paused', 'network'],
    ['a paused fetch with a server error', new ApiError(500, 'server_error'), 'paused', 'network'],
    ['no error while idle', null, 'idle', null],
    ['no error while fetching', null, 'fetching', null],
  ])('%s', (_name, error, fetchStatus, expected) => {
    expect(nameCauseOf(error, fetchStatus)).toBe(expected)
  })
})

describe('openingReadOf', () => {
  const RECORD: Customer = {
    id: 7,
    name: 'Ana',
    phone: null,
    phone_display: null,
    vip: false,
    customer_type_id: 3,
    balance: 0,
    owing_since: null,
    standing: 'settled',
  }
  type Input = Parameters<typeof openingReadOf>[0]
  const read = (over: Partial<Input> = {}) =>
    openingReadOf({ openingId: 7, draftId: 7, data: undefined, error: null, fetchStatus: 'idle', ...over })

  const ERRORS: [string, Error | null, Input['fetchStatus'], string][] = [
    ['no error', null, 'idle', 'none'],
    ['404', new ApiError(404, 'customer.not_found'), 'idle', 'gone'],
    ['network', new NetworkError(), 'idle', 'network'],
    ['server', new ApiError(500, 'server_error'), 'idle', 'server'],
    ['paused', null, 'paused', 'network'],
  ]

  describe.each<[string, Customer | undefined]>([
    ['no data', undefined],
    ['data', RECORD],
  ])('with %s', (_label, data) => {
    test.each(ERRORS)('error %s', (_name, error, fetchStatus, cause) => {
      const got = read({ data, error, fetchStatus })
      if (cause === 'gone') expect(got).toEqual({ kind: 'gone' })
      else if (data !== undefined) expect(got).toEqual({ kind: 'known', record: RECORD })
      else if (cause === 'none') expect(got).toEqual({ kind: 'reading' })
      else expect(got).toEqual({ kind: 'failed', cause })
    })
  })

  test('a fetch in flight with no data and no error is reading', () => {
    expect(read({ fetchStatus: 'fetching' })).toEqual({ kind: 'reading' })
  })

  test('known keeps the very record, whatever the refetch did', () => {
    const got = read({ data: RECORD, error: new ApiError(500, 'server_error'), fetchStatus: 'fetching' })
    expect(got.kind === 'known' && got.record).toBe(RECORD)
  })

  test.each<[string, Partial<Input>]>([
    ['a draft Customer other than the opening one, with data', { draftId: 8, data: RECORD }],
    ['a draft Customer other than the opening one, with a 404', { draftId: 8, error: new ApiError(404, 'customer.not_found') }],
    ['a cleared draft Customer, with data', { draftId: null, data: RECORD }],
    ['no opening Customer', { openingId: null, draftId: null, data: RECORD }],
    ['no opening Customer with a draft Customer', { openingId: null, draftId: 7, data: RECORD }],
  ])('%s is idle', (_name, over) => {
    expect(read(over)).toEqual({ kind: 'idle' })
  })

  test('data of another id is treated as no data', () => {
    const other = { ...RECORD, id: 9 }
    expect(read({ data: other })).toEqual({ kind: 'reading' })
    expect(read({ data: other, error: new NetworkError() })).toEqual({ kind: 'failed', cause: 'network' })
    expect(read({ data: other, error: new ApiError(404, 'customer.not_found') })).toEqual({ kind: 'gone' })
  })

  test('has no memory: data with another customer_type_id is known with that record', () => {
    const retyped = { ...RECORD, customer_type_id: 5 }
    expect(read({ data: RECORD })).toEqual({ kind: 'known', record: RECORD })
    expect(read({ data: retyped })).toEqual({ kind: 'known', record: retyped })
  })
})

describe('effectiveCustomerOf', () => {
  const NO_TYPE: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: null }
  test.each<[string, CustomerView, CustomerView]>([
    ['type pending', TYPE_PENDING, NO_TYPE],
    ['failed', FAILED, NO_TYPE],
    ['a typed known view', KNOWN, NO_TYPE],
  ])('switch off turns %s into a Customer with no type', (_name, view, expected) => {
    expect(effectiveCustomerOf(view, false)).toEqual(expected)
  })

  test.each<[string, CustomerView]>([
    ['none', NONE],
    ['name pending', NAME_PENDING],
    ['name failed', NAME_FAILED],
    ['known without a type', KNOWN_NO_TYPE],
  ])('switch off leaves %s', (_name, view) => {
    expect(effectiveCustomerOf(view, false)).toBe(view)
  })

  test.each<[string, CustomerView]>([
    ['type pending', TYPE_PENDING],
    ['failed', FAILED],
    ['a typed known view', KNOWN],
    ['name pending', NAME_PENDING],
    ['name failed', NAME_FAILED],
  ])('settings not in (null) or switch on leave %s unchanged', (_name, view) => {
    expect(effectiveCustomerOf(view, null)).toBe(view)
    expect(effectiveCustomerOf(view, true)).toBe(view)
  })
})

describe('pricingKeyOf', () => {
  const lines = (...over: Partial<DraftLine>[]): DraftLine[] =>
    over.map((change, index) => ({ ...draftLineOf(index + 1), ...change }))
  const keyOf = (rows: DraftLine[], date = '2026-09-10') => pricingKeyOf({ date, lines: lineReadOf(rows).priced })
  const BASE = lines({}, {})

  test('the same lines give equal keys, whatever the customer', () => {
    const ana = { date: '2026-09-10', lines: lineReadOf(BASE).priced, customerId: 3 }
    const luis = { date: '2026-09-10', lines: lineReadOf(BASE).priced, customerId: 9 }
    expect(pricingKeyOf(ana)).toBe(pricingKeyOf(luis))
    expect(keyOf(BASE)).toBe(keyOf(lines({}, {})))
  })

  test.each([
    ['a Special price edited', lines({}, { specialPrice: 500 })],
    ['a Gift toggled', lines({}, { gift: true })],
    ['a quantity changed', lines({}, { quantityText: '2,5' })],
    ['two lines swapped', [...BASE].reverse().map((line) => ({ ...line }))],
    ['a line removed', lines({})],
  ])('%s gives a different key', (_name, changed) => {
    expect(keyOf(changed)).not.toBe(keyOf(BASE))
  })

  test('a date changed gives a different key', () => {
    expect(keyOf(BASE, '2026-09-11')).not.toBe(keyOf(BASE))
  })

  test('a refused line is absent from the key', () => {
    const withRefused = [draftLineOf(1), draftLineOf(9)]
    expect(lineReadOf(withRefused).refused).toHaveLength(1)
    expect(keyOf(withRefused)).toBe(keyOf([draftLineOf(1)]))
  })

  test('valid plus refused gives count, and removing the refused line gives total', () => {
    const bar = (rows: DraftLine[]) =>
      saleBarState({ status: 'ready', customer: NONE, pricing: pricing(rows, '0'), lineCount: rows.length }).kind
    expect(bar([draftLineOf(1), draftLineOf(9)])).toBe('count')
    expect(bar([draftLineOf(1)])).toBe('total')
  })

  test('Special price 1.5 and 15 give different keys', () => {
    expect(keyOf(lines({ specialPrice: 1.5 }))).not.toBe(keyOf(lines({ specialPrice: 15 })))
  })
})

describe('repricingNoteOf', () => {
  type Pricing = NonNullable<PricedSaleLine['pricing']>
  const pricing = (over: Partial<Pricing> = {}): Pricing => ({
    rule: 'list',
    pricePerGram: 1000,
    lineTotal: 1000,
    customerTypeId: null,
    ...over,
  })
  const priced = (id: string, p: Pricing | null): PricedSaleLine => ({
    id,
    gift: p?.rule === 'gift',
    gramsHundredths: 100,
    pricing: p,
  })
  const result = (...rows: PricedSaleLine[]): PricedSale => ({ lines: rows, totals: saleTotals([], 0) })

  const BEFORE = result(priced('a', pricing()))
  const AFTER = result(priced('a', pricing({ rule: 'type', pricePerGram: 800, customerTypeId: 7 })))
  const input = (over: Partial<Parameters<typeof repricingNoteOf>[0]> = {}): Parameters<typeof repricingNoteOf>[0] => ({
    before: BEFORE,
    after: AFTER,
    sameLines: true,
    customer: KNOWN,
    customerTypesOn: true,
    ...over,
  })

  test('there is nothing to compare with before the first price', () => {
    expect(repricingNoteOf(input({ before: null }))).toBeNull()
  })

  test('no note when the lines are not the same', () => {
    expect(repricingNoteOf(input({ sameLines: false }))).toBeNull()
  })

  test('no note when Customer types are off', () => {
    expect(repricingNoteOf(input({ customerTypesOn: false }))).toBeNull()
  })

  test('no note when nothing was repriced', () => {
    expect(repricingNoteOf(input({ after: BEFORE }))).toBeNull()
  })

  test('a known Customer with a type gives that type', () => {
    expect(repricingNoteOf(input())).toEqual({ kind: 'type', name: 'Mayorista' })
  })

  test('a known Customer without a type gives the list', () => {
    expect(repricingNoteOf(input({ customer: KNOWN_NO_TYPE }))).toEqual({ kind: 'list' })
  })

  test('no Customer gives the list', () => {
    expect(repricingNoteOf(input({ customer: NONE }))).toEqual({ kind: 'list' })
  })

  test.each([
    ['a name still pending', NAME_PENDING],
    ['a type still pending', TYPE_PENDING],
    ['a failed read', FAILED],
    ['a failed name read', NAME_FAILED],
  ])('%s gives no note', (_name, customer) => {
    expect(repricingNoteOf(input({ customer }))).toBeNull()
  })

  test('a change touching only Special price and Gift lines gives no note', () => {
    const gift = pricing({ rule: 'gift', pricePerGram: 0, lineTotal: 0 })
    const special = pricing({ rule: 'special', pricePerGram: 500, lineTotal: 500 })
    const other = pricing({ rule: 'special', pricePerGram: 600, lineTotal: 600 })
    const before = result(priced('a', gift), priced('b', special))
    const after = result(priced('a', gift), priced('b', other))
    expect(repricingNoteOf(input({ before, after }))).toBeNull()
  })
})

describe('isRealCustomerChange', () => {
  test.each<[string, number | null, number | null, boolean]>([
    ['the same id again', 5, 5, false],
    ['no Customer to no Customer', null, null, false],
    ['a Customer to none', 5, null, true],
    ['a Customer to another one', 5, 6, true],
    ['none to a Customer', null, 5, true],
  ])('%s', (_name, prev, next, expected) => {
    expect(isRealCustomerChange(prev, next)).toBe(expected)
  })
})

describe('repricingLatchStep', () => {
  type Line = NonNullable<PricedSaleLine['pricing']>
  const line = (over: Partial<Line> = {}): Line => ({ rule: 'list', pricePerGram: 1000, lineTotal: 1000, customerTypeId: null, ...over })
  const sale = (p: Line): PricedSale => ({
    lines: [{ id: 'a', gift: false, gramsHundredths: 100, pricing: p }],
    totals: saleTotals([], 0),
  })
  const LIST_SALE = sale(line())
  const TYPE_SALE = sale(line({ rule: 'type', pricePerGram: 800, customerTypeId: 7 }))
  const priced = (s: PricedSale): NewSalePricing => ({ kind: 'priced', sale: s, complete: null, unpricedIds: [] })
  const KEY = 'k1'
  const waiting = (before: PricedSale | null = LIST_SALE): RepricingLatch => ({ kind: 'waiting', before, key: KEY })
  const step = (latch: RepricingLatch, over: Partial<Parameters<typeof repricingLatchStep>[1]> = {}) =>
    repricingLatchStep(latch, { key: KEY, customer: KNOWN, pricing: priced(TYPE_SALE), customerTypesOn: true, ...over })

  test('a null before gives none, even with the type known and a price', () => {
    expect(step(waiting(null))).toEqual({ kind: 'none' })
  })

  test.each<[string, Partial<Parameters<typeof repricingLatchStep>[1]>]>([
    ['a type still pending', { customer: TYPE_PENDING }],
    ['a failed read', { customer: FAILED }],
    ['a failed name read', { customer: NAME_FAILED }],
    ['a name still pending', { customer: NAME_PENDING }],
    ['a pricing not priced', { pricing: { kind: 'notReady' } }],
    ['the settings not in', { customerTypesOn: null }],
  ])('%s keeps waiting, as the same reference', (_name, over) => {
    const latch = waiting()
    expect(step(latch, over)).toBe(latch)
  })

  test('a pending after waits, then decides once with the type', () => {
    const latch = waiting()
    expect(step(latch, { customer: TYPE_PENDING })).toBe(latch)
    expect(step(latch)).toEqual({ kind: 'shown', note: { kind: 'type', name: 'Mayorista' } })
  })

  test('a failed read stays waiting and decides on recovery with the same key', () => {
    const latch = waiting()
    expect(step(latch, { customer: FAILED })).toBe(latch)
    expect(step(latch)).toEqual({ kind: 'shown', note: { kind: 'type', name: 'Mayorista' } })
  })

  test('a Customer with no type, or none, gives the list note', () => {
    const list = priced(LIST_SALE)
    const before = sale(line({ rule: 'type', pricePerGram: 800, customerTypeId: 7 }))
    expect(step(waiting(before), { customer: KNOWN_NO_TYPE, pricing: list })).toEqual({ kind: 'shown', note: { kind: 'list' } })
    expect(step(waiting(before), { customer: NONE, pricing: list })).toEqual({ kind: 'shown', note: { kind: 'list' } })
  })

  test('waiting with a null before, a known Customer, a priced sale and the switch on gives none', () => {
    expect(step(waiting(null), { customer: KNOWN, pricing: priced(TYPE_SALE), customerTypesOn: true })).toEqual({ kind: 'none' })
  })

  test('a failed name read stays waiting and decides on recovery with the same key', () => {
    const latch = waiting()
    expect(step(latch, { customer: NAME_FAILED })).toBe(latch)
    expect(step(latch)).toEqual({ kind: 'shown', note: { kind: 'type', name: 'Mayorista' } })
  })

  test('a key other than the waiting key cancels', () => {
    expect(step(waiting(), { key: 'k2', customer: TYPE_PENDING })).toEqual({ kind: 'none' })
  })

  test.each<[string, RepricingLatch]>([
    ['idle', { kind: 'idle' }],
    ['shown', { kind: 'shown', note: { kind: 'list' } }],
    ['none', { kind: 'none' }],
  ])('%s ignores a key change and returns the same reference', (_name, latch) => {
    expect(step(latch, { key: 'k2' })).toBe(latch)
    expect(step(latch)).toBe(latch)
  })

  test('a new waiting replaces shown: the step then decides afresh', () => {
    const shown: RepricingLatch = { kind: 'shown', note: { kind: 'list' } }
    expect(step(shown)).toBe(shown)
    expect(step(waiting())).toEqual({ kind: 'shown', note: { kind: 'type', name: 'Mayorista' } })
  })

  test('Customer types off gives none', () => {
    expect(step(waiting(), { customerTypesOn: false })).toEqual({ kind: 'none' })
  })

  test('no price moved gives none', () => {
    expect(step(waiting(), { pricing: priced(LIST_SALE) })).toEqual({ kind: 'none' })
  })

  test('A to a pending B to C: the before captured at the second change is null, so none', () => {
    expect(step(waiting(null), { customer: KNOWN_NO_TYPE })).toEqual({ kind: 'none' })
  })
})

describe('lineStateOf', () => {
  const FIGURE: LinePricing = { rule: 'list', pricePerGram: 12, lineTotal: 24 }
  const TYPE_PENDING_SALE: NewSalePricing = { kind: 'typePending', fixed: new Map(), unpricedIds: [] }
  const PRICED_SALE = pricing(PRICED_LINES, '0')
  const state = (over: Partial<Parameters<typeof lineStateOf>[0]>) =>
    lineStateOf({ status: 'ready', pricing: PRICED_SALE, linePricing: FIGURE, gramsHundredths: 200, refusal: undefined, unit: 'gram', ...over })

  test('type pending with no price computed yet is loading', () => {
    expect(state({ pricing: TYPE_PENDING_SALE, linePricing: undefined })).toEqual({
      price: { kind: 'loading' },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('type pending with no price on the date is loading, never No price', () => {
    expect(state({ pricing: TYPE_PENDING_SALE, linePricing: null }).price).toEqual({ kind: 'loading' })
  })

  test('type pending with a figure shows the figure', () => {
    expect(state({ pricing: TYPE_PENDING_SALE, linePricing: FIGURE })).toEqual({
      price: { kind: 'price', pricePerGram: 12 },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: { lineTotal: 24, mark: null, quantityIsOne: false },
    })
  })

  test('priced with no price computed yet is loading', () => {
    expect(state({ linePricing: undefined }).price).toEqual({ kind: 'loading' })
  })

  test('priced with no price on the date is No price and decrease only', () => {
    expect(state({ linePricing: null })).toEqual({
      price: { kind: 'noPrice' },
      refused: null,
      refusalShown: false,
      decreaseOnly: true,
      total: null,
    })
  })

  test('priced with a figure shows the figure and is not decrease only', () => {
    expect(state({ linePricing: FIGURE })).toEqual({
      price: { kind: 'price', pricePerGram: 12 },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: { lineTotal: 24, mark: null, quantityIsOne: false },
    })
  })

  test('a refused text is No price from the first keystroke, typable, with no row sentence', () => {
    expect(state({ refusal: 'Too many decimals', linePricing: null })).toEqual({
      price: { kind: 'noPrice' },
      refused: 'text',
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('a Product gone before ready is loading with no sentence', () => {
    expect(state({ refusal: 'Gone', unit: null, status: 'refreshing', linePricing: undefined })).toEqual({
      price: { kind: 'loading' },
      refused: 'gone',
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('a Product gone when ready is No price with its sentence', () => {
    expect(state({ refusal: 'Gone', unit: null, linePricing: undefined })).toEqual({
      price: { kind: 'noPrice' },
      refused: 'gone',
      refusalShown: true,
      decreaseOnly: false,
      total: null,
    })
  })
})

describe('saleLineStateOf', () => {
  const FIGURE = { rule: 'list' as const, pricePerGram: 12, lineTotal: 24, customerTypeId: null }
  const lineOf = (id: number, pricingOf: PricedSaleLine['pricing']): PricedSaleLine => ({
    id: String(id),
    gift: false,
    gramsHundredths: 200,
    pricing: pricingOf,
  })
  /** A priced sale with exactly these lines: the real one's totals and gate, its lines replaced. */
  function pricedWith(lines: PricedSaleLine[]): NewSalePricing {
    if (COMPLETE.kind !== 'priced') throw new Error('the fixture is not priced')
    return { ...COMPLETE, sale: { ...COMPLETE.sale, lines } }
  }
  const typePendingWith = (fixed: [number, PricedSaleLine][]): NewSalePricing => ({
    kind: 'typePending',
    fixed: new Map(fixed),
    unpricedIds: [],
  })
  const NOT_READY_SALE: NewSalePricing = { kind: 'notReady' }
  const GONE_READ = lineReadOf([draftLineOf(9)])
  const TEXT_READ = lineReadOf([{ ...draftLineOf(1), quantityText: 'abc' }])
  const stateOf = (over: Partial<Parameters<typeof saleLineStateOf>[0]>) =>
    saleLineStateOf({ status: 'ready', pricing: pricedWith([lineOf(1, FIGURE)]), lineRead: null, productId: 1, unit: 'gram', ...over })

  test('a refused text with a known Unit is No price, typable, with no row sentence', () => {
    expect(stateOf({ lineRead: TEXT_READ })).toEqual({
      price: { kind: 'noPrice' },
      refused: 'text',
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('a refusal of another Product does not refuse this one', () => {
    expect(stateOf({ lineRead: GONE_READ }).refused).toBeNull()
  })

  test('a Product gone when ready is No price with its sentence', () => {
    expect(stateOf({ lineRead: GONE_READ, productId: 9, unit: null, pricing: pricedWith([]) })).toEqual({
      price: { kind: 'noPrice' },
      refused: 'gone',
      refusalShown: true,
      decreaseOnly: false,
      total: null,
    })
  })

  test('a Product gone before ready is loading with no sentence', () => {
    expect(stateOf({ lineRead: GONE_READ, productId: 9, unit: null, pricing: pricedWith([]), status: 'refreshing' })).toEqual({
      price: { kind: 'loading' },
      refused: 'gone',
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('type pending: a fixed line shows its price and one not in fixed is loading', () => {
    const pricing = typePendingWith([[1, lineOf(1, FIGURE)]])
    expect(stateOf({ pricing, productId: 1 }).price).toEqual({ kind: 'price', pricePerGram: 12 })
    expect(stateOf({ pricing, productId: 2 })).toEqual({
      price: { kind: 'loading' },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('priced: a priced line shows its price per gram and is not decrease only', () => {
    expect(stateOf({ pricing: pricedWith([lineOf(1, FIGURE), lineOf(2, null)]), productId: 1 })).toEqual({
      price: { kind: 'price', pricePerGram: 12 },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: { lineTotal: 24, mark: null, quantityIsOne: false },
    })
  })

  test('priced: a line with no price is No price and decrease only', () => {
    expect(stateOf({ pricing: pricedWith([lineOf(1, FIGURE), lineOf(2, null)]), productId: 2, unit: 'gram' })).toEqual({
      price: { kind: 'noPrice' },
      refused: null,
      refusalShown: false,
      decreaseOnly: true,
      total: null,
    })
  })

  test('priced: a line absent from the sale is loading, never No price', () => {
    expect(stateOf({ pricing: pricedWith([lineOf(1, FIGURE)]), productId: 2 })).toEqual({
      price: { kind: 'loading' },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test('not ready: loading and not decrease only', () => {
    expect(stateOf({ pricing: NOT_READY_SALE })).toEqual({
      price: { kind: 'loading' },
      refused: null,
      refusalShown: false,
      decreaseOnly: false,
      total: null,
    })
  })

  test.each([
    ['list', null],
    ['bulk', null],
    ['type', null],
    ['gift', 'gift'],
    ['special', 'special'],
  ] as const)('a %s line carries its own total and the mark %s', (rule, mark) => {
    const pricing = pricedWith([lineOf(1, { ...FIGURE, rule, lineTotal: 70 })])
    expect(stateOf({ pricing }).total).toEqual({ lineTotal: 70, mark, quantityIsOne: false })
  })

  test('a quantity of exactly one whole unit is one, and a hundredth more or less is not', () => {
    const isOne = (gramsHundredths: number) =>
      stateOf({ pricing: pricedWith([{ ...lineOf(1, FIGURE), gramsHundredths }]) }).total?.quantityIsOne
    expect([99, 100, 101].map(isOne)).toEqual([false, true, false])
  })

  test('type pending: a fixed Gift or Special price line has its total', () => {
    const gift = typePendingWith([[1, lineOf(1, { rule: 'gift', pricePerGram: 0, lineTotal: 0, customerTypeId: null })]])
    expect(stateOf({ pricing: gift }).total).toEqual({ lineTotal: 0, mark: 'gift', quantityIsOne: false })
    const special = typePendingWith([[1, lineOf(1, { rule: 'special', pricePerGram: 35, lineTotal: 70, customerTypeId: null })]])
    expect(stateOf({ pricing: special }).total).toEqual({ lineTotal: 70, mark: 'special', quantityIsOne: false })
  })

  test('a refused line, a gone Product and a line with no price have no total', () => {
    expect(stateOf({ lineRead: TEXT_READ }).total).toBeNull()
    expect(stateOf({ lineRead: GONE_READ, productId: 9, unit: null, pricing: pricedWith([]) }).total).toBeNull()
    expect(stateOf({ pricing: pricedWith([lineOf(1, null)]) }).total).toBeNull()
  })
})
