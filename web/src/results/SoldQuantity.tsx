/**
 * A `Sold` as text: each amount of `soldText` in an inline span that never breaks inside (`nowrap` plus the caller's class), the spans
 * joined by `SOLD_SEPARATOR` as plain text, and the optional suffix inside the last span. The plain
 * space `soldText` writes keeps an all-gram `textContent` byte-identical to what a screen shows today.
 */

import { Fragment } from 'react'
import { SOLD_SEPARATOR, soldText } from './soldQuantity'
import type { Sold } from '../domain/sold'

interface Props {
  readonly sold: Sold
  readonly suffix?: string
  /** The class of the figure element this amount replaces; every amount also gets `nowrap`. */
  readonly amountClassName: string
}

export function SoldQuantity({ sold, suffix = '', amountClassName }: Props) {
  const amounts = soldText(sold)
  return amounts.map((amount, index) => (
    <Fragment key={index}>
      {index > 0 ? SOLD_SEPARATOR : null}
      <span className={`nowrap ${amountClassName}`}>
        {amount}
        {index === amounts.length - 1 ? suffix : null}
      </span>
    </Fragment>
  ))
}
