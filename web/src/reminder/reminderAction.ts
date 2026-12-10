/**
 * The one decision behind a Reminder: what the control does with the text. It is the only caller
 * of `renderReminder` and `whatsappLink`. Pure and total: plain data out, no throw, no logging.
 * The phone and the text go nowhere but into the returned `href` or `text`.
 */

import { renderReminder, type ReminderInput } from './renderReminder'
import { whatsappLink } from './whatsappLink'

export type ReminderAction = { kind: 'unbuilt' } | { kind: 'whatsapp'; href: string } | { kind: 'share'; text: string }

export function reminderAction({ phone, ...input }: ReminderInput & { phone: string | null }): ReminderAction {
  const text = renderReminder(input)
  if (text === null) return { kind: 'unbuilt' }
  const href = whatsappLink(phone, text)
  if (href !== null) return { kind: 'whatsapp', href }
  return { kind: 'share', text }
}
