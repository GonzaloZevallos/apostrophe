/**
 * What the phone Products bodies draw after the data is shown: the one place that decides between
 * nothing, the empty Business, no match and the rows. `CatalogBody` and `StockBody` call it and only
 * map the result to elements; neither filters rows itself. The match is `matchesQuery`, the Selector's
 * own, so no second matcher exists. The rows are read untouched and keep their order.
 */

import { matchesQuery } from '../../components/selectorSearch'
import type { ProductsView } from './ProductsBody'
import { showsData } from './showsData'

export type ProductsSearchOutcome =
  { kind: 'hidden' } | { kind: 'empty' } | { kind: 'noMatch' } | { kind: 'rows'; rows: ProductsView['rows'] }

/** In order: held or failed data is hidden, no Products is empty (whatever was typed), no match, then the rows. */
export function productsSearchOutcome(view: ProductsView, text: string): ProductsSearchOutcome {
  if (!showsData(view)) return { kind: 'hidden' }
  if (view.rows.length === 0) return { kind: 'empty' }
  const rows = view.rows.filter((entry) => matchesQuery(entry.variety.name, text))
  return rows.length === 0 ? { kind: 'noMatch' } : { kind: 'rows', rows }
}
