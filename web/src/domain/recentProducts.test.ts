/** productOptionsInOrder: preselected first, then up to three recent offered products, then by name. */

import { expect, test } from 'vitest'
import { productOptionsInOrder } from './recentProducts'

const OFFERED = [
  { id: 1, name: 'Zanahoria' },
  { id: 2, name: 'Ají' },
  { id: 3, name: 'Berro' },
  { id: 4, name: 'Cebolla' },
  { id: 5, name: 'Durazno' },
]

/** Entries as GET /stock gives them: only the product matters. */
function entriesOf(...ids: number[]): { product_id: number }[] {
  return ids.map((product_id) => ({ product_id }))
}

function idsOf(...args: Parameters<typeof productOptionsInOrder>): number[] {
  return productOptionsInOrder(...args).map((product) => product.id)
}

test('the recent products come first, in the order the entries arrive, then the rest by name', () => {
  expect(idsOf(entriesOf(5, 1), OFFERED)).toEqual([5, 1, 2, 3, 4])
})

test('a product that came in twice is listed once', () => {
  expect(idsOf(entriesOf(5, 5, 1, 5, 1), OFFERED)).toEqual([5, 1, 2, 3, 4])
})

test('at most three recents, then the rest by name', () => {
  expect(idsOf(entriesOf(5, 4, 3, 2, 1), OFFERED)).toEqual([5, 4, 3, 2, 1])
  expect(idsOf(entriesOf(1, 3, 5, 4, 2), OFFERED)).toEqual([1, 3, 5, 2, 4])
})

test('products that are not offered (archived) are skipped and do not use a recent slot', () => {
  const archived = 99
  expect(idsOf(entriesOf(archived, 5, archived, 4, 3, 2), OFFERED)).toEqual([5, 4, 3, 2, 1])
})

test('the preselected product goes first and does not count against the three', () => {
  expect(idsOf(entriesOf(5, 4, 3), OFFERED, 1)).toEqual([1, 5, 4, 3, 2])
})

test('a preselected product that is also a recent appears once, at the front', () => {
  expect(idsOf(entriesOf(5, 4, 3, 2), OFFERED, 4)).toEqual([4, 5, 3, 2, 1])
})

test('an archived preselected product is dropped', () => {
  const archived = 99
  expect(idsOf(entriesOf(5), OFFERED, archived)).toEqual([5, 2, 3, 4, 1])
})

test('a name tie is ordered by the name as typed, then by id', () => {
  const offered = [
    { id: 7, name: 'arbol' },
    { id: 3, name: 'Árbol' },
    { id: 9, name: 'arbol' },
    { id: 5, name: 'Arbol' },
  ]
  expect(idsOf([], offered)).toEqual([5, 7, 9, 3])
})

test('the preselected product alone when it is the only one offered', () => {
  const only = [{ id: 3, name: 'Berro' }]
  expect(idsOf(entriesOf(3, 3), only, 3)).toEqual([3])
})

test('nothing offered gives nothing, whatever the entries and the preselection', () => {
  expect(productOptionsInOrder(entriesOf(1, 2), [], 1)).toEqual([])
})

test('the inputs are left as they were', () => {
  const offered = [...OFFERED]
  productOptionsInOrder(entriesOf(5, 1), offered, 2)
  expect(offered).toEqual(OFFERED)
})
