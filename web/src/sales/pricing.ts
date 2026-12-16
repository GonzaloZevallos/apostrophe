/**
 * The sale preview (plan, invariants): line totals and special-price rates are
 * computed only here, in integer hundredths of a gram, with no `Math.round`,
 * `toFixed` or float multiplication on grams anywhere in this module. It mirrors
 * `app/sales/domain/pricing.py` exactly (gift, then special price, then the lowest of
 * list, bulk — reached when the Sale's Bulk basis in the line's own Unit (`bulkBasis`, one sum for
 * each Unit and the only sum of quantities on the front, read through `basisOf`) reaches the
 * line's own minimum — and the Customer's type price; a type-bulk tie is
 * stored as the type, a tie with list cannot arise), so a rule change there is caught here too,
 * through the one matrix both sides run (`pricing-matrix.json`, read by this module's tests and by
 * `tests/sales/test_pricing_matrix.py`).
 *
 * The matrix's `repricing` pairs (before/after `totals` entries) pin `priceSale` and
 * `linesRepriced` on both sides. The matrix has no date key, so a date change is a different
 * quote on the same lines; it still spells the type rule `vip`, which the runners map to `type`.
 *
 * What the API answers after a save, an assign or a delete always wins (plan,
 * invariants): nothing here runs again once a sale is saved.
 */

import type { PaymentMethod } from '../api/payments'
import { noPriceMessage, OWING_HINT } from '../copy/sales'
import { isUnit, type Unit } from '../domain/units'
import type { MoneyFormat } from '../format/money'
import { parseMoneyInput } from '../format/parse'
import type { Variety } from '../screens/Variedades'

/** `'vip'` is only read, from lines saved before customer types; a new line priced by a type's
 * price is `'type'` and carries the type's name (ADR-0059). */
export type PricingRule = 'list' | 'bulk' | 'vip' | 'type' | 'gift' | 'special'

/** CONTEXT.md: Bulk price, Bulk minimum. `minimumHundredths` is the bulk minimum in
 * hundredths of a gram, the same unit every grams figure in this module uses. */
export interface BulkQuote {
  price: number
  minimumHundredths: number
}

/** CONTEXT.md: Current price — a variety's list price, and optionally a bulk price
 * lower than it and optionally a VIP price lower than it, on the sale's date. `null` means the variety has no price that day. */
export interface PriceQuote {
  listPrice: number
  bulk: BulkQuote | null
  /** The price per gram the Customer's type has in this entry, or `null` for none. Never 0 as a
   * stand-in. The shared matrix still names it `vipPrice`. */
  vipPrice: number | null
}

/** CONTEXT.md: Pricing settings — which of Precio por cantidad and Clientes VIP the
 * business uses. */
export interface PricingSettings {
  bulk: boolean
  vip: boolean
}

export interface LinePricing {
  rule: PricingRule
  pricePerGram: number
  lineTotal: number
}

export abstract class SaleRuleBroken extends Error {}

export class NonPositiveGrams extends SaleRuleBroken {
  constructor() {
    super('a line needs grams above zero')
  }
}

export class GiftWithSpecialPrice extends SaleRuleBroken {
  constructor() {
    super('a line cannot be both a gift and have a special price')
  }
}

export class InvalidSpecialPrice extends SaleRuleBroken {
  constructor() {
    super('a special price must be above zero')
  }
}

export class NoPriceThatDay extends SaleRuleBroken {
  constructor() {
    super("the variety has no price on the sale's date")
  }
}

export interface LineInput {
  gift: boolean
  specialPrice: number | null
  /** Whether the Customer has a type (the shared matrix still names it `customerIsVip`). */
  customerIsVip: boolean
  settings: PricingSettings
  quote: PriceQuote | null
  gramsHundredths: number
  /** The whole Sale's Bulk basis in hundredths (`bulkBasis`); it only decides the bulk rule, the
   * line's total and special rate keep `gramsHundredths`. */
  bulkBasisHundredths: number
}

/** The Unit a Product is measured in, or `null` when it has none that `isUnit` accepts (missing, or a
 * string such as `grams` or `constructor`). Never gram by default: a Product with no Unit belongs to no
 * Unit's Bulk basis. `isUnit` (`domain/units.ts`) owns the check; `stock/detail.unitOf` is the stock
 * row's adapter over the same predicate. */
