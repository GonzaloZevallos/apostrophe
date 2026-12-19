/**
 * `LockedStockFields`: the locked Stock entry form's fields, top to bottom (Onboarding's Opening stock
 * step): the Unit intro slot, the Product's name with its help line, the quantity row, the read-only date
 * row, the Opening stock chip and the total cost. It is presentational: it takes values and nodes and
 * never queries, never reads the Unit from the lists and never counts a loading state; `StockEntryForm`
 * decides all of that once and passes the results down.
 */

import type { ReactNode } from 'react'
import UnitIntroSlot from '../components/UnitIntroSlot'
import { STOCK_ENTRY_ORIGINS } from '../components/fixedSets'
import { COMMON_TEXT } from '../copy/common'
import type { Unit } from '../domain/units'
import { formatDate } from '../format/dates'

interface Props {
  /** The field's ready Unit, or null while it is not known. */
  unit: Unit | null
  /** The host's intro for a Unit; with none, no slot is drawn. */
  lockedIntro?: (unit: Unit) => ReactNode
  /** The Product's name: what the step fixed, or the list's. Never empty. */
  productName: string
  /** The "It has {quantity} today" line, or false when it does not show. */
  productHelp: ReactNode
  /** The quantity row, full width. */
  quantityRow: ReactNode
  today: string
  /** The total cost row, with its hint. */
  cost: ReactNode
}

export default function LockedStockFields({ unit, lockedIntro, productName, productHelp, quantityRow, today, cost }: Props) {
  return (
    <>
      {lockedIntro !== undefined && <UnitIntroSlot unit={unit} render={lockedIntro} />}
      <div className="campo">
        <span className="campo__rotulo">{COMMON_TEXT.variety}</span>
        <span className="campo__valor">{productName}</span>
        {productHelp}
      </div>
      {quantityRow}
      <div className="campo">
        <span className="campo__rotulo">{COMMON_TEXT.date}</span>
        <span className="campo__valor">{formatDate(today, today)}</span>
      </div>
      <div className="campo">
        <div className="origen-pildoras">
          {STOCK_ENTRY_ORIGINS.filter((option) => option.value === 'opening_stock').map((option) => (
            <span key={option.value} className="pildora pildora--activa pildora--fija">
              {option.label()}
            </span>
          ))}
        </div>
      </div>
      {cost}
    </>
  )
}
