/**
 * New sale's one price result: `pricedSaleOf` makes the single `priceSale` call for the sale, and
 * everything that shows a figure for New sale's Sale (the Product list now, the sale bar and Collect
 * later) reads that result.
 *
 * Shipping reaches only the totals (`priceSale` prices each line without it), so `sale.lines` is the
 * same for any shipping text. `complete` is the sale only when it can be saved as typed: shipping blank
 * (priced as 0) or parsed, and every line priced.
 */

import type { MoneyFormat } from '../format/money'
import type { Variety } from '../screens/Variedades'
import type { PricedSale, PricedSaleLine, PricingSettings } from './pricing'
import { priceLines, priceLinesInputOf, priceSale, productUnitOf, quoteOf, typeIndependentLines } from './pricing'
import { type PricedLine, type readLinesOf, type SaleLineText, saleLineInputsOf } from './saleLines'
import { isBlankShipping, parseShipping, shippingRefusalOf } from './shipping'
import type { NewSaleReads } from './useNewSaleReads'

/** Private to this module, and never exported: a type-only brand that only `pricedSaleOf` can put on a sale. */
declare const complete: unique symbol

/** A priced sale whose shipping was blank or parsed and whose every line has a price. */
export type CompleteSale = PricedSale & { readonly [complete]: true }

/** The one read of the draft's lines (`useNewSalePricing`): the lines read in their Unit, and the refused ones. */
export type LineRead = ReturnType<typeof readLinesOf>

/** A sale that can be saved as typed, with the very `PricedLine`s it was priced from: the Save body and
 * Collect's body are built from `lines`, and `sale.lines` is priced from the same ones. */
export interface CompletePricing {
  sale: CompleteSale
  lines: readonly PricedLine[]
}

export type NewSalePricing =
  | { kind: 'notReady' }
  | {
      kind: 'priced'
      /** Priced from `lineRead.priced` only: a refused line is not in it. */
      sale: PricedSale
      /** The only gate for Save and Collect: `null` while any line is refused or has no price, or the shipping is unreadable. */
      complete: CompletePricing | null
      /** The product ids of the refused lines, then those of the priced lines with no price (`pricing` null). */
      unpricedIds: readonly number[]
    }
  /** Every read is in but the Customer's type: no total, nothing to save. `fixed` holds the lines the type
   * cannot change (a Gift or a Special price), by product id; every other line has no price yet. `unpricedIds`
   * is as in `priced`: the type moves a price, never whether the date has one. */
  | { kind: 'typePending'; fixed: ReadonlyMap<number, PricedSaleLine>; unpricedIds: readonly number[] }

type Reads = Pick<NewSaleReads, 'status' | 'products' | 'settings' | 'mostSoldIds'>

/** `customerTypeId` is the sale's Customer type id, `null` for none, or `'pending'` while the Customer is in flight. */
export interface NewSaleInputs extends Reads {
  customerTypeId: number | null | 'pending'
}

/** The one condition under which a figure is priced: every read is in for the sale's date and the
 * Customer is known. `pending` stands for the marks, whatever the status was. */
export function newSaleReady(
  reads: NewSaleInputs,
): reads is NewSaleInputs & {
  status: 'ready'
  products: NonNullable<NewSaleInputs['products']>
  settings: NonNullable<NewSaleInputs['settings']>
  mostSoldIds: NonNullable<NewSaleInputs['mostSoldIds']>
  customerTypeId: number | null
} {
  const { status, products, settings, mostSoldIds, customerTypeId } = reads
  return (
    status === 'ready' &&
    products !== null &&
    settings !== null &&
    mostSoldIds !== null &&
    customerTypeId !== 'pending'
  )
}

/** The product ids of the refused lines and of the lines with no price, in draft order when the caller gave
 * it (else refused first). */
function unpricedIdsOf(
  lineRead: LineRead,
  lines: readonly { id: string; pricing: unknown }[],
  draftIds: readonly number[] | undefined,
): number[] {
  const ids = [
    ...lineRead.refused.map((line) => line.productId),
    ...lines.filter((line) => line.pricing === null).map((line) => Number(line.id)),
  ]
  return draftIds === undefined ? ids : ids.sort((a, b) => draftIds.indexOf(a) - draftIds.indexOf(b))
}

/** The `typePending` result when every read is in and only the Customer's type is pending, else `null`. It
 * prices just the type-independent lines (`typeIndependentLines`), with no type: a Gift or a Special price
 * is outside the Bulk basis and never reads a quote, so those prices are exact. `priceLines` over all the
 * lines is read only for which of them have no price, never for a figure. */
