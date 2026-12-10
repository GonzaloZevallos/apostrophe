/**
 * The light-theme colours of the Receipt, named by the CSS token they copy. A canvas cannot
 * read CSS variables, so this map stands in for them; `receiptPalette.test.ts` reads the light
 * `:root` block of `styles/tokens.css` and fails when any value here differs. The Receipt is
 * always light, whatever theme the app shows. No other module holds a receipt colour.
 */

import type { ReceiptRole } from './receiptLayout'

export const receiptPalette = {
  /** The background. */
  superficie: '#ffffff',
  /** Text. */
  tinta: '#15201a',
  /** Muted text. */
  tinta2: '#56645c',
  /** Accent. */
  acento: '#1e6b47',
  /** Debt. */
  deuda: '#a35706',
  /** The rules between rows. */
  linea: '#dce3de',
} as const

export type ReceiptToken = keyof typeof receiptPalette

/** The token each colour role of a row is drawn in. */
export const RECEIPT_ROLE_TOKEN = {
  text: 'tinta',
  muted: 'tinta2',
  accent: 'acento',
  debt: 'deuda',
} as const satisfies Record<ReceiptRole, ReceiptToken>
