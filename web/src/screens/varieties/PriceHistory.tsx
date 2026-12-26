/**
 * `PriceHistory` (`VerTodas.dc.html`): a variety's whole price history, newest first, as the
 * API answers it, with "Rige desde". A card (the shell draws its "‹ <variety>"; the route declares `chrome: 'card'`,
 * so a computer's rail has its "+ Nueva venta"). Each row's delete asks "Antes de borrar" first, worded by
 * `priceDeleteNotice.ts` from the history alone (ADR-0003: it never mentions sales).
 */

import { useQuery } from '@tanstack/react-query'
import { ApiError, NetworkError, get } from '../../api/client'
import { keys } from '../../api/keys'
import { isGone } from '../../api/refusals'
import ErrorGenerico from '../../components/ErrorGenerico'
import GoneScreen from '../../components/GoneScreen'
import Loading from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import { VARIETIES } from '../../routes'
import { useBackParent } from '../../shell/useBackParent'
import type { Variety } from '../Variedades'
import PriceRows, { type PriceRow } from './PriceRows'
import { PRICE_HISTORY_HELP } from '../../copy/varieties'
import { COMMON_TEXT } from '../../copy/common'
import ContentArea from '../../components/ContentArea'

export default function PriceHistory({ varietyId }: { varietyId: number }) {
  const id = String(varietyId)
  const varietyQuery = useQuery({ queryKey: keys.variety(id), queryFn: () => get<Variety>(`/api/products/${id}`) })
  const pricesQuery = useQuery({
    queryKey: keys.varietyPrices(id),
    queryFn: () => get<PriceRow[]>(`/api/products/${id}/prices`),
  })
  useBackParent('variety-prices', varietyQuery.data === undefined ? undefined : { title: varietyQuery.data.name })
  const failure = varietyQuery.error ?? pricesQuery.error
  if (failure !== null) {
    if (failure instanceof ApiError && isGone(failure.code)) return <GoneScreen label={COMMON_TEXT.varieties} to={VARIETIES} />
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">{failure instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />}</div>
      </ContentArea>
    )
  }
  if (varietyQuery.data === undefined || pricesQuery.data === undefined) {
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          <Loading />
        </div>
      </ContentArea>
    )
  }
  const variety = varietyQuery.data
  const history = pricesQuery.data

  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo">
        <span className="encabezado__titulo">{COMMON_TEXT.prices}</span>
        <PriceRows
          varietyId={varietyId}
          history={history}
          currentPriceId={variety.current_price?.id ?? null}
          unit={variety.unit}
          readOnly={variety.archived}
        />
        <span className="campo__ayuda" data-copy="help">{PRICE_HISTORY_HELP}</span>
      </div>
    </ContentArea>
  )
}
