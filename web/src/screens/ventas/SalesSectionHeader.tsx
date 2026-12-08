/**
 * The Sales tab's section header: the name of the view, how many Sales it holds and what they add
 * up to, in one title row ("Week · 12 sales" on the left, the period total on the right). It draws
 * what it is given and decides nothing: `figures` is null while loading and when the list failed
 * (the name alone), and `loading` puts decorative bars where the count and the total will be, so
 * the row keeps one height in every state. The separator is real characters (no-break space,
 * middle dot, space) at the start of the count's single text node, so the name and the count
 * never run together and the heading reads as one phrase.
 */

import { useTranslation } from 'react-i18next'
import Loading from '../../components/Loading'
import { salesCount } from '../../format/counts'
import { useMoney } from '../../format/moneyContext'
import type { SalesSums } from './salesSums'

export interface SalesSectionHeaderProps {
  viewName: string
  figures: SalesSums | null
  loading: boolean
}

const SEPARATOR = ' · '

export default function SalesSectionHeader({ viewName, figures, loading }: SalesSectionHeaderProps) {
  const { t } = useTranslation()
  const money = useMoney()
  return (
    <div className="seccion-cabecera" role="group" aria-label={t('sales:section.label')}>
      <h2 className="seccion seccion-cabecera__titulo">
        <span className="seccion-cabecera__nombre">{viewName}</span>
        {figures !== null && (
          <span className="seccion-cuenta seccion-cabecera__cuenta">{`${SEPARATOR}${salesCount(t, figures.count)}`}</span>
        )}
        {figures === null && loading && <Loading compacto />}
      </h2>
      {figures !== null && <span className="seccion cifra-n seccion-cabecera__total">{money.money(figures.total)}</span>}
      {figures === null && loading && <Loading compacto />}
    </div>
  )
}
