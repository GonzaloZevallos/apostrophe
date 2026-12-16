/** Where a quantity that cannot be shown goes: the Attention icon and the sentence, with no figure. */

import Icono from '../components/Icono'
import { STOCK_TEXT } from '../copy/stock'

export function QuantityCantBeShown() {
  return (
    <span className="fila-entrada__aviso">
      <Icono nombre="atencion" />
      {STOCK_TEXT.quantityCantBeShown}
    </span>
  )
}
