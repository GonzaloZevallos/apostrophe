import type { Debtor } from '../api/payments.ts'
import { CUSTOMERS_TEXT } from '../copy/customers.ts'
import { formatDateShort } from '../format/dates.ts'
import { moneyFormatter, type MoneyFormat } from '../format/money.ts'

export interface ReminderInput {
  customerName: string
  balance: Debtor['balance']
  lines: Debtor['still_owing']
  businessName: string
  moneyFormat: MoneyFormat
}

/** The Reminder text, or null when the sale lines are missing or empty: never a partial message.
 * It writes the figures the server sent and computes none. */
export function renderReminder({ customerName, balance, lines, businessName, moneyFormat }: ReminderInput): string | null {
  if (lines === null || lines.length === 0) return null
  const { money } = moneyFormatter(moneyFormat)
  return [
    CUSTOMERS_TEXT.reminderGreeting(customerName, businessName, money(balance)),
    CUSTOMERS_TEXT.reminderLinesHeading,
    ...lines.map((line) => CUSTOMERS_TEXT.reminderLine(line.sale_number, formatDateShort(line.date), money(line.remaining))),
    CUSTOMERS_TEXT.reminderThanks,
  ].join('\n')
}
