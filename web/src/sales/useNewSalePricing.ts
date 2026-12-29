/**
 * New sale's price source, called once by whoever hosts the Sheet (`NewSaleSheetHost`, and the Sheet's
 * test harness): it reads (`useNewSaleReads`), runs `pricedSaleOf` once per render in a `useMemo`, lists
 * the lines' known problems (`lineProblemsOf`), and keeps each product's last-known name and the last
 * Products answer. It never calls `priceSale`.
 *
 * The names map (product id to name) only grows: it is merged while rendering from each new Products
 * answer, compared by the identity of the previous answer kept in state, so a product archived mid-sale
 * (absent from the new date's answer) keeps the name its line was added under. No ref, no effect, no
 * query-cache read. `nameOf` is safe only while every draft line comes from a listed product.
 */

import { useCallback, useMemo, useState } from 'react'
import { useMoney } from '../format/moneyContext'
import type { Variety } from '../screens/Variedades'
import { type LineProblem, lineProblemsOf, type LineRead, type NewSalePricing, pricedSaleOf } from './newSalePricing'
import { type CustomerView, customerTypeIdOf, effectiveCustomerOf } from './newSaleView'
import { productUnitOf } from './pricing'
import type { DraftState } from './saleDraft'
import { readLinesOf } from './saleLines'
import { type NewSaleReads, useNewSaleReads } from './useNewSaleReads'

type Names = ReadonlyMap<number, string>

/** `lines` read in the Unit each one's Product has in `products`. */
function lineReadOf(lines: DraftState['lines'], products: readonly Variety[]): LineRead {
  const byId = new Map(products.map((product) => [product.id, product]))
  return readLinesOf(lines, (id) => productUnitOf(byId.get(id)))
}

/** `names` with each product of `products` set to its newest name; `names` itself when nothing is added or renamed. */
function mergedNames(names: Names, products: readonly Variety[]): Names {
  const changed = products.filter((product) => names.get(product.id) !== product.name)
  if (changed.length === 0) return names
  const next = new Map(names)
  for (const product of changed) next.set(product.id, product.name)
  return next
}

export interface NewSalePriceSource {
  reads: NewSaleReads
  /** The Customer as pricing saw it, after the Customer types switch: what the Sheet and Collect must show. */
  customer: CustomerView
  pricing: NewSalePricing
  /** The one read of the draft's lines, in the Unit of each Product: `null` while the products are not
   * loaded, and then nothing is refused. Save, Collect, the body and the view read their lines from here. */
  lineRead: LineRead | null
  /** The known problems of the draft's lines, in draft order (`lineProblemsOf`): a refused quantity judged
   * from the last-known Products, a missing price or a gone Product only from the sale's date's. */
  lineProblems: readonly LineProblem[]
  /** The last-known name of a product; throws for an id no answer has listed (a data fault). */
  nameOf: (id: number) => string
}

export function useNewSalePricing({
  state,
  customer: view,
}: {
  state: Pick<DraftState, 'date' | 'openedOn' | 'lines' | 'shipping'>
  customer: CustomerView
}): NewSalePriceSource {
  const reads = useNewSaleReads({ date: state.date, openedOn: state.openedOn })
  const { format } = useMoney()
  const { status, products, dateProducts, settings, mostSoldIds } = reads
  const customer = effectiveCustomerOf(view, settings === null ? null : settings.vip)
  const customerTypeId = customerTypeIdOf(customer)
  const { lines, shipping } = state
  const lineRead = useMemo(() => (products === null ? null : lineReadOf(lines, products)), [lines, products])
  const pricing = useMemo(
    () =>
      pricedSaleOf({
        status,
        products,
        settings,
        mostSoldIds,
        customerTypeId,
        lineRead,
        shipping,
        format,
        draftIds: lines.map((line) => line.productId),
      }),
    [status, products, settings, mostSoldIds, customerTypeId, lineRead, shipping, format, lines],
  )

  const [known, setKnown] = useState<{ from: readonly Variety[] | null; names: Names }>({
    from: null,
    names: new Map(),
  })
  let names = known.names
  if (products !== null && products !== known.from) {
    names = mergedNames(known.names, products)
    setKnown({ from: products, names })
  }
  const nameOf = useCallback(
    (id: number): string => {
      const name = names.get(id)
      if (name === undefined) throw new Error('no name for product')
      return name
    },
    [names],
  )

  // A failed date change leaves `products` null: a quantity is still judged from the last answer.
  const lastProducts = known.from
  const lineProblems = useMemo(() => {
    const lastRead = lineRead ?? (lastProducts === null ? null : lineReadOf(lines, lastProducts))
    return lineProblemsOf({ lines, lineRead: lastRead, dateProducts })
  }, [lines, lineRead, lastProducts, dateProducts])

  return { reads, customer, pricing, lineRead, lineProblems, nameOf }
}
