/**
 * The Unit-aware reader for New sale's lines: a line's quantity text, read in the Unit of its Product,
 * becomes a `PricedLine` or a `RefusedLine`. A text is parsed and refused only here, through
 * `parseQuantityInput` and `quantityRefusal`; a line whose Unit is unknown is refused, never given a
 * default Unit. `readLinesOf` is the only place the `PricedLine` brand is put on a value. No money and
 * no sum of quantities is computed here: the Bulk basis is `pricing.bulkBasis`'s.
 */

import type { Unit } from '../domain/units'
import { SALES_TEXT } from '../copy/sales'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import { parseQuantityInput } from '../format/quantity'
import { bulkBasis, type BulkBasisLine, type PriceQuote, type SaleLineInput } from './pricing'

/** No quantity exceeds this: 13 whole digits and two decimals, so it is checked on the digit
 * string before any number is built. */
export const MAX_QUANTITY_HUNDREDTHS = 999_999_999_999_999

declare const pricedLineBrand: unique symbol

/** A line whose quantity was read in its Unit and accepted: only `readLinesOf` builds one. */
export interface PricedLine {
  readonly [pricedLineBrand]: true
  readonly productId: number
  readonly quantityHundredths: number
  readonly gift: boolean
  readonly specialPrice: number | null
}

/** A line whose quantity was refused: the Product and the text to show. */
export interface RefusedLine {
  readonly productId: number
  readonly refusal: string
}

/** What `readLinesOf` reads of a line, as typed. */
export interface SaleLineText {
  productId: number
  quantityText: string
  gift: boolean
  specialPrice: number | null
}

export type LineQuantity = { ok: true; quantityHundredths: number } | { ok: false; refusal: string }

/** A line's quantity text in `unit`: a null Unit is refused; the parse is refused by `quantityRefusal`
 * (floor `positive`); a value past `MAX_QUANTITY_HUNDREDTHS` is refused with the line-quantity copy.
 * Never rounds. */
export function lineQuantityOf(line: { quantityText: string }, unit: Unit | null): LineQuantity {
  if (unit === null) return { ok: false, refusal: SALES_TEXT.lineQuantityInvalid }
  const parse = parseQuantityInput(line.quantityText, unit)
  const refusal = quantityRefusal(parse, unit, 'positive')
  if (refusal !== null) return { ok: false, refusal }
  // `quantityRefusal` accepts only a value, so the second test narrows the type and never refuses.
  if (parse.kind !== 'value' || parse.value > MAX_QUANTITY_HUNDREDTHS) return { ok: false, refusal: SALES_TEXT.lineQuantityInvalid }
  return { ok: true, quantityHundredths: parse.value }
}

/** Every line read in the Unit `unitOf` gives its Product, in line order: the accepted ones as
 * `PricedLine`, the refused ones as `RefusedLine`. The only place the brand is applied. */
export function readLinesOf(
  lines: readonly SaleLineText[],
  unitOf: (productId: number) => Unit | null,
): { priced: readonly PricedLine[]; refused: readonly RefusedLine[] } {
  const priced: PricedLine[] = []
  const refused: RefusedLine[] = []
  for (const line of lines) {
    const read = lineQuantityOf(line, unitOf(line.productId))
    if (!read.ok) {
      refused.push({ productId: line.productId, refusal: read.refusal })
      continue
    }
    priced.push({
      productId: line.productId,
      quantityHundredths: read.quantityHundredths,
      gift: line.gift,
      specialPrice: line.specialPrice,
    } as PricedLine)
  }
  return { priced, refused }
}

/** The priced lines as `pricing.ts` takes them. The id is the Product's, as the draft's line has it,
 * never the line's position, so it stays put when a line before it is refused. */
export function saleLineInputsOf(priced: readonly PricedLine[]): SaleLineInput[] {
  return priced.map((line) => ({
    id: String(line.productId),
    productId: line.productId,
    gramsHundredths: line.quantityHundredths,
    gift: line.gift,
    specialPrice: line.specialPrice,
  }))
}

/** The Bulk basis of the priced lines: each as a `BulkBasisLine` with its quote, summed by
 * `pricing.bulkBasis` and nowhere here. */
export function bulkBasisOf(priced: readonly PricedLine[], quoteOf: (productId: number) => PriceQuote | null): number {
  const lines: BulkBasisLine[] = priced.map((line) => ({
    gift: line.gift,
    specialPrice: line.specialPrice,
    quote: quoteOf(line.productId),
    gramsHundredths: line.quantityHundredths,
  }))
  return bulkBasis(lines)
}
