/**
 * The product options of the stock entry form, in order: the preselected product, then the
 * products of the latest entries, then the rest by name.
 */

import { byFoldedName } from '../components/selectorSearch'

/** How many distinct recent products come before the alphabetical rest. */
const RECENT_LIMIT = 3

type Offered = { id: number; name: string }

/**
 * Orders `offeredProducts` for the form. The preselected product goes first (only if offered; it
 * does not count against the limit), then up to three distinct products of `entries` that are
 * offered, then every other offered product by `byFoldedName`. Each product appears once, and a
 * product that is not offered (an archived one) never appears. Entries are taken in the order they
 * arrive, as newest first, which is the order GET /stock gives today.
 */
export function productOptionsInOrder<P extends Offered>(
  entries: readonly { readonly product_id: number }[],
  offeredProducts: readonly P[],
  preselectedId?: number,
): P[] {
  const offered = new Map(offeredProducts.map((product) => [product.id, product]))
  const chosen = new Set<number>()
  const ordered: P[] = []
  const take = (id: number): void => {
    const product = offered.get(id)
    if (product === undefined || chosen.has(id)) return
    chosen.add(id)
    ordered.push(product)
  }
  if (preselectedId !== undefined) take(preselectedId)
  let recents = 0
  for (const { product_id: id } of entries) {
    if (recents === RECENT_LIMIT) break
    if (!offered.has(id) || chosen.has(id)) continue
    take(id)
    recents += 1
  }
  const rest = [...offered.values()].filter((product) => !chosen.has(product.id)).sort(byFoldedName)
  return [...ordered, ...rest]
}
