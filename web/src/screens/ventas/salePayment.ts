/**
 * Where one Sale stands on being paid, as the words the seller reads: the one place that turns
 * `payment_state` and `still_owed` into a variant and a sentence. The chip draws the sentence and
 * the card's accessible name carries it, so the two can never say different things. It reads
 * only those two fields (never `still_owing`, the Payments or the Customer's Balance); a state or
 * an amount that cannot be shown is the `unknown` variant, never a guessed state or a $ 0. The
 * paid sentence, with or without the method of payment, is built only here.
 */

import type { TFunction } from 'i18next'
import type { CSSProperties } from 'react'
import type { Sale } from '../../api/sales'
import type { MoneyFormatter } from '../../format/money'

export interface PaymentView {
  variant: 'paid' | 'unpaid' | 'part_paid' | 'unknown'
  /** The formatted `still_owed`, only for `part_paid`. */
  amount: string | null
}

/** Marks the `switch` on `state` as exhaustive. It does not throw: a value outside the type (an
 * API answer from a newer server) reads the unknown line instead of breaking the screen. */
function assertNever(_state: never): void {}

const UNKNOWN: PaymentView = { variant: 'unknown', amount: null }

function partPaid(owed: number | null, money: MoneyFormatter): PaymentView {
  if (owed === null || !Number.isFinite(owed) || owed <= 0) return UNKNOWN
  const amount = money.money(owed)
  if (amount === money.money(0)) return UNKNOWN
  return { variant: 'part_paid', amount }
}

export function paymentView(state: Sale['payment_state'], stillOwed: Sale['still_owed'], money: MoneyFormatter): PaymentView {
  switch (state) {
    case 'paid':
      return { variant: 'paid', amount: null }
    case 'unpaid':
      return { variant: 'unpaid', amount: null }
    case 'part_paid':
      return partPaid(stillOwed, money)
    case null:
      return UNKNOWN
    default:
      assertNever(state)
      return UNKNOWN
  }
}

/** The sentence for a view, in the shown language. `method` (the name of how the sale was paid)
 * is read only for `paid`, and only when it is not blank. */
export function paymentText(t: TFunction, view: PaymentView, method?: string | null): string {
  switch (view.variant) {
    case 'paid': {
      const named = method?.trim() ?? ''
      return named === '' ? t('sales:card.payment.paid') : t('sales:card.payment.paidWith', { method: named })
    }
    case 'unpaid':
      return t('sales:card.payment.unpaid')
    case 'part_paid':
      return t('sales:card.payment.partPaid', { amount: view.amount })
    case 'unknown':
      return t('sales:card.payment.unknown')
  }
}

// Sale detail payment block

declare module 'react' {
  interface CSSProperties {
    /** What the Settlement covered, as the API answers it: the bar's fill, read by CSS only. */
    '--paid'?: number
    /** The sale's total, as the API answers it: the bar's full width, read by CSS only. */
    '--total'?: number
  }
}

type BlockPayment = Pick<Sale, 'payment_state' | 'still_owed' | 'paid' | 'total' | 'payment_method'>

/** What the detail's payment block shows: the variant, the figures already in the Money format and the
 * API's own `paid` and `total` for the bar. Nothing here is worked out from another figure. */
export interface PaymentBlockView {
  variant: 'paid' | 'unpaid' | 'part_paid' | 'unknown'
  /** The formatted `still_owed`, for `unpaid` and `part_paid`. */
  owed: string | null
  /** The formatted `paid`, only for `part_paid`. */
  covered: string | null
  /** The payment method's name, trimmed; `null` when there is none or it is blank. */
  method: string | null
  paid: number | null
  total: number | null
}

/** The keys of the block's sentences: the only ones `paymentBlockText` reads. */
export const BLOCK_KEYS = {
  unpaid: 'sales:detail.payment.unpaid',
  partPaid: 'sales:detail.payment.partPaid',
  partPaidMethod: 'sales:detail.payment.partPaidMethod',
  paidMethod: 'sales:detail.payment.paidMethod',
  paid: 'sales:detail.payment.paid',
  unknown: 'sales:detail.payment.unknown',
  customerNone: 'sales:detail.customer.none',
} as const

function isAmount(value: number | null): value is number {
  return value !== null && Number.isFinite(value)
}

function inside(value: number, total: number): boolean {
  return value > 0 && value < total
}

export function paymentBlockView(payment: BlockPayment, money: MoneyFormatter): PaymentBlockView {
  const { still_owed: owed, paid, total } = payment
  const name = payment.payment_method?.name.trim() ?? ''
  const base = { owed: null, covered: null, method: name === '' ? null : name, paid, total }
  const formatsZero = (amount: number): boolean => money.money(amount) === money.money(0)
  switch (payment.payment_state) {
    case 'paid':
      return { ...base, variant: 'paid' }
    case 'unpaid':
      if (!isAmount(owed) || owed <= 0 || formatsZero(owed)) return { ...base, variant: 'unknown' }
      return { ...base, variant: 'unpaid', owed: money.money(owed) }
    case 'part_paid':
      if (!isAmount(paid) || !isAmount(owed) || !isAmount(total) || total <= 0) return { ...base, variant: 'unknown' }
      if (!inside(paid, total) || !inside(owed, total) || formatsZero(owed) || formatsZero(paid)) {
        return { ...base, variant: 'unknown' }
      }
      return { ...base, variant: 'part_paid', owed: money.money(owed), covered: money.money(paid) }
    case null:
      return { ...base, variant: 'unknown' }
    default:
      assertNever(payment.payment_state)
      return { ...base, variant: 'unknown' }
  }
}

/** The block's sentence for a view. It holds no owed figure (the large figure is drawn apart); the
 * method is read only for `paid` and `part_paid`, and only when there is one. */
export function paymentBlockText(t: TFunction, view: PaymentBlockView): string {
  switch (view.variant) {
    case 'paid':
      return view.method === null ? t(BLOCK_KEYS.paid) : t(BLOCK_KEYS.paidMethod, { method: view.method })
    case 'part_paid':
      return view.method === null
        ? t(BLOCK_KEYS.partPaid, { paid: view.covered })
        : t(BLOCK_KEYS.partPaidMethod, { paid: view.covered, method: view.method })
    case 'unpaid':
      return t(BLOCK_KEYS.unpaid)
    case 'unknown':
      return t(BLOCK_KEYS.unknown)
  }
}

function finiteOrZero(value: number | null): number {
  return isAmount(value) ? value : 0
}

/** The bar's two custom properties, the API's numbers as they are: CSS draws the fill from them. */
export function paymentBarStyle(view: PaymentBlockView): CSSProperties {
  return { '--paid': finiteOrZero(view.paid), '--total': finiteOrZero(view.total) }
}
