/**
 * The panel's period block (`docs/product/results.md`, "Qué muestra cada pestaña"): the
 * "Vendiste..." headline and, on Semana and Mes only, the result figures. One DOM serves
 * the phone and the computer: the wrappers `.panel-periodo` and `.panel-cifras` and each
 * list figure's `.panel-lista__item` add no box below 900 px (`app.css`), so the phone
 * draws exactly what it drew before; a computer lays the same nodes out as a grid.
 *
 * Every figure is a `role="group"` named by its own label (`aria-labelledby`, an id from
 * `useId`), so a screen reader and a test reach a figure by its name, with its pending note
 * inside it. Nothing here computes, compares or sign-tests an amount: Ganancia and Caja
 * go through `money.signed`, the rest through `money.money`. No quantity sold is drawn here: it would add
 * up different Products (`docs/product/sold-quantity.md`).
 */

import type { TFunction } from 'i18next'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { CopyKey } from '../../i18n/resources.generated'
import type {
  PanelClosedPeriodView,
  PanelGiftCost,
  PanelPeriodBaseView,
  PanelTab,
} from '../../api/panel'
import { salesCount } from '../../format/counts'
import type { MoneyFormatter } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import { SHORTFALL_LABEL, COST_OF_GOODS_LABEL } from '../../copy/analysis'
import { reasonCostParts } from '../analisisCost'

const PENDING_NOTE = 'inicio:pendingCostNote'

/** Shortest and longest formatted figure the computer's card fits at a scaled size
 * (`app.css`, "Long figures"). */
const LARGO_MIN = 8
const LARGO_MAX = 14

/** The `data-largo` of a value span: the code-point length of the already formatted string,
 * clamped to 8-14, absent below 8. It says a length only, never an amount or a sign, so
 * the stylesheet can shrink a long figure to fit its card. */
function largoOf(formatted: string): string | undefined {
  const length = [...formatted].length
  return length < LARGO_MIN ? undefined : String(Math.min(length, LARGO_MAX))
}

const SALES_HEADING = {
  today: 'inicio:vendisteHoy',
  week: 'inicio:vendisteEstaSemana',
  month: 'inicio:vendisteEsteMes',
} as const satisfies Record<PanelTab, CopyKey>

/** One list figure, ready to draw. */
interface ListFigure {
  key: string
  label: string
  value: string
  pending: boolean
}

/** The list figures in results.md's order: the stock shortfall when the period has one
 * (`null` otherwise), then one line per withdrawal reason exactly as the API answers
 * them, right before Gastos. A fully pending reason has no amount, so it reads as its
 * quantities without cost, each in its own Unit, never `$ 0`. */
function listFigures(period: PanelClosedPeriodView, money: MoneyFormatter, t: TFunction): ListFigure[] {
  const shortfall = period.shortfall
  const shortfallLines: ListFigure[] =
    shortfall === null
      ? []
      : [{ key: 'shortfall', label: SHORTFALL_LABEL, value: money.money(shortfall.amount), pending: shortfall.pending }]
  const reasonLines: ListFigure[] = period.withdrawals.map((line) => {
    const { amount, marker } = reasonCostParts(line, money)
    return {
      key: `reason-${line.reason_id}`,
      label: line.name,
      value: amount ?? marker,
      pending: line.pending,
    }
  })
  const costLines = [...shortfallLines, ...reasonLines]
  return [
    { key: 'gifted', label: t('inicio:regalaste'), value: giftCostValue(period.gift_cost, money, t), pending: period.gift_cost.any_pending },
    {
      key: 'cost_of_goods',
      label: COST_OF_GOODS_LABEL,
      value: money.money(period.cost_of_goods),
      pending: period.pending_cost,
    },
    ...costLines,
    { key: 'expenses', label: t('common:expenses'), value: money.money(period.expenses), pending: false },
    { key: 'purchases', label: t('common:flowerPurchases'), value: money.money(period.purchases), pending: false },
  ]
}

