/**
 * A `Sold` as text: each amount of `soldText` in an inline span that never breaks inside (`nowrap` plus the caller's class, when it
 * gives one), the spans joined by `SOLD_SEPARATOR` as plain text. The optional suffix sits inside the last amount.
 * `zero` says how an empty period reads (`soldText`). The plain space `soldText` writes keeps an all-gram
 * `textContent` byte-identical to what a screen shows today. This is the only place that writes the separator
 * between amounts.
 */

import { Fragment } from 'react'
import { SOLD_SEPARATOR, soldText, type SoldZero } from './soldQuantity'
import type { Sold } from '../domain/sold'

interface Props {
  readonly sold: Sold
  readonly suffix?: string
  /** The class of the figure element this amount replaces; every amount also gets `nowrap`. */
  readonly amountClassName?: string
  /** How an empty period reads; `'perUnit'` unless a screen asks for `'collapsed'`. */
  readonly zero?: SoldZero
}

export function SoldQuantity({ sold, suffix = '', amountClassName, zero = 'perUnit' }: Props) {
  const amounts = soldText(sold, zero)
  const className = amountClassName === undefined ? 'nowrap' : `nowrap ${amountClassName}`
  return (
    <>
      {amounts.map((amount, index) => (
        <Fragment key={index}>
          {index > 0 ? SOLD_SEPARATOR : null}
          <span className={className}>
            {amount}
            {index === amounts.length - 1 ? suffix : null}
          </span>
        </Fragment>
      ))}
    </>
  )
}
