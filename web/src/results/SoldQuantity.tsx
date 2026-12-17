/**
 * A `Sold` as text: each amount of `soldText` in an inline span that never breaks inside (`nowrap` plus the caller's class, when it
 * gives one), the spans joined by `SOLD_SEPARATOR` as plain text. An optional `lead` (a screen's own count and
 * average) goes first in its own `nowrap` span, and the separator after it is written only when an amount
 * follows. The optional suffix sits inside the last amount. An optional `tail` (a screen's own closing node)
 * goes last, as a sibling of the amount spans, and the separator before it is written only when a lead or an
 * amount precedes it. `zero` says how an empty period reads (`soldText`). The plain space `soldText` writes
 * keeps an all-gram `textContent` byte-identical to what a screen shows today. This is the only place that
 * writes the separator: between amounts, after a lead and before a tail.
 */

import { Fragment, type ReactNode } from 'react'
import { SOLD_SEPARATOR, soldText, type SoldZero } from './soldQuantity'
import type { Sold } from '../domain/sold'

interface Props {
  readonly sold: Sold
  readonly suffix?: string
  /** What comes first, ahead of the amounts: drawn in its own `nowrap` span. */
  readonly lead?: string
  /** The class of the figure element this amount replaces; every amount also gets `nowrap`. */
  readonly amountClassName?: string
  /** How an empty period reads; Home's `'perUnit'` unless a screen asks for `'collapsed'`. */
  readonly zero?: SoldZero
  /** What comes last, after the amounts: a sibling of the amount spans, set off by the separator when something precedes it. */
  readonly tail?: ReactNode
}

export function SoldQuantity({ sold, suffix = '', lead, amountClassName, zero = 'perUnit', tail }: Props) {
  const amounts = soldText(sold, zero)
  const className = amountClassName === undefined ? 'nowrap' : `nowrap ${amountClassName}`
  return (
    <>
      {lead === undefined ? null : <span className="nowrap">{lead}</span>}
      {amounts.map((amount, index) => (
        <Fragment key={index}>
          {index > 0 || lead !== undefined ? SOLD_SEPARATOR : null}
          <span className={className}>
            {amount}
            {index === amounts.length - 1 ? suffix : null}
          </span>
        </Fragment>
      ))}
      {tail === undefined ? null : (
        <>
          {lead !== undefined || amounts.length > 0 ? SOLD_SEPARATOR : null}
          {tail}
        </>
      )}
    </>
  )
}
