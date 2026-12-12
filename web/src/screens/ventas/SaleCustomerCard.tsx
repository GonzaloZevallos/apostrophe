/**
 * `SaleCustomerCard`: who bought the Sale, when and where it stands on being paid. It fetches
 * nothing and works nothing out: the payment block draws the API's own figures through
 * `paymentBlockView`, the date line is exactly `formatWeekdayDay`, and the name is plain text,
 * never a link. An unpaid or part-paid Sale puts what is still owed first, then who bought it; a
 * paid or unknown one reads who bought it, then the sentence. The order is the DOM's, never CSS
 * `order`. With no Customer it draws the person icon in the same circle and, only when `onAssign`
 * is given, an Assign customer button below the payment text. `SaleCustomerCardSkeleton` is the same
 * card while the sale loads: the card's own classes with a block where each text goes, in the
 * order of an unpaid Sale (the owed figure and its sentence first), and nothing readable.
 */

import { useTranslation } from 'react-i18next'
import type { Sale } from '../../api/sales'
import Avatar from '../../components/Avatar'
import Boton from '../../components/Boton'
import Icono from '../../components/Icono'
import { formatWeekdayDay } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { figureChOf } from '../clientes/figureCh'
import { paymentBarStyle, paymentBlockText, paymentBlockView, type PaymentBlockView } from './salePayment'
import './SaleCustomerCard.css'

export interface SaleCustomerCardProps {
  customerName: string | null
  /** The sale's ISO date. */
  date: string
  language: string
  payment: Pick<Sale, 'payment_state' | 'still_owed' | 'paid' | 'total' | 'payment_method'>
  onAssign?: () => void
  assignDisabled: boolean
}


function Sentence({ text, covered }: { text: string; covered: string | null }) {
  if (covered === null) return <>{text}</>
  const [before, after, ...rest] = text.split(covered)
  if (before === undefined || after === undefined || rest.length > 0) return <>{text}</>
  return (
    <>
      {before}
      <span className="sale-payment-block__covered">{covered}</span>
      {after}
    </>
  )
}

/** The Paid sentence ends with the Payment method's name, seller data of any length: it is its own element, the only one allowed to break anywhere. */
function PaidSentence({ text, method }: { text: string; method: string | null }) {
  if (method === null || !text.endsWith(method)) return <>{text}</>
  return (
    <>
      {text.slice(0, text.length - method.length)}
      <span className="sale-payment-line__method">{method}</span>
    </>
  )
}

export default function SaleCustomerCard({
  customerName,
  date,
  language,
  payment,
  onAssign,
  assignDisabled,
}: SaleCustomerCardProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const view: PaymentBlockView = paymentBlockView(payment, money)
  const text = paymentBlockText(t, view)
  const owedFirst = view.variant === 'unpaid' || view.variant === 'part_paid'

  const who = (
    <div className="sale-customer-card__who">
      {customerName === null ? (
        <span className="avatar" aria-hidden="true">
          <Icono nombre="clientes" />
        </span>
      ) : (
        <Avatar name={customerName} />
      )}
      <div className="sale-customer-card__text">
        <span className="sale-customer-card__name">{customerName ?? t('sales:detail.customer.none')}</span>
        <span className="sale-customer-card__date rotulo">{formatWeekdayDay(date, language)}</span>
      </div>
    </div>
  )

  return (
    <section className="sale-customer-card">
      {owedFirst && (
        <>
          <div className="sale-payment-block" style={{ '--figure-ch': figureChOf(money.format) }}>
            <span className="sale-payment-block__figure">{view.owed}</span>
            <span className="sale-payment-block__sentence">
              <Sentence text={text} covered={view.covered} />
            </span>
          </div>
          {view.variant === 'part_paid' && (
            <span className="sale-payment-bar" aria-hidden="true" style={paymentBarStyle(view)}>
              <span className="sale-payment-bar__fill" />
            </span>
          )}
        </>
      )}
      {who}
      {view.variant === 'paid' && (
        <div className="sale-payment-line">
          <span className="sale-payment-line__icon" aria-hidden="true">
            <Icono nombre="hecho" />
          </span>
          <span className="sale-payment-line__sentence">
            <PaidSentence text={text} method={view.method} />
          </span>
        </div>
      )}
      {view.variant === 'unknown' && (
        <div className="sale-payment-line">
          <Icono nombre="atencion" />
          <span className="sale-payment-line__sentence">{text}</span>
        </div>
      )}
      {customerName === null && onAssign !== undefined && (
        <Boton variant="secondary" icon="personaMas" disabled={assignDisabled} onClick={onAssign}>
          {t('sales:detail.assignCustomer')}
        </Boton>
      )}
    </section>
  )
}

/** The card while the sale loads: aria-hidden, no text, no figure; a block one line high where each text goes. */
export function SaleCustomerCardSkeleton() {
  const money = useMoney()
  return (
    <section className="sale-customer-card sale-customer-card--skeleton" aria-hidden="true">
      <div className="sale-payment-block" style={{ '--figure-ch': figureChOf(money.format) }}>
        <span className="sale-payment-block__figure sale-customer-card__block" />
        <span className="sale-payment-block__sentence sale-customer-card__block" />
      </div>
      <div className="sale-customer-card__who">
        <span className="avatar" />
        <div className="sale-customer-card__text">
          <span className="sale-customer-card__name sale-customer-card__block" />
          <span className="sale-customer-card__date sale-customer-card__block" />
        </div>
      </div>
    </section>
  )
}
