/**
 * The panel's body (`docs/product/results.md`, "Qué muestra cada pestaña"): the Hoy · Semana ·
 * Mes switch and what each tab draws, each figure straight from `GET /panel`
 * (`PanelAnswerView`). Nothing here computes, sorts or sign-tests an amount: ranges go through
 * `formatDateShort` only, Ganancia and Caja through `money.signed`.
 *
 * Hoy is only what can be acted on, top to bottom: sold today, the Te deben block, Lo que
 * te queda. The result figures (Ganancia, Caja, Costo de lo vendido, Faltante de stock,
 * Promoción, Consumo propio, Gastos, Regalaste, Compras de flores) belong to Semana and
 * Mes, which draw them above the same Te deben block and Lo que te queda.
 *
 * A low variety in Lo que te queda is a link to its page (`InAppLink`, so back returns
 * here); every other row is plain text. Te deben's "Cobrar a <name>" opens Registrar cobro
 * for that customer, and the block refreshes because `Inicio` re-fetches `/panel` on every
 * mount.
 */

import { CUSTOMER, CUSTOMERS, VARIETY, paymentLink, pathTo } from '../../routes'
import { OWED_PLACE } from '../../components/useReturnToPlace'
import InAppLink from '../../components/InAppLink'
import BotonLink from '../../components/BotonLink'
import MarcaEstado from '../../components/MarcaEstado'
import { type FixedValue, HOME_PERIODS } from '../../components/fixedSets'
import Pestanas from '../../components/Pestanas'
import { assertType, type Equal } from '../../components/typeEquals'
import type {
  PanelAnswerView,
  PanelDebts,
  PanelPeriodBaseView,
  PanelTab,
  PanelVarietyOut,
} from '../../api/panel'
import { salesOwingCount } from '../../format/counts'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import ErrorGenerico from '../../components/ErrorGenerico'
import { detailFor, HOME_SOLD_OUT_WORDING, sideNoteFor, unitOf } from '../../stock/detail'
import { quantityText } from '../../stock/quantityText'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { EMPTY_STATE_KEYS } from '../../copy/emptyStates'
import PeriodPanel, { type PeriodPanelProps } from './PeriodFigures'

assertType<Equal<FixedValue<typeof HOME_PERIODS>, PanelTab>>()

function rangeLabel(tab: PanelTab, period: PanelPeriodBaseView, t: TFunction): string {
  if (tab === 'today') return t('common:todayWith', { date: formatDateShort(period.start) })
  return `${formatDateShort(period.start)} – ${formatDateShort(period.end)}`
}

/** Each tab's own period, typed as that tab's: Hoy carries the gifted quantity, Semana and
 * Mes the Gifts' cost. */
function periodProps(panel: PanelAnswerView, tab: PanelTab): PeriodPanelProps {
  switch (tab) {
    case 'today':
      return { tab, period: panel.periods.today }
    case 'week':
      return { tab, period: panel.periods.week }
    case 'month':
      return { tab, period: panel.periods.month }
  }
}

