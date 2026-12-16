/**
 * A Sold list as text: each amount of `soldText` in an inline span that never breaks inside, the spans
 * joined by `SOLD_SEPARATOR` as plain text, and the optional suffix inside the last span. The plain
 * space `soldText` writes keeps an all-gram `textContent` byte-identical to what a screen shows today.
 */

import { Fragment } from 'react'
import { SOLD_SEPARATOR, soldText, type SoldEntry } from './soldQuantity'
import type { Unit } from '../domain/units'

interface Props {
  readonly list: readonly SoldEntry[]
  readonly productUnits: readonly Unit[]
  readonly suffix?: string
}

export function SoldQuantity({ list, productUnits, suffix = '' }: Props) {
  const amounts = soldText(list, productUnits)
  return amounts.map((amount, index) => (
    <Fragment key={index}>
      {index > 0 ? SOLD_SEPARATOR : null}
      <span className="nowrap">
        {amount}
        {index === amounts.length - 1 ? suffix : null}
      </span>
    </Fragment>
  ))
}
