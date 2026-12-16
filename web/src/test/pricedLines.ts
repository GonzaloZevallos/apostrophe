/**
 * The priced lines of a test: `readLinesOf` with one Unit for every line, which throws if any line is
 * refused, so a test never reads a refusal as a quantity. The only non-test caller of `pricedLinesOf`.
 */

import type { Unit } from '../domain/units'
import type { LineRead } from '../sales/newSalePricing'
import type { DraftLine } from '../sales/saleDraft'
import { readLinesOf, type PricedLine, type SaleLineText } from '../sales/saleLines'

export function pricedLinesOf(lines: readonly SaleLineText[], unit: Unit): readonly PricedLine[] {
  const { priced, refused } = readLinesOf(lines, () => unit)
  const first = refused[0]
  if (first !== undefined) throw new Error(`pricedLinesOf: product ${first.productId} refused: ${first.refusal}`)
  return priced
}

/** The draft's lines as the one read gives them (`useNewSalePricing`'s `lineRead`), each read in the Unit
 * `unitOf` gives its Product (gram by default): a refused line shows up in `refused`, as in the hook. */
export function lineReadOf(
  lines: readonly DraftLine[],
  unitOf: (productId: number) => Unit | null = () => 'gram',
): LineRead {
  return readLinesOf(lines, unitOf)
}
