/**
 * The sale bar of New sale: the status region (`role="status"`) with its one text, and Collect. Drawn from
 * props only: `bar` is `saleBarState`'s, decided by the host. Collect exists only in the `total` state, is never
 * drawn disabled, and is a sibling of the status region, never inside it.
 */

import Boton from '../../components/Boton'
import Loading from '../../components/Loading'
import { SALES_TEXT } from '../../copy/sales'
import { useMoney } from '../../format/moneyContext'
import type { CompleteSale } from '../../sales/newSalePricing'
import type { SaleBarState } from '../../sales/newSaleView'

const TEXT = SALES_TEXT.newSale

interface SaleBarProps {
  bar: SaleBarState
  lineCount: number
  onCollect: (sale: CompleteSale) => void
}

/** The status region's content: the copy text, with the total's figure in a figure element that never splits. */
function BarText({ bar, lineCount, figure }: { bar: SaleBarState; lineCount: number; figure: string | null }) {
  switch (bar.kind) {
    case 'empty':
      return <>{TEXT.addProductToCollect}</>
    case 'count':
      return <>{TEXT.itemsCount(lineCount)}</>
    case 'counting':
      return (
        <>
          {TEXT.itemsCount(lineCount)}
          <Loading compacto />
        </>
      )
    case 'total': {
      const shown = figure ?? ''
      const text = TEXT.itemsTotal(bar.n, shown)
      const at = text.lastIndexOf(shown)
      return (
        <>
          {text.slice(0, at)}
          <span className="cifra-m sale-bar__cifra">{shown}</span>
          {text.slice(at + shown.length)}
        </>
      )
    }
    default: {
      const unreachable: never = bar
      return unreachable
    }
  }
}

export default function SaleBar({ bar, lineCount, onCollect }: SaleBarProps) {
  const money = useMoney()
  return (
    <div className="sale-bar">
      <div className="sale-bar__estado" role="status">
        <BarText bar={bar} lineCount={lineCount} figure={bar.kind === 'total' ? money.money(bar.sale.totals.total) : null} />
      </div>
      {bar.kind === 'total' && (
        <Boton textOnly="submit" type="submit" onClick={() => onCollect(bar.sale)}>
          {SALES_TEXT.collectShort}
        </Boton>
      )}
    </div>
  )
}