function typePendingOf(
  input: NewSaleInputs & { lineRead: LineRead | null; draftIds?: readonly number[] },
): NewSalePricing | null {
  const { status, products, settings, mostSoldIds, customerTypeId, lineRead } = input
  if (
    lineRead === null ||
    status !== 'ready' ||
    products === null ||
    settings === null ||
    mostSoldIds === null ||
    customerTypeId !== 'pending'
  ) {
    return null
  }
  const inputs = saleLineInputsOf(lineRead.priced)
  const sale = priceSale({
    lines: typeIndependentLines(inputs),
    customerTypeId: null,
    pricingSettings: settings,
    products,
    shippingCharged: 0,
  })
  const productIdOf = new Map(inputs.map((line) => [line.id, line.productId]))
  const fixed = new Map<number, PricedSaleLine>()
  for (const line of sale.lines) {
    const productId = productIdOf.get(line.id)
    if (productId !== undefined) fixed.set(productId, line)
  }
  const lines = priceLines({ lines: priceLinesInputOf(inputs), products, customerTypeId: null, pricingSettings: settings })
  return { kind: 'typePending', fixed, unpricedIds: unpricedIdsOf(lineRead, lines, input.draftIds) }
}

/** Not ready gives `notReady` and no `priceSale` call; otherwise exactly one. A blank shipping charged is
 * priced as 0 and keeps `complete`; an unreadable one is priced as 0 too, but `complete` is then `null`:
 * the save refuses what the parser cannot read.
 *
 * The draft opens at '0' (`initialDraft`), and a field the seller clears also prices as $0 and keeps
 * `complete`. */
export function pricedSaleOf(
  input: NewSaleInputs & {
    lineRead: LineRead | null
    shipping: string
    format: MoneyFormat
    /** The draft's product ids in draft order (`useNewSalePricing` passes it): `unpricedIds` follows it. */
    draftIds?: readonly number[]
  },
): NewSalePricing {
  const { lineRead, draftIds } = input
  if (lineRead === null || !newSaleReady(input)) return typePendingOf(input) ?? { kind: 'notReady' }
  const { products, settings, customerTypeId, shipping, format } = input
  const shippingCharged = isBlankShipping(shipping) ? 0 : parseShipping(shipping, format)
  const sale = priceSale({
    lines: saleLineInputsOf(lineRead.priced),
    customerTypeId,
    pricingSettings: settings,
    products,
    shippingCharged: shippingCharged ?? 0,
  })
  // `complete` is built from this very list.
  const unpricedIds = unpricedIdsOf(lineRead, sale.lines, draftIds)
  return {
    kind: 'priced',
    sale,
    // The one cast of `CompleteSale` in the code base: a brand that exists only in the type cannot be put
    // on an existing object any other way, and this is where the conditions that earn it are checked.
    complete:
      shippingCharged !== null && unpricedIds.length === 0
        ? { sale: sale as CompleteSale, lines: lineRead.priced }
        : null,
    unpricedIds,
  }
}

/** Every priced line (`lineRead.priced`) priced from one `priceSale` pass over all of them (shipping 0: it
 * reaches only the totals), by line id (a line's id is its product id as text, `saleLineInputsOf`): the
 * Bulk basis is the Sale's, so lines that reach a minimum together are all bulk, and a refused line is not
 * in `lines` and adds nothing. A line's `pricing` is `null` only for a rule it breaks (No price); a data
 * fault propagates. */
export function pricedDraftLines(input: {
  lines: readonly PricedLine[]
  products: readonly Variety[]
  customerTypeId: number | null
  pricingSettings: PricingSettings
}): ReadonlyMap<string, PricedSaleLine> {
  const { lines, products, customerTypeId, pricingSettings } = input
  const sale = priceSale({
    lines: saleLineInputsOf(lines),
    customerTypeId,
    pricingSettings,
    products,
    shippingCharged: 0,
  })
  return new Map(sale.lines.map((line) => [line.id, line]))
}

/** Whether the total is missing for a cause no retry clears: a refused shipping, or a line with no price on
 * the date, which the pricing knows once the date's reads are in, whatever the Customer type read is doing. */
export function sellerMustFix(input: { pricing: NewSalePricing; shipping: string; format: MoneyFormat }): boolean {
  const { pricing, shipping, format } = input
  return shippingRefusalOf(shipping, format) !== null || (pricing.kind !== 'notReady' && pricing.unpricedIds.length > 0)
}

/** One thing the seller has to fix on one of the Sale's lines. */
export type LineProblem =
  | { productId: number; cause: 'quantity'; refusal: string }
  | { productId: number; cause: 'noPrice' }

