/**
 * `receiptLayout`: the Sale bill as typed rows for the Receipt, the PNG a seller sends the
 * customer. Pure and DOM-free: it draws nothing, it only says what each row holds, which
 * colour role it takes and at which size, so the canvas that draws it can stay thin.
 *
 * Every figure is one bill field written through the business Money format; the module never
 * adds, subtracts or derives an amount, and the payment block shows the server's `paid` and
 * `still_owed`. The rows never carry the Sale number, the customer, the Balance or a Credit.
 *
 * Two things differ on purpose from the text bill (`saleBill.ts`): the words follow the Shown
 * language (the Forced language included), read from the i18next instance at call time; and
 * the money follows the business Money format, where `renderSaleBill` keeps its fixed
 * whole-peso writer (a known finding for #330). A product, business or method name goes out
 * exactly as stored.
 */

import i18n from 'i18next'
import type { BillRule, BillState, SaleBill, SaleBillLine } from '../api/sales'
import { formatDateShort } from '../format/dates'
import { formatQuantity, moneyFormatter, type MoneyFormat, type MoneyFormatter } from '../format/money'
import type { CopyKey } from '../i18n/resources.generated.ts'
import { hundredthsOfApiGrams } from './pricing'

/** The colour a row is drawn in, by role; `receiptPalette.ts` turns it into a token. */
export type ReceiptRole = 'text' | 'muted' | 'accent' | 'debt'

/** `closing` is the larger size the payment block closes the receipt with. */
export type ReceiptSize = 'regular' | 'closing'

interface RowStyle {
  role: ReceiptRole
  size: ReceiptSize
}

export type ReceiptRow = RowStyle &
  (
    | { kind: 'business'; text: string }
    | { kind: 'date'; text: string }
    | {
        kind: 'line'
        product: string
        /** The bare quantity, no unit word. */
        quantity: string
        unitPrice: string | null
        amount: string | null
        /** The Gift word, on a gift line only; such a line has no amount and no unit price. */
        gift: string | null
      }
    | { kind: 'shipping'; label: string; amount: string }
    | { kind: 'total'; label: string; amount: string }
    | { kind: 'paid'; label: string; amount: string | null }
    | { kind: 'stillOwed'; label: string; amount: string }
  )

type ReceiptWord = Extract<CopyKey, `sales:receipt.image.${string}`>

/** A receipt word from the instance, in whatever language it shows now. */
function word(key: ReceiptWord, method?: string): string {
  return method === undefined ? i18n.t(key) : i18n.t(key, { method })
}

const REGULAR_TEXT: RowStyle = { role: 'text', size: 'regular' }
const REGULAR_MUTED: RowStyle = { role: 'muted', size: 'regular' }
const CLOSING_ACCENT: RowStyle = { role: 'accent', size: 'closing' }
const CLOSING_DEBT: RowStyle = { role: 'debt', size: 'closing' }

/** Marks the `switch` on the state as exhaustive. It does not throw: a state outside the type
 * (an answer from a newer server) shows no payment block instead of breaking the receipt. */
function assertNever(_value: never): void {}

function lineRow(line: SaleBillLine, money: MoneyFormatter): ReceiptRow {
  const quantity = formatQuantity(hundredthsOfApiGrams(line.quantity))
  const rule: BillRule | null = line.rule
  const base = { ...REGULAR_TEXT, kind: 'line' as const, product: line.product, quantity }
  switch (rule) {
    case null:
      return { ...base, unitPrice: null, amount: money.money(line.amount), gift: null }
    case 'bulk':
      return {
        ...base,
        unitPrice: line.unit_price === null ? null : money.money(line.unit_price),
        amount: money.money(line.amount),
        gift: null,
      }
    case 'gift':
      return { ...base, unitPrice: null, amount: null, gift: word('sales:receipt.image.gift') }
  }
  assertNever(rule)
  return { ...base, unitPrice: null, amount: money.money(line.amount), gift: null }
}

function paymentRows(bill: SaleBill, methodName: string | null, money: MoneyFormatter): ReceiptRow[] {
  const { payment } = bill
  const state: BillState = payment.state
  switch (state) {
    case 'paid': {
      const named = methodName !== null && methodName !== ''
      const label = named ? word('sales:receipt.image.paidWith', methodName) : word('sales:receipt.image.paid')
      return [{ ...CLOSING_ACCENT, kind: 'paid', label, amount: null }]
    }
    case 'owed': {
      if (payment.still_owed === null) return []
      const owed: ReceiptRow = {
        ...CLOSING_DEBT,
        kind: 'stillOwed',
        label: word('sales:receipt.image.stillOwed'),
        amount: money.money(payment.still_owed),
      }
      if (payment.paid === null) return [owed]
      const paid: ReceiptRow = {
        ...CLOSING_ACCENT,
        kind: 'paid',
        label: word('sales:receipt.image.paid'),
        amount: money.money(payment.paid),
      }
      return [paid, owed]
    }
    case 'none':
      return []
  }
  assertNever(state)
  return []
}

export function receiptLayout(bill: SaleBill, methodName: string | null, format: MoneyFormat): ReceiptRow[] {
  const money = moneyFormatter(format)
  const rows: ReceiptRow[] = [
    { ...REGULAR_TEXT, kind: 'business', text: bill.business_name },
    { ...REGULAR_MUTED, kind: 'date', text: formatDateShort(bill.date) },
  ]
  for (const line of bill.lines) rows.push(lineRow(line, money))
  if (bill.shipping_charged > 0) {
    rows.push({
      ...REGULAR_MUTED,
      kind: 'shipping',
      label: word('sales:receipt.image.shipping'),
      amount: money.money(bill.shipping_charged),
    })
  }
  rows.push({ ...REGULAR_TEXT, kind: 'total', label: word('sales:receipt.image.total'), amount: money.money(bill.total) })
  rows.push(...paymentRows(bill, methodName, money))
  return rows
}
