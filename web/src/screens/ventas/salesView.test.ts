/**
 * `salesView` and `usableRange` at their function seam: the one place that decides which state
 * the Sales list is in, whatever the query says.
 */

import { describe, expect, test } from 'vitest'
import { NetworkError } from '../../api/client'
import { saleWith } from './saleWith'
import { salesView, usableRange } from './salesView'

const SALE = saleWith('paid', { id: 1 })

describe('usableRange', () => {
  test.each([
    ['one day', { start: '2026-10-03', end: '2026-10-03' }, true],
    ['start before end', { start: '2026-10-01', end: '2026-10-31' }, true],
    ['blank start', { start: '', end: '2026-10-31' }, false],
    ['blank end', { start: '2026-10-01', end: '' }, false],
    ['both blank', { start: '', end: '' }, false],
    ['start after end', { start: '2026-10-31', end: '2026-10-01' }, false],
  ])('%s', (_name, range, expected) => {
    expect(usableRange(range)).toBe(expected)
  })
})

describe('salesView', () => {
  test.each([
    ['pending', { isPending: true, isError: false, error: null, data: undefined }],
    ['errored', { isPending: false, isError: true, error: new NetworkError(), data: undefined }],
    ['loaded', { isPending: false, isError: false, error: null, data: [SALE] }],
    ['empty', { isPending: false, isError: false, error: null, data: [] }],
  ])('an unusable range is unusable whatever the query says (%s)', (_name, q) => {
    expect(salesView(false, q)).toEqual({ kind: 'unusable' })
  })

  test('pending is loading', () => {
    expect(salesView(true, { isPending: true, isError: false, error: null, data: undefined })).toEqual({ kind: 'loading' })
  })

  test('a network error is a failed, offline view', () => {
    expect(salesView(true, { isPending: false, isError: true, error: new NetworkError(), data: undefined })).toEqual({
      kind: 'failed',
      offline: true,
    })
  })

  test('any other error is a failed view that is not offline', () => {
    expect(salesView(true, { isPending: false, isError: true, error: new Error('500'), data: undefined })).toEqual({
      kind: 'failed',
      offline: false,
    })
  })

  test('an empty list is empty', () => {
    expect(salesView(true, { isPending: false, isError: false, error: null, data: [] })).toEqual({ kind: 'empty' })
  })

  test('a list with sales is loaded, carrying them', () => {
    expect(salesView(true, { isPending: false, isError: false, error: null, data: [SALE] })).toEqual({
      kind: 'loaded',
      sales: [SALE],
    })
  })
})