export function productUnitOf(product: Variety | undefined): Unit | null {
  return product !== undefined && isUnit(product.unit) ? product.unit : null
}

/** The part of a line `bulkBasis` reads. `unit` is its Product's Unit (`productUnitOf`): a line with
 * none adds to no sum. */
export interface BulkBasisLine {
  gift: boolean
  specialPrice: number | null
  quote: PriceQuote | null
  gramsHundredths: number
  unit: Unit | null
}

/** The Bulk basis of a Sale, in hundredths, one sum for each Unit (a Unit never counts toward another
 * Unit's Bulk minimum): the quantities of its lines that have a Unit, are not a Gift, have no Special
 * price, whose quote has a bulk price and whose quantity is above 0. Exact integers, never rounded; it
 * ignores the switches (`priceLine` applies them) and never throws. Read it only through `basisOf`. The
 * only sum of quantities for a Bulk minimum on the front; the domain's twin is `bulk_basis`. */
export function bulkBasis(lines: readonly BulkBasisLine[]): ReadonlyMap<Unit, number> {
  const totals = new Map<Unit, number>()
  for (const line of lines) {
    if (line.unit === null) continue
    if (!line.gift && line.specialPrice === null && line.quote !== null && line.quote.bulk !== null && line.gramsHundredths > 0) {
      totals.set(line.unit, (totals.get(line.unit) ?? 0) + line.gramsHundredths)
    }
  }
  return totals
}

/** The one read of a Bulk basis: the sum of `unit`, 0 for a null Unit or a Unit no line added to. */
export function basisOf(basis: ReadonlyMap<Unit, number>, unit: Unit | null): number {
  return unit === null ? 0 : (basis.get(unit) ?? 0)
}

/** `pricePerGram x grams`, rounded to the whole peso, half up: `(price*h + 50) / 100`
 * truncated — the same integer formula as `line_total` in the domain, never
 * `Math.round`. */
export function lineTotal(pricePerGram: number, gramsHundredths: number): number {
  return Math.trunc((pricePerGram * gramsHundredths + 50) / 100)
}

/** The price per gram implied by a special price's whole-peso total, half up. Shown
 * for reference only: it never feeds back into a total (ADR-0003), the same as
 * `special_rate` in the domain. */
export function specialRate(total: number, gramsHundredths: number): number {
  return Math.trunc((200 * total + gramsHundredths) / (2 * gramsHundredths))
}

/** Prices one sale line preview, mirroring `price_line` (app/sales/domain/pricing.py)
 * exactly. Refuses grams <= 0, a gift combined with a special price, a special price
 * <= 0, and a missing quote with no special price to replace it. */
export function priceLine(input: LineInput): LinePricing {
  const { gift, specialPrice, customerIsVip, settings, quote, gramsHundredths, bulkBasisHundredths } = input
  if (gramsHundredths <= 0) throw new NonPositiveGrams()
  if (gift && specialPrice !== null) throw new GiftWithSpecialPrice()
  if (gift) return { rule: 'gift', pricePerGram: 0, lineTotal: 0 }
  if (specialPrice !== null) {
    if (specialPrice <= 0) throw new InvalidSpecialPrice()
    return {
      rule: 'special',
      pricePerGram: specialRate(specialPrice, gramsHundredths),
      lineTotal: specialPrice,
    }
  }
  if (quote === null) throw new NoPriceThatDay()
  // Start from list; bulk replaces it only when strictly lower; the type's price replaces
  // whatever is best when not higher, so a type-bulk tie is stored as the type.
  let best: { rule: PricingRule; price: number } = { rule: 'list', price: quote.listPrice }
  if (settings.bulk && quote.bulk !== null && bulkBasisHundredths >= quote.bulk.minimumHundredths) {
    if (quote.bulk.price < best.price) best = { rule: 'bulk', price: quote.bulk.price }
  }
  if (settings.vip && customerIsVip && quote.vipPrice !== null) {
    if (quote.vipPrice <= best.price) best = { rule: 'type', price: quote.vipPrice }
  }
  return {
    rule: best.rule,
    pricePerGram: best.price,
    lineTotal: lineTotal(best.price, gramsHundredths),
  }
}

