/**
 * `Ventas` (`sales.md`, "On screen: Sales"): Hoy · Semana · Mes · Fechas (the week
 * runs Monday to Sunday), all computed only through `format/dates.ts`'s period
 * helpers from `me.today` (plan, invariants) — never `new Date()`. The period's
 * total and count are the sum and the number of the sales the list itself shows,
 * never a separate figure.
 *
 * The list is one `SaleCard` per sale, at every width. What a card shows, and how it
 * reads the Payment state, is owned by `docs/product/payment-state.md`: this screen
 * reads none of a sale's payment fields, grams or customer flags itself.
 */

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useOutletContext } from 'react-router'
import PhoneHeaderRow from '../../components/PhoneHeaderRow'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { listSales } from '../../api/sales'
import ErrorGenerico from '../../components/ErrorGenerico'
import { readFeedback } from '../../components/feedback'
import Notice from '../../components/Notice'
import { type FixedValue, SALES_PERIODS } from '../../components/fixedSets'
import Pestanas from '../../components/Pestanas'
import SinConexion from '../../components/SinConexion'
import { type DateRange, monthRange, todayRange, weekRange } from '../../format/dates'
import { SALES_TEXT } from '../../copy/sales'
import { useTranslation } from 'react-i18next'
import { LoadingLista } from '../../components/Loading'
import SaleCard from './SaleCard'
import SalesSectionHeader from './SalesSectionHeader'
import { salesSums } from './salesSums'
import { salesView, usableRange } from './salesView'
import { EMPTY_STATE_KEYS } from '../../copy/emptyStates'
import { useViewport } from '../../shell/useViewport'
import { COMMON_TEXT } from '../../copy/common'
import ContentArea from '../../components/ContentArea'

export type Period = FixedValue<typeof SALES_PERIODS>

function rangeFor(period: Period, today: string, custom: DateRange): DateRange {
  if (period === 'hoy') return todayRange(today)
  if (period === 'semana') return weekRange(today)
  if (period === 'mes') return monthRange(today)
  return custom
}

export default function Ventas() {
  const { t } = useTranslation()
  const me = useOutletContext<Me>()
  const location = useLocation()
  const [feedback] = useState(() => readFeedback(location.state))
  const [period, setPeriod] = useState<Period>('hoy')
  const [custom, setCustom] = useState<DateRange>(() => monthRange(me.today))
  // The phone's equal-cells fit is opt-in; the computer keeps `VentasCompu`'s plain tab list.
  const computer = useViewport() === 'computer'

  const range = rangeFor(period, me.today, custom)

  const usable = usableRange(range)
  // Deliberately no `placeholderData` and no `keepPreviousData`: a new key must never show the
  // previous view's cards or figures. A re-read of the same key keeps what is on screen.
  const query = useQuery({
    queryKey: keys.sales(range.start, range.end),
    queryFn: () => listSales(range.start, range.end),
    enabled: usable,
  })

  const view = salesView(usable, query)
  const figures =
    view.kind === 'loaded' ? salesSums(view.sales) : view.kind === 'empty' ? salesSums([]) : null
  const viewName = SALES_PERIODS.find((entry) => entry.value === period)?.label() ?? ''

  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo">
        <div className="ventas__cabecera">
          {computer ? (
            <span className="encabezado__titulo">{COMMON_TEXT.sales}</span>
          ) : (
            <PhoneHeaderRow text={COMMON_TEXT.sales} look="title" as="span" />
          )}

          <Pestanas
            items={SALES_PERIODS}
            value={period}
            onChange={setPeriod}
            ariaLabel={COMMON_TEXT.period}
            ajuste={computer ? undefined : 'celdas'}
          />
        </div>

        <SalesSectionHeader viewName={viewName} figures={figures} loading={view.kind === 'loading'} />

        {feedback !== null && <Notice {...feedback} />}

        {period === 'fechas' && (
          <div className="periodos__fechas">
            <label className="campo">
              <span className="campo__rotulo">{SALES_TEXT.from}</span>
              <input
                className="campo__input"
                type="date"
                aria-label={SALES_TEXT.from}
                value={custom.start}
                max={custom.end}
                onChange={(event) =>
                  setCustom((previous) => ({ ...previous, start: event.target.value }))
                }
              />
            </label>
            <label className="campo">
              <span className="campo__rotulo">{SALES_TEXT.to}</span>
              <input
                className="campo__input"
                type="date"
                aria-label={SALES_TEXT.to}
                value={custom.end}
                min={custom.start}
                onChange={(event) =>
                  setCustom((previous) => ({ ...previous, end: event.target.value }))
                }
              />
            </label>
          </div>
        )}

        {view.kind === 'failed' && (view.offline ? <SinConexion /> : <ErrorGenerico />)}

        {view.kind === 'loading' && <LoadingLista label={t('sales:loading.label')} />}

        {view.kind === 'empty' && (
          <span className="campo__rotulo" data-copy="emptyLine">
            {t(EMPTY_STATE_KEYS.salesList)}
          </span>
        )}

        {view.kind === 'loaded' && (
          <div className="sale-card-list">
            {view.sales.map((sale) => (
              <SaleCard key={sale.id} sale={sale} />
            ))}
          </div>
        )}
      </div>
    </ContentArea>
  )
}
