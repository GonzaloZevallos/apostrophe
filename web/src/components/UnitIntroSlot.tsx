/**
 * `UnitIntroSlot`: the one-cell slot that holds a Unit's intro line. It renders `render(unit)` for all
 * seven Units, one child each (mapped from `UNITS`, never a literal list), every child in the same grid
 * cell, so the slot is as tall as the tallest intro whatever the Unit is. Only the ready Unit's child is
 * exposed; the other six, and all seven while the Unit is still unknown (`null`), carry
 * `aria-hidden="true"`, and that attribute alone hides them in the CSS (`.unit-intro`), so the height
 * never depends on the Unit and nothing moves when the Unit becomes known.
 */

import type { ReactNode } from 'react'
import type { Unit } from '../domain/units'
import { UNITS } from './fixedSets'

interface Props {
  /** The ready Unit, or null while it is not known yet. */
  unit: Unit | null
  render: (unit: Unit) => ReactNode
}

export default function UnitIntroSlot({ unit, render }: Props) {
  return (
    <div className="unit-intro">
      {UNITS.map((option) => (
        <div key={option.value} aria-hidden={option.value === unit ? undefined : true}>
          {render(option.value)}
        </div>
      ))}
    </div>
  )
}
