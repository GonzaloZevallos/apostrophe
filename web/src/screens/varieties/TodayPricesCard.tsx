/**
 * The "Today's prices" card of a Product's page (`ProductoDetalle.dc.html`): the figures of the
 * Current price, one label and value per row. Presentational: it runs no query and holds no
 * control; `VarietyPage` builds the rows (`todayPriceRows`) and mounts it once, for the active and
 * the archived page alike. `rows` is `null` when there is no price today: the card then holds one
 * line and no figure.
 */

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { EMPTY_STATE_KEYS } from '../../copy/emptyStates'
import type { TodayPriceRow } from './todayPriceRows'

export default function TodayPricesCard({ rows }: { rows: TodayPriceRow[] | null }) {
  const { t } = useTranslation()
  const titleId = useId()
  return (
    <section className="seccion-variedad" aria-labelledby={titleId}>
      <h2 id={titleId} className="seccion-variedad__titulo">
        {t('products:todayPrices.title')}
      </h2>
      {rows === null ? (
        <p className="seccion-variedad__valor">{t(EMPTY_STATE_KEYS.todayPricesNone)}</p>
      ) : (
        <dl className="seccion-variedad__precios-hoy">
          {rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd className="cifra-n">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