/** The count of Sales, and their average when there are Sales: the whole subtitle. */
function salesLead(period: PanelPeriodBaseView, money: MoneyFormatter, t: TFunction): string {
  const count = salesCount(t, period.sales_count)
  return period.average_sale === null
    ? count
    : t('inicio:n0Promedio12', { sales: count, amount: money.money(period.average_sale) })
}

function Headline({ tab, period }: { tab: PanelTab; period: PanelPeriodBaseView }) {
  const money = useMoney()
  const { t } = useTranslation()
  return (
    <div className="panel-ventas">
      <span className="rotulo">{t(SALES_HEADING[tab])}</span>
      <span className="cifra-xl">{money.money(period.sales)}</span>
      <span className="pie">
        <span className="nowrap">{salesLead(period, money, t)}</span>
      </span>
    </div>
  )
}

/** The Gifts' cost as the "You gave away" figure reads it: the Money amount, or "without
 * cost" when every gram given is still pending (`amount` is `null`), never a Money zero for
 * an unknown. The only place that figure is turned into text. */
function giftCostValue(gift: PanelGiftCost, money: MoneyFormatter, t: TFunction): string {
  return gift.amount === null ? t('inicio:giftsWithoutCost') : money.money(gift.amount)
}

/** Hoy's period or one of the closed periods, told apart by `tab`. */
export type PeriodPanelProps =
  | { tab: 'today'; period: PanelPeriodBaseView }
  | { tab: Exclude<PanelTab, 'today'>; period: PanelClosedPeriodView }

/** The headline of any tab, with the figures beside it on Semana and Mes. */
export default function PeriodPanel(props: PeriodPanelProps) {
  if (props.tab === 'today') {
    return (
      <div className="panel-periodo">
        <Headline tab={props.tab} period={props.period} />
      </div>
    )
  }
  return <PeriodFigures tab={props.tab} period={props.period} />
}

/** Semana's and Mes's result figures; Hoy never draws them (results.md), and the type
 * keeps it out. */
export function PeriodFigures({
  tab,
  period,
}: {
  tab: Exclude<PanelTab, 'today'>
  period: PanelClosedPeriodView
}) {
  const money = useMoney()
  const { t } = useTranslation()
  return (
    <div className="panel-periodo panel-periodo--con-cifras">
      <Headline tab={tab} period={period} />
      <div className="panel-cifras">
        <div className="panel-lista">
          {listFigures(period, money, t).map(({ key, label, value, pending }) => (
            <ListItem key={key} label={label} value={value} pending={pending} />
          ))}
        </div>

        <div className="panel-resultados">
          <ResultCell
            label={t('common:profit')}
            value={money.signed(period.profit)}
            accent
            pending={period.profit_pending}
          />
          <ResultCell label={t('common:cash')} value={money.signed(period.cash)} accent={false} pending={false} />
        </div>
      </div>
    </div>
  )
}

function ListItem({ label, value, pending }: { label: string; value: string; pending: boolean }) {
  const labelId = useId()
  const { t } = useTranslation()
  return (
    <div className="panel-lista__item" role="group" aria-labelledby={labelId}>
      <div className="panel-lista__fila">
        <span id={labelId}>{label}</span>
        <span className="panel-lista__valor cifra-s" data-largo={largoOf(value)}>
          {value}
        </span>
      </div>
      {pending && <span className="pie">{t(PENDING_NOTE)}</span>}
    </div>
  )
}

function ResultCell({
  label,
  value,
  accent,
  pending,
}: {
  label: string
  value: string
  accent: boolean
  pending: boolean
}) {
  const labelId = useId()
  const { t } = useTranslation()
  return (
    <div className="panel-resultados__celda" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="rotulo">
        {label}
      </span>
      <span
        className={accent ? 'panel-resultados__valor panel-resultados__valor--acento cifra-s' : 'panel-resultados__valor cifra-s'}
        data-largo={largoOf(value)}
      >
        {value}
      </span>
      {pending && <span className="pie">{t(PENDING_NOTE)}</span>}
    </div>
  )
}
