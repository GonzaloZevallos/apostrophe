/**
 * `QuantityStepper`: the large "- N +" control of a stock quantity. Presentation only: the rules of
 * a step (what comes next, which button is off) are `stepQuantity`'s, and the field shows what was
 * typed until a step replaces it with `formatQuantityInput`. A button that cannot step is disabled,
 * never hidden.
 */

import { useId } from 'react'
import { SALE_BILL_TEXT } from '../copy/sales'
import { STOCK_TEXT } from '../copy/stock'
import { stepQuantity, type StockOrigin } from '../domain/stepQuantity'
import { formatQuantityInput, parseQuantityInput, STOCK_UNIT, type Hundredths } from '../domain/stockUnit'
import Boton from './Boton'

interface QuantityStepperProps {
  origin: StockOrigin
  /** The text of the field, as typed or as a step left it. */
  value: string
  onChange: (text: string) => void
}

/** The unit's label: `labelKey` names any entry of the bill copy, and only a plain text is a label. */
function unitLabel(): string {
  const label = SALE_BILL_TEXT[STOCK_UNIT.labelKey]
  return typeof label === 'string' ? label : ''
}

export default function QuantityStepper({ origin, value, onChange }: QuantityStepperProps) {
  const unitId = useId()
  const step = stepQuantity(origin, parseQuantityInput(value))
  const stepTo = (next: Hundredths | null) => {
    if (next !== null) onChange(formatQuantityInput(next))
  }
  return (
    <div className="cantidad-stepper">
      <Boton variant="link" ariaLabel={STOCK_TEXT.oneLess} disabled={!step.canStepDown} onClick={() => stepTo(step.down)}>
        −
      </Boton>
      <input
        className="campo__input cantidad-stepper__input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-labelledby={unitId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span id={unitId} className="cantidad-stepper__unidad">
        {unitLabel()}
      </span>
      <Boton variant="link" ariaLabel={STOCK_TEXT.oneMore} disabled={!step.canStepUp} onClick={() => stepTo(step.up)}>
        +
      </Boton>
    </div>
  )
}
