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
import { priceSale, typeIndependentLines } from './pricing'
import { type PricedLine, type readLinesOf, saleLineInputsOf } from './saleLines'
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
  /** Every read is in but the Customer's type: no total, no Collect. `fixed` holds the lines the type cannot
   * change (a Gift or a Special price), by product id; every other line has no price yet. */
  | { kind: 'typePending'; fixed: ReadonlyMap<number, PricedSaleLine> }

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

/** The `typePending` result when every read is in and only the Customer's type is pending, else `null`. It
 * prices just the type-independent lines (`typeIndependentLines`), with no type: a Gift or a Special price
 * is outside the Bulk basis and never reads a quote, so those prices are exact. */
function typePendingOf(input: NewSaleInputs & { lineRead: LineRead | null }): NewSalePricing | null {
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
  return { kind: 'typePending', fixed }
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
  // The refused lines and the priced lines that have no price, in draft order when the caller gave it
  // (else refused first): `complete` is built from this very list.
  const unpricedIds = [
    ...lineRead.refused.map((line) => line.productId),
    ...sale.lines.filter((line) => line.pricing === null).map((line) => Number(line.id)),
  ]
  if (draftIds !== undefined) unpricedIds.sort((a, b) => draftIds.indexOf(a) - draftIds.indexOf(b))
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

/** Whether the total is missing for a cause no retry clears: a refused shipping, or, once the Products and
 * Pricing settings of the date are in (`status` `ready`), a line with no price on that date. Neither depends
 * on the Customer's type, so a failed or pending type read hides neither. */
export function sellerMustFix(input: {
  status: NewSaleReads['status']
  products: readonly Variety[] | null
  settings: PricingSettings | null
  lineRead: LineRead | null
  shipping: string
  format: MoneyFormat
}): boolean {
  const { status, products, settings, lineRead, shipping, format } = input
  if (shippingRefusalOf(shipping, format) !== null) return true
  if (status !== 'ready' || products === null || settings === null || lineRead === null) return false
  if (lineRead.refused.length > 0) return true
  const lines = pricedDraftLines({ lines: lineRead.priced, products, customerTypeId: null, pricingSettings: settings })
  return [...lines.values()].some((line) => line.pricing === null)
}

/** What Collect can do with the sale: the one place that decides it. Checked in this order: not ready is
 * `loading`; any refused line or line whose `pricing` is `null` is `unpriced` (whatever the shipping text); a shipping the
 * save cannot read is `shippingInvalid`; otherwise `ready` with the sale the save takes. */
export type CollectState =
  | { kind: 'loading' }
  | { kind: 'unpriced'; lines: readonly { id: number; name: string }[] }
  | { kind: 'shippingInvalid' }
  | { kind: 'ready'; sale: CompleteSale }

/** A line has no price only when its `pricing` is `null`: a Gift or a Special price line is never judged
 * by those fields here. `nameOf` gives the product's name for the id of each unpriced line, in draft order
 * (a draft line's id is its product id as text, `saleLineInputsOf`). */
export function collectStateOf(pricing: NewSalePricing, nameOf: (id: number) => string): CollectState {
  if (pricing.kind === 'notReady' || pricing.kind === 'typePending') return { kind: 'loading' }
  // A refused line (its Product is gone) reads as a no-price line: both come from `unpricedIds`, the list `complete` is gated on.
  const lines = pricing.unpricedIds.map((id) => ({ id, name: nameOf(id) }))
  if (lines.length > 0) return { kind: 'unpriced', lines }
  if (pricing.complete === null) return { kind: 'shippingInvalid' }
  return { kind: 'ready', sale: pricing.complete.sale }
}

export type CollectFigure = { kind: 'loading' } | { kind: 'none' } | { kind: 'total'; total: number }

export interface CollectView {
  figure: CollectFigure
  warnings: readonly { id: number; name: string }[]
  /** Set only when the sale is ready and both the date and the goods total differ from the snapshot's.
   * It carries goods figures (the lines only, no shipping), never `figure.total`. The loading mark is the
   * caller's, read as `view.figure.kind === 'loading'`. */
  note: { date: string; oldTotal: number; newTotal: number } | null
  canSend: boolean
}

/** What Collect shows and whether it can send, all read from the one `collectState`. `snapshot` is the
 * date and the goods total Collect opened with: `snapshot.total` is the lines only, no shipping. The figure
 * is the full `totals.total`; the note compares `totals.goods`, so a shipping edit never adds or removes it. */
export function collectViewOf(input: {
  collectState: CollectState
  snapshot: { date: string; total: number }
  date: string
}): CollectView {
  const { collectState, snapshot, date } = input
  switch (collectState.kind) {
    case 'loading':
      return { figure: { kind: 'loading' }, warnings: [], note: null, canSend: false }
    case 'unpriced':
      return { figure: { kind: 'none' }, warnings: collectState.lines, note: null, canSend: false }
    case 'shippingInvalid':
      return { figure: { kind: 'none' }, warnings: [], note: null, canSend: false }
    case 'ready': {
      const { goods, total } = collectState.sale.totals
      const changed = date !== snapshot.date && goods !== snapshot.total
      return {
        figure: { kind: 'total', total },
        warnings: [],
        note: changed ? { date, oldTotal: snapshot.total, newTotal: goods } : null,
        canSend: true,
      }
    }
    default: {
      const unreachable: never = collectState
      return unreachable
    }
  }
}
