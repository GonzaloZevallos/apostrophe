/**
 * One line of the sale in progress: the row button (named `TEXT.lineOpenDetail`) with the Product's name, its
 * optional Stock hint and its price cell. Drawn from props only: what the price cell shows is `lineStateOf`'s
 * `price`, decided by the host; the row computes no money and reads no state. The quantity field and a refusal
 * sentence are the host's, beside this row.
 */

import Boton from '../../components/Boton'
import Icono from '../../components/Icono'
import Loading from '../../components/Loading'
import { SALES_TEXT } from '../../copy/sales'
import { useMoney } from '../../format/moneyContext'
import type { LinePriceShown } from '../../sales/newSaleView'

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
