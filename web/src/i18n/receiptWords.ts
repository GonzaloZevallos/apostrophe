/**
 * The six words of the Receipt image (`sales:receipt.image.*`), read straight from the i18next
 * instance by key, in whatever language it shows at that moment (the Shown language, the Forced
 * language included). It lives here because only `src/i18n/` may hold the instance; it is a
 * pure read like `instanceText`, with its own key type so that one stays as narrow as it is.
 * The method name fills its placeholder exactly as stored: interpolation is not escaped (ADR-0050).
 */

import i18n from 'i18next'
import type { CopyKey } from './resources.generated.ts'

export type ReceiptWordKey = Extract<CopyKey, `sales:receipt.image.${string}`>

export function receiptWord(key: ReceiptWordKey, method?: string): string {
  return method === undefined ? i18n.t(key) : i18n.t(key, { method })
}
