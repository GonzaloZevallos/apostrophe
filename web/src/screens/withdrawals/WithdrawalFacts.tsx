/**
 * What a withdrawal's card shows of it: the heading, the reason by word, the date, the total, every
 * line and the note. The detail screen and the picture of it behind the edit sheet
 * (`WithdrawalDetailBehind`) draw it from here, so the two cannot drift. It holds no id and no `h1`.
 *
 * Every figure stands alone: each line reads in its own Unit through `quantityText`, and `total` is
 * the one text its caller made of `total_quantity_by_unit` (`null` when it cannot be read). The total
 * is never worked out from the lines, and a line is never filled in from the total.
 */

import type { Withdrawal } from '../../api/stock'
import { COMMON_TEXT } from '../../copy/common'
import { STOCK_TEXT } from '../../copy/stock'
import { formatDate } from '../../format/dates'
import { QuantityCantBeShown } from '../../stock/QuantityCantBeShown'
import { quantityText } from '../../stock/quantityText'

export default function WithdrawalFacts({
  withdrawal,
  today,
  total,
}: {
  withdrawal: Withdrawal
  today: string
  total: string | null
}) {
  return (
    <>
      <div className="encabezado-fila">
        <span className="encabezado__titulo">{COMMON_TEXT.withdrawal}</span>
      </div>
      <dl className="retiro__datos">
        <div className="retiro__dato">
          <dt className="campo__rotulo">{STOCK_TEXT.motivo}</dt>
          <dd>{withdrawal.reason_name}</dd>
        </div>
        <div className="retiro__dato">
          <dt className="campo__rotulo">{COMMON_TEXT.date}</dt>
          <dd>{formatDate(withdrawal.date, today)}</dd>
        </div>
        <div className="retiro__dato">
          <dt className="campo__rotulo">{STOCK_TEXT.withdrawalTotalLabel}</dt>
          <dd>{total === null ? <QuantityCantBeShown /> : <span className="cifra-n">{total}</span>}</dd>
        </div>
      </dl>
      <ul className="retiro__lineas" aria-label={COMMON_TEXT.varieties}>
        {withdrawal.lines.map((line, index) => {
          const quantity = quantityText(line.quantity, line.unit)
          return (
            // A variety may repeat in several lines with no merging: the position is the identity.
            <li key={index} className={quantity === null ? 'retiro__linea retiro__linea--sin-cifra' : 'retiro__linea'}>
              <span>{line.product_name}</span>
              {quantity === null ? <QuantityCantBeShown /> : <span className="cifra-n">{quantity}</span>}
            </li>
          )
        })}
      </ul>
      {withdrawal.note !== null && (
        <div className="retiro__dato">
          <span className="campo__rotulo">{COMMON_TEXT.note}</span>
          <span>{withdrawal.note}</span>
        </div>
      )}
    </>
  )
}