/** One already-priced line, as `saleTotals` needs it: just enough to add up the
 * sale's merchandise and split sold grams from gifted grams. */
export interface LineForTotals {
  gift: boolean
  gramsHundredths: number
  lineTotal: number
}

export interface SaleTotals {
  goods: number
  shippingCharged: number
  total: number
  gramsSoldHundredths: number
  gramsGiftedHundredths: number
}

/** The sale's total preview: the stored/previewed line totals summed, plus shipping
 * charged once — never line totals recomputed from price times grams (ADR-0003) —
 * and the grams sold vs. gifted, both in hundredths. */
export function saleTotals(lines: readonly LineForTotals[], shippingCharged: number): SaleTotals {
  let goods = 0
  let gramsSoldHundredths = 0
  let gramsGiftedHundredths = 0
  for (const line of lines) {
    goods += line.lineTotal
    if (line.gift) gramsGiftedHundredths += line.gramsHundredths
    else gramsSoldHundredths += line.gramsHundredths
  }
  return {
    goods,
    shippingCharged,
    total: goods + shippingCharged,
    gramsSoldHundredths,
    gramsGiftedHundredths,
  }
}

// What `format/parse.ts`'s `parseGrams` already guarantees before a value reaches
// here: digits, at most one dot, at most two decimals. Checked again at the door
// rather than trusted silently, so a caller that skips `parse.ts` gets a thrown error
// instead of a silent `NaN` that would slip past `priceLine`'s `gramsHundredths <= 0`
// check (`NaN <= 0` is `false`).
const VALID_GRAMS_RE = /^\d+(\.\d{1,2})?$/

/** Converts grams already validated by `format/parse.ts` (`"3.5"`, `"3"`, at most two
 * decimals) into integer hundredths, working on the decimal string's digits — never by
 * multiplying a float gram value, the same way the backend's `Grams.of` works on a
 * `Decimal` rather than a float. */
export function toHundredths(grams: string): number {
  if (!VALID_GRAMS_RE.test(grams)) {
    throw new Error('toHundredths expects grams already validated by parse.ts')
  }
  const [whole = '0', fraction = ''] = grams.split('.')
  const hundredths = `${fraction}00`.slice(0, 2)
  return Number(whole) * 100 + Number(hundredths)
}

/** The wire quantity of an integer count of hundredths of a gram (`350` -> `'3.5'`, `300` -> `'3'`,
 * `5` -> `'0.05'`), built from the number's digits: never `toFixed` and never a float division.
 * Refuses anything that is not a safe integer of 0 or more, as `toHundredths` refuses unvalidated text.
 * It does not check the largest quantity a line takes: that limit lives in `saleDraft.ts`, which
 * imports this module. */
export function quantityOfHundredths(hundredths: number): string {
  if (!Number.isSafeInteger(hundredths) || hundredths < 0) {
    throw new Error('quantityOfHundredths expects a safe integer of hundredths, 0 or more')
  }
  const digits = String(hundredths).padStart(3, '0')
  const whole = digits.slice(0, -2)
  const fraction = digits.slice(-2).replace(/0+$/, '')
  return fraction === '' ? whole : `${whole}.${fraction}`
}

/** The inverse of `toHundredths`, for handing a sum of hundredths (`saleTotals`'s
 * grams sold/gifted) to `format/money.ts`'s `formatGrams`. Display only: this value
 * is never computed with again. */
export function fromHundredths(hundredths: number): number {
  return hundredths / 100
}

/** Turns a bulk minimum's grams as the API answers them (`QuantityOut`: a JSON number
 * the backend guarantees carries at most two decimals) into hundredths, for building
 * the `BulkQuote` the live preview prices against. Goes through the decimal string
 * `Number.prototype.toString()`'s own shortest-round-trip algorithm produces —
 * which, for a value already guaranteed to have at most two decimals, reproduces
 * those exact digits — and then `toHundredths`, the same string-digit arithmetic
 * every other grams conversion here uses. Never `toFixed` (which rounds by scaling
 * the float: exactly the imprecision this module exists to avoid) and never a float
 * multiplication (plan, invariants). This is the only place in the front that may
 * turn the API's grams into hundredths — a screen never calls `toFixed` on a grams
 * value itself. */