/** The problems of the draft's lines that are known now, in draft order, a line's quantity before its price.
 * A refused quantity text comes from `lineRead` (the last-known Products). `noPrice` is judged only from
 * `dateProducts`, the sale's date's Products, and is none while they are `null`: a gone Product (or one with
 * an unknown Unit) whatever the line carries, or a line with no Gift, no Special price and no price on the
 * date. This is the only helper that reads `gift` or `specialPrice` to decide a warning; it computes no price. */
export function lineProblemsOf(input: {
  lines: readonly Pick<SaleLineText, 'productId' | 'gift' | 'specialPrice'>[]
  lineRead: LineRead | null
  dateProducts: readonly Variety[] | null
}): LineProblem[] {
  const { lines, lineRead, dateProducts } = input
  const refusedById = new Map((lineRead?.refused ?? []).map((line) => [line.productId, line]))
  const productById = dateProducts === null ? null : new Map(dateProducts.map((product) => [product.id, product]))
  const problems: LineProblem[] = []
  for (const { productId, gift, specialPrice } of lines) {
    const refused = refusedById.get(productId)
    if (refused?.cause === 'text') problems.push({ productId, cause: 'quantity', refusal: refused.refusal })
    if (productById === null) continue
    const product = productById.get(productId)
    const gone = product === undefined || productUnitOf(product) === null
    if (gone || (!gift && specialPrice === null && quoteOf(product, null) === null)) {
      problems.push({ productId, cause: 'noPrice' })
    }
  }
  return problems
}

/** What Collect can do with the sale: the one place that decides it. */
export type CollectState =
  | { kind: 'waiting' }
  | { kind: 'fix'; warnings: readonly { id: number; name: string }[] }
  | { kind: 'ready'; complete: CompletePricing }

/** Checked in this order: whatever `sellerMustFix` says is `fix`, whether or not the date's reads or the
 * Customer's type are in; then a complete sale is `ready`, with what the save is built from; anything else
 * is `waiting`. A line has no price only when its `pricing` is `null`: a Gift or a Special price line is never
 * judged by those fields here. `nameOf` gives the product's name for the id of each unpriced line, in draft
 * order (a draft line's id is its product id as text, `saleLineInputsOf`). */
export function collectStateOf(input: {
  pricing: NewSalePricing
  shipping: string
  format: MoneyFormat
  nameOf: (id: number) => string
}): CollectState {
  const { pricing, shipping, format, nameOf } = input
  if (sellerMustFix({ pricing, shipping, format })) {
    // A refused line (its Product is gone) reads as a no-price line: both come from `unpricedIds`, the list
    // `complete` is gated on. A refused shipping is explained by its own row, so it adds no warning.
    const ids = pricing.kind === 'notReady' ? [] : pricing.unpricedIds
    return { kind: 'fix', warnings: ids.map((id) => ({ id, name: nameOf(id) })) }
  }
  if (pricing.kind === 'priced' && pricing.complete !== null) return { kind: 'ready', complete: pricing.complete }
  return { kind: 'waiting' }
}

export type CollectFigure = { kind: 'loading' } | { kind: 'none' } | { kind: 'total'; total: number }

export interface CollectView {
  figure: CollectFigure
  warnings: readonly { id: number; name: string }[]
  /** Set only when the sale is ready and both the date and the goods total differ from the snapshot's.
   * It carries goods figures (the lines only, no shipping), never `figure.total`. The loading mark is the
   * caller's, read as `view.figure.kind === 'loading'`. */
  note: { date: string; oldTotal: number; newTotal: number } | null
}

/** What Collect shows, all read from the one `collectState`: the loading figure only while waiting. `snapshot` is the
 * date and the goods total Collect opened with: `snapshot.total` is the lines only, no shipping. The figure
 * is the full `totals.total`; the note compares `totals.goods`, so a shipping edit never adds or removes it. */
export function collectViewOf(input: {
  collectState: CollectState
  snapshot: { date: string; total: number }
  date: string
}): CollectView {
  const { collectState, snapshot, date } = input
  switch (collectState.kind) {
    case 'waiting':
      return { figure: { kind: 'loading' }, warnings: [], note: null }
    case 'fix':
      return { figure: { kind: 'none' }, warnings: collectState.warnings, note: null }
    case 'ready': {
      const { goods, total } = collectState.complete.sale.totals
      const changed = date !== snapshot.date && goods !== snapshot.total
      return {
        figure: { kind: 'total', total },
        warnings: [],
        note: changed ? { date, oldTotal: snapshot.total, newTotal: goods } : null,
      }
    }
    default: {
      const unreachable: never = collectState
      return unreachable
    }
  }
}
