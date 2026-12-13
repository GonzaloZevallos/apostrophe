/**
 * `renderSaleBill`: the plain text a seller sends the customer, built from the `bill` of
 * the last `GET /sales/{id}` (ADR-0053). Pure and DOM-free. Every fixed word comes from the
 * injectable copy group; each line quantity goes from the wire to integer hundredths and to
 * `formatQuantity` with that line's own Unit, and the bulk suffix is that Unit's abbreviation,
 * never a float and never one fixed unit word. It never works settlement out: the payment
 * state, the amount still owed and the balance are the server's. A product or business
 * name goes out exactly as stored.
 */

import type { BillRule, BillState, SaleBill, SaleBillLine } from '../api/sales'
import { SALE_BILL_TEXT, SALES_TEXT } from '../copy/sales'
import { formatDateShort } from '../format/dates'
import { UNIT_TEXT } from '../copy/units'
import { hundredthsOfWire } from '../domain/stockUnit'
import { moneyFormatter } from '../format/money'
import { formatQuantity } from '../format/quantity'

type BillText = typeof SALE_BILL_TEXT

/** The Sale bill is out of scope for the business's Money format (PRD): it keeps the whole-peso
 * form it always had, in this module-private writer, the one named exception to the literal guards. */
function saleBillFixedMoney(pesos: number): string {
  return moneyFormatter({ symbol: '$', decimals: 0 }).money(pesos)
}

/** A line quantity the API sent that cannot be read as a quantity. It carries no data: the bill
 * never prints a fallback figure in its place. */
export class UnreadableBillQuantity extends Error {
  constructor() {
    super('the bill holds a line quantity that cannot be read')
    this.name = 'UnreadableBillQuantity'
  }
}

function assertNever(value: never): never {
  throw new Error(`unhandled sale bill case: ${String(value)}`)
}

function renderLine(line: SaleBillLine, text: BillText): string {
  const hundredths = hundredthsOfWire(line.quantity)
  if (hundredths === null) throw new UnreadableBillQuantity()
  const quantity = formatQuantity(hundredths, line.unit)
  const rule: BillRule | null = line.rule
  switch (rule) {
    case null:
      return text.item(line.product, quantity, saleBillFixedMoney(line.amount))
    case 'bulk':
      return text.bulk(
        line.product,
        quantity,
        saleBillFixedMoney(line.unit_price ?? 0),
        UNIT_TEXT[line.unit].abbr(),
        saleBillFixedMoney(line.amount),
      )
    case 'gift':
      return text.gift(line.product, quantity)
  }
  return assertNever(rule)
}

function paymentLine(bill: SaleBill, text: BillText): string | null {
  const state: BillState = bill.payment.state
  switch (state) {
    case 'paid':
      return text.paid
    case 'owed':
      return text.stillOwed(saleBillFixedMoney(bill.payment.still_owed ?? 0))
    case 'none':
      return null
  }
  return assertNever(state)
}

function balanceLine(balance: number | null, text: BillText): string | null {
  if (balance === null || balance === 0) return null
  return balance > 0 ? text.balance(saleBillFixedMoney(balance)) : text.credit(saleBillFixedMoney(Math.abs(balance)))
}

export function renderSaleBill(bill: SaleBill, text: BillText = SALE_BILL_TEXT): string {
  const header = text.header(
    bill.business_name,
    SALES_TEXT.saleNumber(bill.number),
    formatDateShort(bill.date),
  )
  const rows = [header, '']
  for (const line of bill.lines) rows.push(renderLine(line, text))
  if (bill.shipping_charged > 0) rows.push(text.shipping(saleBillFixedMoney(bill.shipping_charged)))
  rows.push('', text.total(saleBillFixedMoney(bill.total)))
  const payment = paymentLine(bill, text)
  if (payment !== null) rows.push(payment)
  const balance = balanceLine(bill.balance, text)
  if (balance !== null) rows.push(balance)
  return rows.join('\n')
}