export function hundredthsOfApiGrams(apiGrams: number): number {
  return toHundredths(String(apiGrams))
}

/** `hundredthsOfApiGrams` with the sign of `apiGrams` kept, for a figure that can be negative (a
 * difference). The sign is applied to the digits' result, never by float multiplication; 0 and -0 give
 * 0. Display only. A value whose `String()` is in exponent form throws, as `toHundredths` refuses it. */
export function signedHundredthsOfApiGrams(apiGrams: number): number {
  const hundredths = hundredthsOfApiGrams(Math.abs(apiGrams))
  return apiGrams < 0 && hundredths !== 0 ? -hundredths : hundredths
}

/** The price the Customer's type has in the entry, from the current price's `type_prices`; `null`
 * for a Customer with no type or a type with no price in it. */
export function typePriceOf(variety: Variety, typeId: number | null): number | null {
  if (typeId === null) return null
  const found = variety.current_price?.type_prices?.find((price) => price.customer_type_id === typeId)
  return found === undefined ? null : found.price
}

export function quoteOf(variety: Variety, typeId: number | null): PriceQuote | null {
  const price = variety.current_price
  if (price === null) return null
  const bulk =
    price.bulk_price !== null && price.bulk_minimum !== null
      ? { price: price.bulk_price, minimumHundredths: hundredthsOfApiGrams(price.bulk_minimum) }
      : null
  return { listPrice: price.list_price, bulk, vipPrice: typePriceOf(variety, typeId) }
}

/** One line of a sale as typed: what `priceSale` needs, nothing more. */
export interface SaleLineInput {
  id: string
  productId: number
  gramsHundredths: number
  gift: boolean
  specialPrice: number | null
}

/** A line's pricing plus the Customer type that priced it: set only for the `type` rule. */
export interface PricedSaleLine {
  id: string
  gift: boolean
  gramsHundredths: number
  pricing: (LinePricing & { customerTypeId: number | null }) | null
}

export interface PricedSale {
  lines: PricedSaleLine[]
  totals: SaleTotals
}

/** The lines whose price the Customer's type can never change: a Gift and a Special price line. The very
 * same line objects, in order. This is the one place that decides it. */
export function typeIndependentLines(lines: readonly SaleLineInput[]): SaleLineInput[] {
  return lines.filter((line) => line.gift || line.specialPrice !== null)
}

/** The quantity of one "+" tap and of the quantity a list row is priced at: one whole unit, in
 * hundredths. Other `100`s in this module (hundredths per gram, `lineTotal`'s half-up rounding) are
 * different quantities. */
export const LINE_STEP_HUNDREDTHS = 100

/** A line `priceLines` prices: what `priceLine` takes apart from the Customer and the Sale's basis. */
type Candidate = BulkBasisLine

/** The one filter of which line is priced at all, shared by `priceLines` and `rowPrices`: a line with no
 * product or a quantity that is not above 0, an invalid Special price, a Gift with an amount, or no quote
 * with no Gift or Special price is `null` (no price, adds 0 to the basis). A product `productById` does
 * not hold only means no quote. */
function candidateOf(
  line: PriceLinesInput,
  productById: ReadonlyMap<number, Variety>,
  customerTypeId: number | null,
): Candidate | null {
  const { productId, gramsHundredths, gift, special } = line
  if (productId === null || gramsHundredths === null || gramsHundredths <= 0) return null
  if (special.kind === 'invalid' || (gift && special.kind === 'amount')) return null
  const product = productById.get(productId)
  const quote = product === undefined ? null : quoteOf(product, customerTypeId)
  const specialPrice = special.kind === 'amount' ? special.value : null
  if (!gift && specialPrice === null && quote === null) return null
  return { gift, specialPrice, quote, gramsHundredths, unit: productUnitOf(product) }
}

/** One line as `priceLines` reads it. `productId` and `gramsHundredths` are `null` while a line is
 * half-typed; `special` says whether a Special price is absent, an amount, or typed but invalid. */
