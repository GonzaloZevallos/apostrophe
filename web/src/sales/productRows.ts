/**
 * The Products rows, as pure functions: `pricedRows` prices every listed Product with the whole Sale's
 * Bulk basis (`sale-in-progress.md`), and `visibleRows` filters and orders what it returned. A Product in
 * the Sale shows its line's price, from one `pricedDraftLines` pass over the draft; every other Product
 * shows `rowPrices` (one step on top of the Sale's basis), one call for all of them. No money is computed
 * here, no step is named here and no row makes a pricing or a reducer call of its own. While the Customer
 * type is unknown (`'pending'`) nothing is priced.
 */

import type { VarietyStock, Status } from '../api/stock'
import { byFoldedName, matchesQuery } from '../components/selectorSearch'
import type { Variety } from '../screens/Variedades'
import { pricedDraftLines } from './newSalePricing'
import { type LinePricing, type PricedSaleLine, type PricingSettings, pricedWithType, priceLinesInputOf, rowPrices } from './pricing'
import { type DraftState, saleLineInputsOf } from './saleDraft'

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
  const listed = products.filter((product) => !product.archived)
  // While the Customer type is unknown no price is computed, so none can be shown or added.
  const priced =
    customerTypeId === 'pending'
      ? null
      : {
          lines: pricedDraftLines({ lines: draft.lines, products, customerTypeId, pricingSettings }),
          rows: rowPrices({
            lines: priceLinesInputOf(saleLineInputsOf(draft.lines)),
            productIds: listed.map((product) => product.id),
            products,
            customerTypeId,
            pricingSettings,
          }),
          inDraft: new Set(draft.lines.map((line) => line.productId)),
          customerTypeId,
        }
  return listed.map((product) => {
    const stocked = stockByProduct.get(product.id)
    const stockOfRow = stocked === undefined ? null : { quantity: stocked.quantity, status: stocked.status }
    return { id: product.id, name: product.name, stock: stockOfRow, pricing: pricingOfRow(product.id, priced) }
  })
}

function pricingOfRow(
  productId: number,
  priced: {
    lines: ReadonlyMap<string, PricedSaleLine>
    rows: ReadonlyMap<number, LinePricing | null>
    inDraft: ReadonlySet<number>
    customerTypeId: number | null
  } | null,
): ProductRow['pricing'] {
  if (priced === null) return 'pending'
  if (priced.inDraft.has(productId)) {
    const line = priced.lines.get(String(productId))
    // `pricedDraftLines` answers every line of the draft; a missing answer is a fault, never No price.
    if (line === undefined) throw new Error('pricing left no answer for a draft line')
    return line.pricing
  }
  return pricedWithType(priced.rows.get(productId) ?? null, priced.customerTypeId)
}

/** The rows whose name matches `query`, in the order of New sale's search results. */
export function visibleRows(priced: readonly ProductRow[], query: string): ProductRow[] {
  return priced.filter((row) => matchesQuery(row.name, query)).sort(byFoldedName)
}