export default function InicioPanel({
  panel,
  tab,
  onTab,
  today,
}: {
  panel: PanelAnswerView
  tab: PanelTab
  onTab: (tab: PanelTab) => void
  today: string
}) {
  const { t } = useTranslation()
  const props = periodProps(panel, tab)
  const { debts, stock } = panel
  const figures = stockFigures(stock)

  return (
    <>
      <div className="inicio__periodos">
        <Pestanas items={HOME_PERIODS} value={tab} onChange={onTab} ariaLabel={t('common:period')} />
        <span className="pie">{rangeLabel(tab, props.period, t)}</span>
      </div>

      <PeriodPanel {...props} />

      {/* Both columns full-width on the phone; side by side on a computer
          (`InicioCompu.dc.html`): CSS alone switches between them, the same way
          `Shell`'s own bar/rail does. */}
      <div className="panel-dos-columnas">
        <TeDebenBlock debts={debts} />

        <div>
          <span className="rotulo">{t('inicio:loQueTeQueda')}</span>
          {figures === null ? (
            <ErrorGenerico />
          ) : (
            <div className="lista-stock">
              {stock.map((variety, index) => (
                <StockRow key={variety.product_id} variety={variety} figure={figures[index] ?? null} today={today} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/** Each row's figure in its own Unit (`null` for a row with no entries, which shows a dash), or `null`
 * for the whole list when any row has no readable Unit or a row that shows a figure has none: the block
 * then shows the error state, never a figure in a Unit that was guessed. */
function stockFigures(stock: readonly PanelVarietyOut[]): (string | null)[] | null {
  const figures: (string | null)[] = []
  for (const variety of stock) {
    const unit = unitOf(variety)
    if (unit === null) return null
    if (variety.status === 'no_entries') {
      figures.push(null)
      continue
    }
    const figure = quantityText(variety.quantity, unit)
    if (figure === null) return null
    figures.push(figure)
  }
  return figures
}

/** One variety of Lo que te queda. A low one is a link to its page, not an action. */
function StockRow({ variety, figure, today }: { variety: PanelVarietyOut; figure: string | null; today: string }) {
  const sideNote = sideNoteFor(variety)
  const content = (
    <>
      <span className="fila-stock__encabezado">
        <span className="fila-stock__nombre">{variety.name}</span>
        <span className="fila-stock__cifras">
          <span className="fila-stock__gramos cifra-s">
            {figure ?? '—'}
          </span>
          {sideNote !== null && <span className="fila-stock__insignia"><span className="cifra-n">{sideNote}</span></span>}
        </span>
      </span>
      <span className="fila-stock__pie">
        <MarcaEstado estado={variety.status} />
        <span className="fila-stock__detalle">{detailFor(variety, today, HOME_SOLD_OUT_WORDING)}</span>
      </span>
    </>
  )
  if (variety.status !== 'low') return <div className="fila-stock">{content}</div>
  return (
    <InAppLink to={pathTo(VARIETY, { id: variety.product_id })} className="fila-stock fila-stock--enlace">
      {content}
    </InAppLink>
  )
}

function TeDebenBlock({ debts }: { debts: PanelDebts }) {
  const money = useMoney()
  const { t } = useTranslation()
  // `oldest` is a date-or-null, never an amount (review finding: deciding this from
  // `total_owed === 0` compared an API amount inside a screen, which the plan
  // invariant forbids) — the contract sets it to `null` exactly when nobody owes.
  if (debts.oldest === null) {
    return (
      <div className="bloque-deben">
        <span className="rotulo">{t('common:owedToYou')}</span>
        <span className="pie" tabIndex={-1} data-place={OWED_PLACE}>{t(EMPTY_STATE_KEYS.nobodyOwes)}</span>
      </div>
    )
  }

  return (
    <div className="bloque-deben">
      <InAppLink to={CUSTOMERS} className="bloque-deben__titulo" data-place={OWED_PLACE}>
        {t('common:owedToYou')}
      </InAppLink>
      <span className="cifra-xl">{money.money(debts.total_owed)}</span>
      <span className="pie bloque-deben__cuenta">{salesOwingCount(t, debts.sales_owing_count)}</span>
      <span className="pie bloque-deben__desde">{t('inicio:desde0', { date: formatDateShort(debts.oldest) })}</span>
      {debts.teaser.map((row) => (
        <div key={row.customer_id} className="bloque-deben__fila">
          <InAppLink to={pathTo(CUSTOMER, { id: row.customer_id })} className="bloque-deben__datos">
            <span className="bloque-deben__nombre">{row.name}</span>
            <span className="pie">
              <span className="monto-deuda cifra-n">{money.money(row.balance)}</span>
              {t('inicio:sinceDate', { date: formatDateShort(row.owing_since) })}
            </span>
          </InAppLink>
          <BotonLink
            icon="cobro"
            {...paymentLink(row.customer_id, 'home')}
            ariaLabel={t('common:collectFrom', { customer: row.name })}
          >
            {t('common:collect')}
          </BotonLink>
        </div>
      ))}
    </div>
  )
}