export interface PriceLinesInput {
  id: string
  productId: number | null
  gramsHundredths: number | null
  gift: boolean
  special: { kind: 'none' } | { kind: 'amount'; value: number } | { kind: 'invalid' }
}

/** The only conversion from a `SaleLineInput` to a `PriceLinesInput`: a Special price of any amount, 0 or
 * less included, is an amount, so `priceLine` refuses it and that line shows No price. */
export function priceLinesInputOf(lines: readonly SaleLineInput[]): PriceLinesInput[] {
  return lines.map((line) => ({
    id: line.id,
    productId: line.productId,
    gramsHundredths: line.gramsHundredths,
    gift: line.gift,
    special: line.specialPrice === null ? { kind: 'none' } : { kind: 'amount', value: line.specialPrice },
  }))
}

/** The only writer of the Customer type on a priced line: set for the `type` rule, `null` for any other. */
export function pricedWithType(
  pricing: LinePricing | null,
  customerTypeId: number | null,
): PricedSaleLine['pricing'] {
  return pricing === null
    ? null
    : { ...pricing, customerTypeId: pricing.rule === 'type' ? customerTypeId : null }
}

/** The quote a line with `unit` is priced against: with no Unit it has no bulk price, so no Bulk minimum
 * (0 included) can make it Bulk. */
function quoteForUnit(quote: PriceQuote | null, unit: Unit | null): PriceQuote | null {
  return quote === null || unit !== null ? quote : { ...quote, bulk: null }
}

/** Prices `line` against `quote` and the Sale's basis in its own Unit (`basis`, a number from `basisOf`).
 * A broken sale rule gives `null`; any other error is a data fault and propagates. A Customer with a
 * type is `customerIsVip`. A line with no Unit never takes Bulk. */
function priceCandidate(
  candidate: Candidate,
  basis: number,
  customerTypeId: number | null,
  settings: PricingSettings,
): LinePricing | null {
  const { gift, specialPrice, gramsHundredths, unit } = candidate
  try {
    return priceLine({
      gift,
      specialPrice,
      gramsHundredths,
      quote: quoteForUnit(candidate.quote, unit),
      customerIsVip: customerTypeId !== null,
      settings,
      bulkBasisHundredths: basis,
    })
  } catch (error) {
    if (error instanceof SaleRuleBroken) return null
    throw error
  }
}

const productsById = (products: readonly Variety[]): Map<number, Variety> =>
  new Map(products.map((product) => [product.id, product]))

/** What a row of the Product list costs: one step of `LINE_STEP_HUNDREDTHS` of each product in `productIds`
 * on top of the Sale's Bulk basis in that Product's own Unit (`bulkBasis` of `lines`, one sum for each Unit,
 * computed once and read through `basisOf`), no gift, no special price. The step adds to that Unit's basis
 * only when the Product has a bulk price and a Unit, and never to another Unit's; a row with no valid Unit
 * never takes Bulk. A product already in `lines` is skipped (absent from the map: its line has the price);
 * `null` for a product with no price that day or one that `products` does not hold. Computes no totals. */
export function rowPrices(input: {
  lines: readonly PriceLinesInput[]
  productIds: readonly number[]
  products: readonly Variety[]
  customerTypeId: number | null
  pricingSettings: PricingSettings
}): Map<number, LinePricing | null> {
  const { lines, productIds, products, customerTypeId, pricingSettings } = input
  const productById = productsById(products)
  const basis = bulkBasis(
    lines.flatMap((line) => {
      const candidate = candidateOf(line, productById, customerTypeId)
      return candidate === null ? [] : [candidate]
    }),
  )
  const inDraft = new Set(lines.map((line) => line.productId))
  const rows = new Map<number, LinePricing | null>()
  for (const id of productIds) {
    if (inDraft.has(id)) continue
    const product = productById.get(id)
    const quote = product === undefined ? null : quoteOf(product, customerTypeId)
    if (quote === null) {
      rows.set(id, null)
      continue
    }
    const unit = productUnitOf(product)
    const candidate = { gift: false, specialPrice: null, quote, gramsHundredths: LINE_STEP_HUNDREDTHS, unit }
    const step = quote.bulk !== null && unit !== null ? LINE_STEP_HUNDREDTHS : 0
    rows.set(id, priceCandidate(candidate, basisOf(basis, unit) + step, customerTypeId, pricingSettings))
  }
  return rows
}

