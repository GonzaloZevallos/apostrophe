import type { SAMPLES } from '../copy/limits.ts'

/**
 * The placeholders a copy key may hold, each mapped to the kind of worst-case sample the
 * length checks fill it with (`SAMPLES` in `../copy/limits.ts`, the only place a sample
 * value is defined). A name missing here is a problem for `copyProblems` and for the keyed
 * baseline check.
 *
 * Naming rule: a placeholder is named by the CONTEXT.md term it holds, in camelCase
 * (`variety`, `customer`, `date`, `amount`, `grams`). It takes a role prefix only when one
 * string holds two of the same term (`fromDate`, `toDate`). The plural count is always
 * `count`. One line per name, in alphabetical order.
 */
export const PLACEHOLDERS: Record<string, keyof typeof SAMPLES> = {
  amount: 'amount',
  bulkStep: 'count',
  business: 'name',
  count: 'count',
  customer: 'name',
  date: 'date',
  fromDate: 'date',
  grams: 'grams',
  items: 'items',
  lastSale: 'lastSale',
  method: 'name',
  name: 'name',
  negativeAmount: 'negativeAmount',
  paid: 'amount',
  parent: 'name',
  payment: 'payment',
  phone: 'phone',
  previousBulkStep: 'count',
  product: 'name',
  quantity: 'quantity',
  sales: 'count',
  step: 'count',
  steps: 'count',
  toDate: 'date',
  total: 'amount',
  unitAbbr: 'name',
  unitPluralLower: 'name',
}
