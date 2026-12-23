/**
 * One line of the sale in progress, drawn from props only: what it shows is `saleLineStateOf`'s `LineState`,
 * decided by the host; nothing here computes money, reads the typed quantity or reads state.
 *
 * `SaleLine` is the whole line: the Product's button (named `TEXT.lineOpenDetail`), the price, the
 * `QuantityField`, the line's total and, under them, the sentence of a Product that is gone. The list item
 * around it is the host's. The total always sits outside the button, whose accessible name would hide it.
 *
 * Two layouts share that wiring. `phone`: the name, the optional Stock hint and the price cell are inside the
 * button; the total shows only when the quantity is not 1. `register`: only the name is inside the button;
 * beside it the price of one unit, or the gift or special mark in its place, and under them the field with the
 * total, whatever the quantity.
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

/** A no-break space and a middle dot, decorative. */
const SEPARATOR = '\u00a0·'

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
  layout?: 'phone' | 'register'
  state: LineState
  /** The Product's Unit, `null` for a Product no longer offered: never a default one. */
  unit: Unit | null
  /** The quantity as typed, and whether its refusal may show. */
  text: string
  checked: boolean
  onTextChange: (text: string, checked: boolean) => void
}

export function SaleLine({ layout = 'phone', state, unit, text, checked, onTextChange, ...row }: SaleLineProps) {
  const money = useMoney()
  const refusalId = useId()
  const { price, total, decreaseOnly, refusalShown } = state
  const field = (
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
  )
  const refusal = refusalShown ? <FieldRefusal id={refusalId}>{instanceText('sales:newSale.lineProductGone')}</FieldRefusal> : null
  if (layout === 'register') {
    const mark = total === null ? null : total.mark
    return (
      <>
        <div className="nv-register__line-top">
          <NameButton name={row.name} onOpenLine={row.onOpenLine} />
          {mark === null ? (
            <PriceCell price={price} />
          ) : (
            <span className="nv-productos__precio">{mark === 'gift' ? SALES_TEXT.ruleGift : SALES_TEXT.ruleSpecial}</span>
          )}
        </div>
        <div className="nv-register__line-bottom">
          {field}
          {total === null ? null : <span className="nv-register__line-total cifra-n">{money.money(total.lineTotal)}</span>}
        </div>
        {refusal}
      </>
    )
  }
  return (
    <>
      {/* The row proper (name, price, field, total) is its own flex line; a refusal of the Product goes below it. */}
      <div className="nv-productos__linea">
        <SaleLineRow {...row} price={price} />
        {field}
        {total === null || total.quantityIsOne ? null : (
          <span className="nv-productos__total cifra-n">{money.money(total.lineTotal)}</span>
        )}
      </div>
      {refusal}
    </>
  )
}

/** The register's button: the name alone, and the "·" before the price held to the name's last character. */
function NameButton({ name, onOpenLine }: Pick<SaleLineRowProps, 'name' | 'onOpenLine'>) {
  const characters = Array.from(name)
  const last = characters.pop()
  return (
    <Boton variant="row" ariaLabel={TEXT.lineOpenDetail(name)} onClick={onOpenLine}>
      <span className="nv-register__line-name">
        {characters.join('')}
        <span className="nv-register__line-tail">
          {last}
          <span aria-hidden="true">{SEPARATOR}</span>
        </span>
      </span>
    </Boton>
  )
}

function SaleLineRow({ name, nameRange, stock, price, onOpenLine }: SaleLineRowProps) {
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