/** Prices every line of a sale against `products` (the day's list, so no date here), in input order,
 * with the Sale's Bulk basis in each line's own Unit. A line `candidateOf` refuses is left unpriced
 * (`pricing: null`) and adds 0 to the basis; the others are still priced. A product `products` does not hold only means no quote. Any
 * error that is not a broken sale rule is a data fault and propagates. */
export function priceLines(input: {
  lines: readonly PriceLinesInput[]
  products: readonly Variety[]
  customerTypeId: number | null
  pricingSettings: PricingSettings
}): { id: string; pricing: LinePricing | null }[] {
  const { lines, products, customerTypeId, pricingSettings } = input
  const productById = productsById(products)
  const candidates = lines.map((line) => candidateOf(line, productById, customerTypeId))
  const basis = bulkBasis(candidates.filter((candidate) => candidate !== null))
  return lines.map((line, index) => {
    const candidate = candidates[index]
    if (candidate === undefined || candidate === null) return { id: line.id, pricing: null }
    const own = basisOf(basis, candidate.unit)
    return { id: line.id, pricing: priceCandidate(candidate, own, customerTypeId, pricingSettings) }
  })
}

/** Prices every line of a sale with `priceLines` and adds the totals. A line that breaks a sale rule
 * is left unpriced (`pricing: null`) and adds 0 grams and $0 to the totals, as the screen does. A
 * missing product only means no quote: a Gift or a Special price is still priced. */
export function priceSale(input: {
  lines: readonly SaleLineInput[]
  customerTypeId: number | null
  pricingSettings: PricingSettings
  products: readonly Variety[]
  shippingCharged: number
}): PricedSale {
  const { lines, customerTypeId, pricingSettings, products, shippingCharged } = input
  const results = priceLines({ lines: priceLinesInputOf(lines), products, customerTypeId, pricingSettings })
  const priced: PricedSaleLine[] = lines.map((line, index) => ({
    id: line.id,
    gift: line.gift,
    gramsHundredths: line.gramsHundredths,
    pricing: pricedWithType(results[index]?.pricing ?? null, customerTypeId),
  }))
  const totals = saleTotals(
    priced.map((line) =>
      line.pricing === null
        ? { gift: line.gift, gramsHundredths: 0, lineTotal: 0 }
        : { gift: line.gift, gramsHundredths: line.gramsHundredths, lineTotal: line.pricing.lineTotal },
    ),
    shippingCharged,
  )
  return { lines: priced, totals }
}

const RULE_PRICED: readonly PricingRule[] = ['list', 'bulk', 'type']

/** Whether any line priced by a rule (list, bulk, type) in both results changed its price per
 * gram, rule or Customer type. Lines are matched by id, never by position; a line on one side
 * only, and any Gift, Special price or unpriced line, is not compared. Ids are unique within
 * each side: duplicates are outside the contract. */
export function linesRepriced(before: PricedSale, after: PricedSale): boolean {
  const earlier = new Map(before.lines.map((line) => [line.id, line]))
  for (const line of after.lines) {
    const was = earlier.get(line.id)
    if (was === undefined || was.pricing === null || line.pricing === null) continue
    if (!RULE_PRICED.includes(was.pricing.rule) || !RULE_PRICED.includes(line.pricing.rule)) continue
    if (
      was.pricing.pricePerGram !== line.pricing.pricePerGram ||
      was.pricing.rule !== line.pricing.rule ||
      was.pricing.customerTypeId !== line.pricing.customerTypeId
    ) {
      return true
    }
  }
  return false
}

/** The errors `validateSale` checks, each on its own field (plan: the only screen-side checks
 * before saving; every other refusal comes back from the API). The missing method carries no
 * wording: the field draws its own refusal from the Copy module. */
export type SaleError =
  | { field: 'customer' | `line:${string}`; message: string }
  | { field: 'method' }

export interface LineValidation {
  id: string
  varietyName: string
  gift: boolean
  specialPrice: number | null
  quote: PriceQuote | null
}

