/**
 * `SaleDetailCard`: what the Sale held, mounted by `VentaDetalle`. Each line has two rows and nothing
 * is shortened: the full Product name (it wraps) with the line total, then "quantity × price" in
 * muted text followed by the Pricing rule's word (`ReglaMarca`; a list line has none, a Customer-type
 * line shows the name stored on the line and may wrap). Then Shipping charged when there is any, the
 * Total and the Note. It fetches nothing and recomputes nothing: every figure is the recorded one, in
 * the Business's Money format.
 */

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { SaleLine } from '../../api/sales'
import ReglaMarca from '../../components/ReglaMarca'
import { formatQuantity } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import './SaleDetailCard.css'

export type SaleDetailCardLine = Pick<
  SaleLine,
  'product_name' | 'quantity' | 'price_per_gram' | 'pricing_rule' | 'customer_type_name' | 'line_total'
>

export interface SaleDetailCardProps {
  lines: SaleDetailCardLine[]
  shipping_charged: number
  total: number
  note: string | null
}

export default function SaleDetailCard({ lines, shipping_charged, total, note }: SaleDetailCardProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const headingId = useId()

  return (
    <section className="sale-detail-card" aria-labelledby={headingId}>
      <h2 id={headingId} className="rotulo">
        {t('sales:detail.heading')}
      </h2>
      <ul className="sale-detail-card__lines">
        {lines.map((line, index) => (
          // Two lines can share a product (a gift line beside a paid one): the position is unique.
          <li key={index} className="sale-detail-card__line">
            <span className="sale-detail-card__name">{line.product_name}</span>
            <span className="sale-detail-card__figure sale-detail-card__line-total cifra-s">
              {money.money(line.line_total)}
            </span>
            <div className="sale-detail-card__rule-row">
              <span className="sale-detail-card__figure sale-detail-card__price cifra-n">
                {`${formatQuantity(Math.round(Number(line.quantity) * 100))} × ${money.money(line.price_per_gram)}`}
              </span>
              <ReglaMarca rule={line.pricing_rule} typeName={line.customer_type_name} />
            </div>
          </li>
        ))}
      </ul>
      <dl className="sale-detail-card__summary">
        {shipping_charged > 0 && (
          <>
            <dt className="rotulo">{t('sales:detail.shipping')}</dt>
            <dd className="sale-detail-card__figure cifra-s">{money.money(shipping_charged)}</dd>
          </>
        )}
        <dt className="rotulo">{t('sales:detail.total')}</dt>
        <dd className="sale-detail-card__figure cifra-xl">{money.money(total)}</dd>
      </dl>
      {note !== null && note.trim() !== '' && <p className="sale-detail-card__note">{note}</p>}
    </section>
  )
}
