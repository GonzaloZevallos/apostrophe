/**
 * The Products rows, as pure functions: `pricedRows` prices every listed Product with the whole Sale's
 * Bulk basis (`sale-in-progress.md`), and `visibleRows` filters and orders what it returned. Every price
 * comes from the one line read (`LineRead`): a Product in the Sale shows its line's price, from one
 * `pricedDraftLines` pass over `lineRead.priced`; a Product whose line the read refused shows No price and
 * adds nothing to the basis; every other Product shows `rowPrices` (one step on top of the basis of the
 * priced lines), one call for all of them. No money is computed here, no step is named here and no row
 * makes a pricing or a reducer call of its own. While the Customer type is unknown (`'pending'`) nothing
 * is priced, but a refused line is No price all the same.
 */

import type { VarietyStock, Status } from '../api/stock'
import { byFoldedName, matchesQuery } from '../components/selectorSearch'
import type { Variety } from '../screens/Variedades'
import { type LineRead, pricedDraftLines } from './newSalePricing'
import { type PricedSaleLine, type PricingSettings, pricedWithType, priceLinesInputOf, rowPrices } from './pricing'
import { saleLineInputsOf } from './saleLines'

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

/** One row per Product in the Sale (the ids of `lineRead.priced`, then those of `lineRead.refused`; the name
 * is `nameOf`'s, the last one known, and the stock `null` when the stock view has no row), then one per
 * listed Product that is not archived and not in the Sale. The Sale's ids come only from `lineRead`.
 * A refused line has `pricing` `null` (No price), whatever the Customer type. A data fault in a Product
 * (a malformed bulk minimum) propagates: it is never turned into No price. */
export function pricedRows(input: {
  products: readonly Variety[]
  stock: readonly VarietyStock[]
  lineRead: LineRead
  nameOf: (id: number) => string
  customerTypeId: number | null | 'pending'
  pricingSettings: PricingSettings
}): ProductRow[] {
  const { products, stock, lineRead, nameOf, customerTypeId, pricingSettings } = input
  const stockByProduct = new Map(stock.map((row) => [row.product_id, row]))
  const listed = products.filter((product) => !product.archived)
  const refusedIds = new Set(lineRead.refused.map((line) => line.productId))
  const inDraftIds = [...lineRead.priced.map((line) => line.productId), ...refusedIds]
  const inDraft = new Set(inDraftIds)
  const outside = listed.filter((product) => !inDraft.has(product.id))
  // While the Customer type is unknown no price is computed, so none can be shown or added.
  const priced =
    customerTypeId === 'pending'
      ? null
      : {
          lines: pricedDraftLines({ lines: lineRead.priced, products, customerTypeId, pricingSettings }),
          rows: rowPrices({
            lines: priceLinesInputOf(saleLineInputsOf(lineRead.priced)),
            productIds: outside.map((product) => product.id),
            products,
            customerTypeId,
            pricingSettings,
          }),
          customerTypeId,
        }
  const rowOf = (id: number, name: string, pricing: ProductRow['pricing']): ProductRow => {
    const stocked = stockByProduct.get(id)
    return { id, name, stock: stocked === undefined ? null : { quantity: stocked.quantity, status: stocked.status }, pricing }
  }
  const draftRows = inDraftIds.map((id) => rowOf(id, nameOf(id), pricingOfLine(id, refusedIds, priced)))
  const otherRows = outside.map((product) =>
    rowOf(product.id, product.name, priced === null ? 'pending' : pricedWithType(priced.rows.get(product.id) ?? null, priced.customerTypeId)),
  )
  return [...draftRows, ...otherRows]
}

function pricingOfLine(
  productId: number,
  refusedIds: ReadonlySet<number>,
  priced: { lines: ReadonlyMap<string, PricedSaleLine> } | null,
): ProductRow['pricing'] {
  // A refused line has no price whatever the Customer type: its reason is shown, never a Loading mark.
  if (refusedIds.has(productId)) return null
  if (priced === null) return 'pending'
  const line = priced.lines.get(String(productId))
  // `pricedDraftLines` answers every priced line; a missing answer is a fault, never No price.
  if (line === undefined) throw new Error('pricing left no answer for a draft line')
  return line.pricing
}

/** The rows whose name matches `query`, in the order of New sale's search results. */
export function visibleRows(priced: readonly ProductRow[], query: string): ProductRow[] {
  return priced.filter((row) => matchesQuery(row.name, query)).sort(byFoldedName)
}
