/**
 * The body of `POST /api/sales`, built in one place: no screen assembles a sale body literal.
 * It maps what the screen already parsed onto the wire keys and does no parsing of its own.
 */

import { type PaymentChoice, quantityOfHundredths } from './pricing'
import type { PricedLine } from './saleLines'

/** The longest note a sale takes: the same 200 as `NOTE_MAX_LENGTH` in `app/sales/domain/sale.py`. */
export const SALE_NOTE_MAX_LENGTH = 200

export interface LineBody {
  product_id: number
  quantity: string
  gift: boolean
  special_price: number | null
}

export interface SaleBody {
  date: string
  customer_id: number | null
  shipping_charged: number
  note: string | null
  payment: PaymentChoice | null
  lines: LineBody[]
  /** The Save key of the Sale in progress; `null` from the old form, which has none. */
  save_key: string | null
}

/** The body lines of the priced lines: the quantity as the wire text, and the line's `gift` and
 * `specialPrice` from the same fields `saleLineInputsOf` reads, so what is priced is what is sent. A
 * refused line is never a `PricedLine`, so it is never in the body. */
export function bodyLinesOf(
  lines: readonly PricedLine[],
): { productId: number; quantity: string; gift: boolean; specialPrice: number | null }[] {
  return lines.map((line) => ({
    productId: line.productId,
    quantity: quantityOfHundredths(line.quantityHundredths),
    gift: line.gift,
    specialPrice: line.specialPrice,
  }))
}

/** The wire body of a sale, keys in this order. A blank or whitespace-only note is `null`; any other
 * note is sent exactly as typed. */
export function saleBodyOf(input: {
  date: string
  customerId: number | null
  shippingCharged: number
  note: string
  payment: PaymentChoice | null
  saveKey: string | null
  lines: readonly { productId: number; quantity: string; gift: boolean; specialPrice: number | null }[]
}): SaleBody {
  return {
    date: input.date,
    customer_id: input.customerId,
    shipping_charged: input.shippingCharged,
    note: input.note.trim() === '' ? null : input.note,
    payment: input.payment,
    lines: input.lines.map((line) => ({
      product_id: line.productId,
      quantity: line.quantity,
      gift: line.gift,
      special_price: line.specialPrice,
    })),
    save_key: input.saveKey,
  }
}
