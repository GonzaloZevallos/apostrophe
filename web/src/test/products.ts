/**
 * A products-read row for tests: the front `Variety` with every field filled, so a fake that stands
 * for `GET /api/products` is built here and the compiler finds one that lacks `unit`.
 */

import type { Variety } from '../screens/Variedades'

export function aProduct(overrides: Partial<Variety> = {}): Variety {
  return {
    id: 1,
    name: 'Product',
    archived: false,
    current_price: null,
    unit: 'gram',
    photo_version: null,
    ...overrides,
  }
}
