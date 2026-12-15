/**
 * The Unit-aware reader for New sale's lines: a line's quantity text, read in the Unit of its Product,
 * becomes a `PricedLine` or a `RefusedLine`. A text is parsed and refused only here, through
 * `parseQuantityInput` and `quantityRefusal`; a line whose Unit is unknown is refused, never given a
 * default Unit. `readLinesOf` is the only place the `PricedLine` brand is put on a value. No money and
 * no sum of quantities is computed here: the Bulk basis is `pricing.bulkBasis`'s.
 */

import { stepQuantity } from '../domain/stepQuantity'
import { QUANTITY_CEILING_HUNDREDTHS } from '../domain/stockUnit'
import type { Unit } from '../domain/units'
import { SALES_TEXT } from '../copy/sales'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import { instanceText } from '../i18n/instanceText'
import type { MoneyFormat } from '../format/money'
import { parseMoneyInput } from '../format/parse'
import { formatQuantityFigure, parseQuantityInput } from '../format/quantity'
import { bulkBasis, type BulkBasisLine, type PriceQuote, type SaleLineInput } from './pricing'

/** No quantity exceeds this: the last one below the parser's ceiling (13 whole digits and two decimals).
 * Kept for `saleDraft.isQuantityHundredths`; the switch part deletes both. */
export const MAX_QUANTITY_HUNDREDTHS = QUANTITY_CEILING_HUNDREDTHS - 1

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

/** The one rule for a Special price: finite, above 0, and still a safe integer when rounded. Defined
 * here so this module imports nothing from `saleDraft.ts`, which re-exports it. */
export function isSpecialPrice(n: number): boolean {
  return Number.isFinite(n) && n > 0 && Number.isSafeInteger(Math.round(n))
}

/** A line's quantity text in `unit`: a null Unit means the Product is no longer offered and is refused
 * with `sales:newSale.lineProductGone`, never given a default Unit; the parse is refused by
 * `quantityRefusal` (floor `positive`). A quantity too large is the parser's `too_large`, so there is no
 * size check of its own. Never rounds. */
export function lineQuantityOf(line: { quantityText: string }, unit: Unit | null): LineQuantity {
  if (unit === null) return { ok: false, refusal: instanceText('sales:newSale.lineProductGone') }
  const parse = parseQuantityInput(line.quantityText, unit)
  const refusal = quantityRefusal(parse, unit, 'positive')
  if (refusal !== null) return { ok: false, refusal }
  // `quantityRefusal` accepts only a value, so this narrows the type and never refuses.
  if (parse.kind !== 'value') return { ok: false, refusal: SALES_TEXT.lineQuantityInvalid }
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

declare const lineEditBrand: unique symbol

/** What the line detail confirmed, in its Unit: only `lineEditOf` builds one, so a screen cannot hand
 * the reducer values nobody checked. The live version: the switch part deletes the two-argument
 * `saleDraft.LineEdit`. */
export interface LineEdit {
  readonly [lineEditBrand]: true
  readonly quantityText: string
  readonly gift: boolean
  readonly specialPrice: number | null
}

export type LineEditRefusal = { kind: 'quantity'; text: string } | { kind: 'giftWithSpecial' } | { kind: 'specialZero' }

type GiftAndSpecial = { ok: true; specialPrice: number | null } | { ok: false; refusal: LineEditRefusal }

/** The Gift and Special price part of an edit, shared by `lineEditOf` and `lineEditChanged`: a Gift with
 * any Special price text (judged on the text, before its value is read) is `giftWithSpecial`; a Special
 * price that is not money or not above 0 is `specialZero`; a blank text is no Special price. */
function giftAndSpecialOf(
  buffer: { gift: boolean; specialText: string },
  format: MoneyFormat,
): GiftAndSpecial {
  if (buffer.specialText.trim() === '') return { ok: true, specialPrice: null }
  if (buffer.gift) return { ok: false, refusal: { kind: 'giftWithSpecial' } }
  const parsed = parseMoneyInput(buffer.specialText, format)
  if (!parsed.ok || !isSpecialPrice(parsed.value)) return { ok: false, refusal: { kind: 'specialZero' } }
  return { ok: true, specialPrice: parsed.value }
}

/** What the line detail holds as typed, read in `unit`, turned into an edit or the first refusal, in
 * this order: quantity (the text `lineQuantityOf` gives); Gift with a Special price text; a Special price
 * that is not money or not above 0. The live version: the switch part deletes the two-argument
 * `saleDraft.lineEditOf`. */
export function lineEditOf(
  buffer: { quantityText: string; gift: boolean; specialText: string },
  unit: Unit | null,
  format: MoneyFormat,
): { ok: true; edit: LineEdit } | { ok: false; refusal: LineEditRefusal } {
  const quantity = lineQuantityOf(buffer, unit)
  if (!quantity.ok) return { ok: false, refusal: { kind: 'quantity', text: quantity.refusal } }
  const rest = giftAndSpecialOf(buffer, format)
  if (!rest.ok) return rest
  const edit = { quantityText: buffer.quantityText, gift: buffer.gift, specialPrice: rest.specialPrice } as LineEdit
  return { ok: true, edit }
}

/** Whether the buffer differs from the line. A refused buffer counts as changed; quantities are compared
 * by parsed value (1,5 and 1,50 on kilogram are equal). With a null Unit the quantity text is compared
 * exactly as typed and never parsed, and with the same text the Gift and the Special price decide. The
 * live version: the switch part deletes the two-argument `saleDraft.lineEditChanged`. */
export function lineEditChanged(
  line: { quantityText: string; gift: boolean; specialPrice: number | null },
  buffer: { quantityText: string; gift: boolean; specialText: string },
  unit: Unit | null,
  format: MoneyFormat,
): boolean {
  if (unit === null) {
    if (buffer.quantityText !== line.quantityText) return true
    const rest = giftAndSpecialOf(buffer, format)
    return !rest.ok || buffer.gift !== line.gift || rest.specialPrice !== line.specialPrice
  }
  const result = lineEditOf(buffer, unit, format)
  if (!result.ok) return true
  const own = lineQuantityOf(line, unit)
  const typed = lineQuantityOf(result.edit, unit)
  if (!own.ok || !typed.ok) return true
  return (
    typed.quantityHundredths !== own.quantityHundredths ||
    result.edit.gift !== line.gift ||
    result.edit.specialPrice !== line.specialPrice
  )
}

/** The text a − or + would give, or `null` when that step is not allowed. Both are `null` when
 * `lineQuantityOf` refuses (a null Unit, empty text, 0). A step is one whole unit, keeps the typed
 * decimals and is written by `formatQuantityFigure`. */
export function lineStepOf(text: string, unit: Unit | null): { up: string | null; down: string | null } {
  if (unit === null || !lineQuantityOf({ quantityText: text }, unit).ok) return { up: null, down: null }
  const step = stepQuantity(parseQuantityInput(text, unit), 'positive')
  return {
    up: step.up === null ? null : formatQuantityFigure(step.up),
    down: step.down === null ? null : formatQuantityFigure(step.down),
  }
}