/** The wire payment of a sale (`PaidIn | OwingIn`, discriminated on `kind`). */
export type PaymentChoice = { kind: 'paid'; payment_method_id: PaymentMethod } | { kind: 'owing' }

/** The state of "how paid": Paid or Owing, or nothing chosen yet. */
export type PayState = 'paid' | 'owing'

/** The wire payment of a sale, derived from (state, method, total). A method held while the state
 * is not Paid is never sent; Paid with no method gives null (the screen allows that only at $0,
 * and the API refuses it otherwise); an unchosen state gives null. */
export function paymentChoiceOf(
  payState: PayState | null,
  method: PaymentMethod | null,
  // The total takes part in the rule `validateSale` applies, not in the value: Paid sends its
  // method whatever the total, and a $0 sale with no method sends none.
  _total: number,
): PaymentChoice | null {
  if (payState === 'owing') return { kind: 'owing' }
  if (payState === 'paid') return method === null ? null : { kind: 'paid', payment_method_id: method }
  return null
}

/** The state and method that give back `choice`: the exact inverse of `paymentChoiceOf`. It lets
 * `validateSale` judge the choice `effectiveChoice` (`saleDraft.ts`) gives. An unset choice above $0
 * is not refused by `validateSale` but by the API's `sale.payment_required`, as New sale does today. */
export function payStateOf(choice: PaymentChoice | null): { payState: PayState | null; method: PaymentMethod | null } {
  if (choice === null) return { payState: null, method: null }
  if (choice.kind === 'owing') return { payState: 'owing', method: null }
  return { payState: 'paid', method: choice.payment_method_id }
}

/** `payStateOf` for what `effectiveChoice` gives: `null` here means paying with no method known, so
 * `validateSale` refuses it above $0 and lets it through at $0 (a $0 sale then sends no payment). */
export function payStateOfEffective(choice: PaymentChoice | null): {
  payState: PayState | null
  method: PaymentMethod | null
} {
  if (choice === null) return { payState: 'paid', method: null }
  return payStateOf(choice)
}

/** A typed zero (`0`, or `0,00` at the format's decimals): `parseMoneyInput` refuses it as an amount, but
 * for a $0 sale it is exactly what was handed over. */
function isZeroAmount(text: string, format: MoneyFormat): boolean {
  const trimmed = text.trim()
  if (/^0+$/.test(trimmed)) return true
  return format.decimals > 0 && new RegExp(`^0+[.,]0{1,${format.decimals}}$`).test(trimmed)
}

/** The change owed for what the Customer handed over: `null` when `receivedText` is empty or refused
 * by `parseMoneyInput` (a typed zero counts on a $0 sale), or is below `total`; otherwise the difference in currency units (0 when equal).
 * Both amounts become integers at the format's decimals and are subtracted as integers. For display
 * only: it never goes into a request body. */
export function changeFor(receivedText: string, total: number, format: MoneyFormat): number | null {
  const parsed = parseMoneyInput(receivedText, format)
  if (!parsed.ok) return total === 0 && isZeroAmount(receivedText, format) ? 0 : null
  const scale = 10 ** format.decimals
  const difference = Math.round(parsed.value * scale) - Math.round(total * scale)
  return difference < 0 ? null : difference / scale
}

/** The rules the sale screen checks before saving (sales.md): Owing needs a customer, Paid above
 * $0 needs a method, and every line that is priced from the day's prices (not a gift, no special
 * price) needs one. Any other refusal comes back from the API, with its own code. */
export function validateSale(input: {
  payState: PayState | null
  method: PaymentMethod | null
  total: number
  hasCustomer: boolean
  lines: readonly LineValidation[]
}): SaleError[] {
  const errors: SaleError[] = []
  for (const line of input.lines) {
    const pricedFromTheDay = !line.gift && line.specialPrice === null
    if (pricedFromTheDay && line.quote === null) {
      errors.push({
        field: `line:${line.id}`,
        message: noPriceMessage(line.varietyName),
      })
    }
  }
  if (input.payState === 'owing' && !input.hasCustomer) {
    errors.push({ field: 'customer', message: OWING_HINT })
  }
  if (input.payState === 'paid' && input.method === null && input.total > 0) {
    errors.push({ field: 'method' })
  }
  return errors
}
