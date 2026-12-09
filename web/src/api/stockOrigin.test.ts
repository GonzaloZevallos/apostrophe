/**
 * The domain keeps its own `StockOrigin` because nothing under `domain/` imports from `api/`;
 * this test lives on the api side so it can hold the two unions equal, in both directions.
 */

import { expect, test } from 'vitest'
import type { StockOrigin } from '../domain/stepQuantity'
import type { Origin } from './stock'

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

test('the domain StockOrigin and the API Origin are the same union', () => {
  const same: Equal<StockOrigin, Origin> = true
  expect(same).toBe(true)
})
