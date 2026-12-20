/**
 * What a refused sale save means, decided in one place: the sale form and the Collect Sheet both
 * ask here whether the chosen Payment method is no longer available (archived or deleted since the
 * list was read), and the Collect Sheet whether the Save key was already used, so neither keeps its
 * own table entry for those codes.
 */

import { ApiError } from '../api/client'

/** True only for the server's answer that the chosen payment method is no longer available. */
export function isMethodUnavailable(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'payment_method.unavailable'
}

/** True only for the server's 409 that this Save key was already used (for other content, or for a deleted Sale). */
export function isKeyAlreadyUsed(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409 && error.code === 'sale.key_already_used'
}
