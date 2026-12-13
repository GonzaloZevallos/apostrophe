/**
 * `SaleCard`: one Sale in the Sales list, one link to the sale. It reads only the sale's own
 * `payment_state`, `still_owed`, `total`, `lines`, customer name, `id` and `date` (never
 * `still_owing`, the Payments, a VIP flag or the Customer's Balance, and never the clock). The
 * accessible name carries the chip's own sentence from `salePayment.ts`. The first line's quantity is
 * written in that line's own Unit (`formatQuantity` on the line's `unit`, a gram line included); a
 * quantity the wire cannot be read as is left out with its `×`, never shown as a guess. Not on any
 * screen yet.
 */

import { useTranslation } from 'react-i18next'
import type { Sale } from '../../api/sales'
import InAppLink from '../../components/InAppLink'
import { hundredthsOfWire } from '../../domain/stockUnit'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { formatQuantity } from '../../format/quantity'
import { pathTo, SALE } from '../../routes'
import SalePaymentChip from './SalePaymentChip'
import { paymentText, paymentView } from './salePayment'

export interface SaleCardProps {
  sale: Sale
}

export default function SaleCard({ sale }: SaleCardProps) {
  const { t } = useTranslation()
  const money = useMoney()

  const first = sale.lines[0]
  const hundredths = first === undefined ? null : hundredthsOfWire(first.quantity)
  const quantityText = first === undefined || hundredths === null ? null : formatQuantity(hundredths, first.unit)
  const itemName = first?.product_name ?? ''
  const item = quantityText === null ? itemName : t('sales:card.item', { name: itemName, quantity: quantityText })
  const more = sale.lines.length > 1 ? t('sales:card.more', { count: sale.lines.length - 1 }) : null
  const customer = sale.customer?.name ?? t('sales:card.noCustomer')
  const total = money.money(sale.total)
  const payment = paymentText(t, paymentView(sale.payment_state, sale.still_owed, money))
  const name = t('sales:card.name', { customer, items: more === null ? item : `${item} ${more}`, payment, total })

  return (
    <InAppLink className="sale-card" to={pathTo(SALE, { id: sale.id })} aria-label={name}>
      <span className="sale-card__name">{customer}</span>
      <span className="sale-card__items">
        <span className="sale-card__item-name">{itemName}</span>
        {quantityText !== null && (
          <>
            {' '}
            <span className="sale-card__item-quantity">
              {t('sales:card.times')} {quantityText}
            </span>
          </>
        )}
        {more !== null && (
          <>
            {' '}
            <span className="sale-card__more">{more}</span>
          </>
        )}
      </span>
      <span className="sale-card__total cifra-n">{total}</span>
      <SalePaymentChip state={sale.payment_state} stillOwed={sale.still_owed} />
      <span className="sale-card__date">{formatDateShort(sale.date)}</span>
    </InAppLink>
  )
}
