/**
 * A `Sold` as text: each amount of `soldText` in an inline span that never breaks inside (`nowrap` plus the caller's class, when it
 * gives one), the spans joined by `SOLD_SEPARATOR` as plain text. An optional `lead` (a screen's own count and
 * average) goes first in its own `nowrap` span, and the separator after it is written only when an amount
 * follows. The optional suffix sits inside the last amount. The plain space `soldText` writes keeps an
 * all-gram `textContent` byte-identical to what a screen shows today. This is the only place that writes the
 * separator between a lead and the amounts.
 */

import { Fragment } from 'react'
import { SOLD_SEPARATOR, soldText } from './soldQuantity'
import type { Sold } from '../domain/sold'

interface Props {
  readonly sold: Sold
  readonly suffix?: string
  /** What comes first, ahead of the amounts: drawn in its own `nowrap` span. */
  readonly lead?: string
  /** The class of the figure element this amount replaces; every amount also gets `nowrap`. */
  readonly amountClassName?: string
}

export function SoldQuantity({ sold, suffix = '', lead, amountClassName }: Props) {
  const amounts = soldText(sold)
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
    </>
  )
}
