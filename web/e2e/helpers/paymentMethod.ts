/**
 * Chooses a Payment method as a person does: opens the method field (Collect's "How they pay", or
 * "Payment method" on a Customer's payment), then picks the option, in the computer's dropdown
 * (an `option`) or the phone's list (a button in the list). A field that already names the method
 * is left as it is. "Owes it" is Collect's own way to leave the sale owing.
 */

import type { Page } from '@playwright/test'

export async function choosePaymentMethod(page: Page, method: 'Cash' | 'Transfer' | 'Owes it'): Promise<void> {
  const field = page.getByRole('button', { name: /^(Payment method|How they pay)/ })
  if (((await field.textContent()) ?? '').includes(method)) return
  await field.click()
  await page.getByRole('option', { name: method }).or(page.getByRole('dialog', { name: /options$/ }).getByRole('button', { name: method })).click()
}

/** The `payment` of a sale body seeded through the session's own requests: owing. */
export const OWING = { kind: 'owing' } as const

/** The `payment` of a seeded sale paid in the business's "Cash" method, read from `GET /api/payment-methods`. */
export async function paidInCash(page: Page): Promise<{ kind: 'paid'; payment_method_id: number }> {
  const methods: { id: number; name: string }[] = await (await page.request.get('/api/payment-methods')).json()
  const cash = methods.find((method) => method.name === 'Cash')
  if (cash === undefined) throw new Error('Cash missing from GET /api/payment-methods')
  return { kind: 'paid', payment_method_id: cash.id }
}
