/**
 * The computer register's Products rows, as pure functions: `pricedRows` prices every listed
 * Product at the quantity a click on it would give (`sale-in-progress.md`), and `visibleRows`
 * filters and orders what it returned. Every figure comes from `newSalePricing.ts`; no money is
 * computed here and no quantity or step is named here: the quantity is whatever `saleDraftReducer`
 * gives a Product added. While the Customer type is unknown (`'pending'`) nothing is priced.
 */

import type { VarietyStock, Status } from '../api/stock'
import { byFoldedName, matchesQuery } from '../components/selectorSearch'
import type { Variety } from '../screens/Variedades'
import { pricedLineOf } from './newSalePricing'
import type { PricedSaleLine, PricingSettings } from './pricing'
import { type DraftState, saleDraftReducer } from './saleDraft'

export interface ProductRow {
  id: number
  name: string
  /** `null` when the stock view has no row for the Product: never a 0 or an invented status. */
  stock: { quantity: number; status: Status } | null
  /** `null` means No price; `'pending'` means the Customer type is not known yet (pending or failed),
   * so the Product has no price to show or to add. */
  pricing: PricedSaleLine['pricing'] | 'pending'
}

/** True only when the row has a price: a No price row and a pending row can neither be added nor shown with a figure. */
export function isAddable(row: ProductRow): boolean {
  return row.pricing !== null && row.pricing !== 'pending'
}

/** One row per Product that is not archived. A data fault in a Product (a malformed bulk minimum)
 * propagates: it is never turned into No price. */
export function pricedRows(input: {
  products: readonly Variety[]
  stock: readonly VarietyStock[]
  draft: DraftState
  customerTypeId: number | null | 'pending'
  pricingSettings: PricingSettings
}): ProductRow[] {
  const { products, stock, draft, customerTypeId, pricingSettings } = input
  const stockByProduct = new Map(stock.map((row) => [row.product_id, row]))
  const rows: ProductRow[] = []
  for (const product of products) {
    if (product.archived) continue
    const productId = product.id
    const stocked = stockByProduct.get(productId)
    const stockOfRow = stocked === undefined ? null : { quantity: stocked.quantity, status: stocked.status }
    if (customerTypeId === 'pending') {
      // The Customer type is not known: no price is computed, so none can be shown or added.
      rows.push({ id: productId, name: product.name, stock: stockOfRow, pricing: 'pending' })
      continue
    }
    const added = saleDraftReducer(draft, { type: 'productAdded', productId })
    const line = added.lines.find((candidate) => candidate.productId === productId)
    // `productAdded` always leaves the Product's line in the draft.
    if (line === undefined) throw new Error('productAdded left no line for the product')
    // The only pricing call is `newSalePricing.ts`'s: this module only shapes rows from its answer.
    const priced = pricedLineOf({ line, product, customerTypeId, pricingSettings })
    rows.push({ id: productId, name: product.name, stock: stockOfRow, pricing: priced.pricing })
  }
  return rows
}

/** The rows whose name matches `query`, in the order of New sale's search results. */
export function visibleRows(priced: readonly ProductRow[], query: string): ProductRow[] {
  return priced.filter((row) => matchesQuery(row.name, query)).sort(byFoldedName)
}
