import { describe, expect, test } from 'vitest'
import type { ProductsView } from './ProductsBody'
import { productsSearchOutcome } from './productsSearchOutcome'
import { aProduct } from '../../test/products'

function rowOf(id: number, name: string): ProductsView['rows'][number] {
  return {
    variety: aProduct({ id, name, archived: false, current_price: null }),
    row: {
      status: 'ok',
      sold_out_since: null,
      threshold: null,
      days_left: 30,
      unit: 'gram',
      quantity: 10,
    },
  }
}

const NAMES = ['Café Molido', 'Cafe Tostado', 'Té Verde', 'Pan  de   Campo', '24K Gold']

function viewOf(overrides: Partial<ProductsView> = {}): ProductsView {
  return {
    rows: NAMES.map((name, index) => rowOf(index + 1, name)),
    hidden: new Set<number>(),
    summary: null,
    failure: null,
    ready: true,
    publish: {
      pending: false,
      line: null,
      onTap: () => undefined,
      settled: true,
    },
    archivedCount: 0,
    feedback: null,
    goneExited: false,
    today: '2026-10-02',
    computer: false,
    ...overrides,
  }
}

function namesOf(text: string): string[] | string {
  const outcome = productsSearchOutcome(viewOf(), text)
  return outcome.kind === 'rows' ? outcome.rows.map((r) => r.variety.name) : outcome.kind
}

describe('productsSearchOutcome', () => {
  test('hides everything while the data is held or failed, whatever was typed', () => {
    expect(productsSearchOutcome(viewOf({ ready: false }), 'cafe')).toEqual({
      kind: 'hidden',
    })
    expect(productsSearchOutcome(viewOf({ failure: 'network' }), 'zzz')).toEqual({ kind: 'hidden' })
    expect(productsSearchOutcome(viewOf({ failure: 'other', rows: [] }), '')).toEqual({ kind: 'hidden' })
  })

  test('an empty Business is empty, whatever was typed, and wins over no match', () => {
    expect(productsSearchOutcome(viewOf({ rows: [] }), '')).toEqual({
      kind: 'empty',
    })
    expect(productsSearchOutcome(viewOf({ rows: [] }), 'zzz')).toEqual({
      kind: 'empty',
    })
  })

  test('text that matches nothing is noMatch', () => {
    expect(productsSearchOutcome(viewOf(), 'zzz')).toEqual({ kind: 'noMatch' })
  })

  test('an empty text and only spaces keep every row in order', () => {
    expect(namesOf('')).toEqual(NAMES)
    expect(namesOf('   ')).toEqual(NAMES)
  })

  test('ignores case and accents, in both directions', () => {
    expect(namesOf('CAFE')).toEqual(['Café Molido', 'Cafe Tostado'])
    expect(namesOf('café t')).toEqual(['Cafe Tostado'])
    expect(namesOf('te')).toEqual(['Té Verde'])
  })

  test('matches partial words and keeps the list order', () => {
    expect(namesOf('o')).toEqual(['Café Molido', 'Cafe Tostado', 'Pan  de   Campo', '24K Gold'])
    expect(namesOf('mol')).toEqual(['Café Molido'])
  })

  test('trims the ends but keeps inner spaces as typed', () => {
    expect(namesOf('  gold  ')).toEqual(['24K Gold'])
    expect(namesOf('pan  de')).toEqual(['Pan  de   Campo'])
    expect(namesOf('pan de')).toBe('noMatch')
  })

  test('never changes the rows it reads', () => {
    const view = viewOf()
    const rows = [...view.rows]
    productsSearchOutcome(view, 'cafe')
    expect(view.rows).toEqual(rows)
  })
})
