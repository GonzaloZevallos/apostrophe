/**
 * One line of the sale in progress, drawn from props only: what it shows is `lineStateOf`'s `LineState`, decided
 * by the host; nothing here computes money, reads the typed quantity or reads state.
 *
 * `SaleLine` is the whole line: the row button, the `QuantityField`, the line's total when the quantity is not 1
 * and, under them, the sentence of a Product that is gone. The list item around it is the host's. The total sits
 * outside the button, whose accessible name would hide it.
 *
 * `SaleLineRow` (the default export) is the row button alone (named `TEXT.lineOpenDetail`): the Product's name,
 * its optional Stock hint and its price cell.
 */

import { useId } from 'react'
import Boton from '../../components/Boton'
import FieldRefusal from '../../components/FieldRefusal'
import Icono from '../../components/Icono'
import Loading from '../../components/Loading'
import { QuantityField } from '../../components/QuantityField'
import { SALES_TEXT } from '../../copy/sales'
import type { Unit } from '../../domain/units'
import { useMoney } from '../../format/moneyContext'
import { instanceText } from '../../i18n/instanceText'
import type { LinePriceShown, LineState } from '../../sales/newSaleView'

const TEXT = SALES_TEXT.newSale

interface SaleLineRowProps {
  name: string
  /** The part of the name to highlight (a search match), or `null`. */
  nameRange: readonly [number, number] | null
  /** The Stock hint, or `null` for none. */
  stock: string | null
  price: LinePriceShown
  onOpenLine: () => void
}

function PriceCell({ price }: { price: LinePriceShown }) {
  const money = useMoney()
  switch (price.kind) {
    case 'noPrice':
      return (
        <span className="nv-productos__precio nv-productos__precio--sin cifra-n">
          <span className="aviso-ambar__icono">
            <Icono nombre="atencion" />
          </span>
          {TEXT.lineNoPrice}
        </span>
      )
    case 'loading':
      return (
        <span className="nv-productos__precio cifra-n">
          <Loading compacto />
        </span>
      )
    case 'price':
      return <span className="nv-productos__precio cifra-n">{money.money(price.pricePerGram)}</span>
    default: {
      const unreachable: never = price
      return unreachable
    }
  }
}

interface SaleLineProps extends Omit<SaleLineRowProps, 'price'> {
  state: LineState
  /** The Product's Unit, `null` for a Product no longer offered: never a default one. */
  unit: Unit | null
  /** The quantity as typed, and whether its refusal may show. */
  text: string
  checked: boolean
  onTextChange: (text: string, checked: boolean) => void
}

export function SaleLine({ state, unit, text, checked, onTextChange, ...row }: SaleLineProps) {
  const money = useMoney()
  const refusalId = useId()
  const { price, total, decreaseOnly, refusalShown } = state
  return (
    <>
      {/* The row proper (name, price, field, total) is its own flex line; a refusal of the Product goes below it. */}
      <div className="nv-productos__linea">
        <SaleLineRow {...row} price={price} />
        <QuantityField
          unit={unit}
          productName={row.name}
          text={text}
          checked={checked}
          floor="positive"
          readOnly={false}
          decreaseOnly={decreaseOnly}
          decreaseName={TEXT.productDecrease(row.name)}
          increaseName={TEXT.productIncrease(row.name)}
          onTextChange={onTextChange}
        />
        {total === null || total.quantityIsOne ? null : (
          <span className="nv-productos__total cifra-n">{money.money(total.lineTotal)}</span>
        )}
      </div>
      {refusalShown ? <FieldRefusal id={refusalId}>{instanceText('sales:newSale.lineProductGone')}</FieldRefusal> : null}
    </>
  )
}

export default function SaleLineRow({ name, nameRange, stock, price, onOpenLine }: SaleLineRowProps) {
  return (
    <span className="nv-productos__abrir">
      <Boton variant="row" ariaLabel={TEXT.lineOpenDetail(name)} onClick={onOpenLine}>
        <span className="nv-productos__datos">
          <span className="nv-productos__nombre">
            {nameRange === null ? (
              name
            ) : (
              <>
                {name.slice(0, nameRange[0])}
                <mark className="nv-productos__marca">{name.slice(nameRange[0], nameRange[1])}</mark>
                {name.slice(nameRange[1])}
              </>
            )}
          </span>
          {stock === null ? null : <span className="nv-productos__stock">{stock}</span>}
        </span>
        <PriceCell price={price} />
      </Boton>
    </span>
  )
}
