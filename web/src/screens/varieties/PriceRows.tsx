/**
 * A variety's price rows, newest first, as the API answers them, each with "Rige desde",
 * "Vigente hoy" on the one in force and a delete that asks "Antes de borrar" first, worded
 * by `priceDeleteNotice.ts` from the whole history alone (ADR-0003: it never mentions
 * sales). Shared by `PriceHistory` (every row) and a variety's page (its last 3, `limit`),
 * so the delete is one flow in one place.
 */

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError, del } from '../../api/client'
import { invalidateResource } from '../../api/keys'
import { pricingSettingsQueryOptions } from '../../api/pricingSettings'
import { reportUnexpected } from '../../errorReports/report'
import { isGone } from '../../api/refusals'
import Boton from '../../components/Boton'
import ConfirmDialog from '../../components/ConfirmDialog'
import ErrorGenerico from '../../components/ErrorGenerico'
import GoneNotice from '../../components/GoneNotice'
import SinConexion from '../../components/SinConexion'
import { useFlash } from '../../flash/useFlash'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { deleteNotice } from '../priceDeleteNotice'
import { bulkLineText } from './productQuantityLines'
import { VARIETIES_TEXT } from '../../copy/varieties'
import { COMMON_TEXT } from '../../copy/common'

export interface PriceRow {
  id: number
  effective_from: string
  list_price: number
  bulk_price: number | null
  bulk_minimum: number | null
  vip_price: number | null
}

interface Props {
  varietyId: number
  history: PriceRow[]
  currentPriceId: number | null
  /** The Product's Unit: the Bulk minimum of each row and the delete confirmation's price are written in it. */
  unit: unknown
  limit?: number
  /** An archived variety's price rows: no delete beside any of them. */
  readOnly?: boolean
}

export default function PriceRows({ varietyId, history, currentPriceId, unit, limit, readOnly = false }: Props) {
  const money = useMoney()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // Until the switches are known (or if they cannot be read) nothing about a rule shows.
  const settings = useQuery(pricingSettingsQueryOptions()).data
  const showBulk = settings?.is_bulk_pricing === true
  const showVip = settings?.is_vip_customers === true
  const flash = useFlash()
  const [deleting, setDeleting] = useState<PriceRow | null>(null)
  const [sending, setSending] = useState(false)
  const [offline, setOffline] = useState(false)
  const [failed, setFailed] = useState(false)
  const [gone, setGone] = useState(false)

  async function onConfirmDelete(entry: PriceRow): Promise<void> {
    setSending(true)
    setOffline(false)
    setFailed(false)
    try {
      await del(`/api/products/${varietyId}/prices/${entry.id}`)
      invalidateResource(queryClient, 'varieties')
      setDeleting(null)
      flash.showNow(VARIETIES_TEXT.precioEliminado)
    } catch (caught) {
      reportUnexpected(caught)
      setDeleting(null)
      if (caught instanceof ApiError && isGone(caught.code)) {
        invalidateResource(queryClient, 'varieties')
        setGone(true)
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setFailed(true)
      }
    } finally {
      setSending(false)
    }
  }

  const rows = limit === undefined ? history : history.slice(0, limit)
  return (
    <>
      {gone && <GoneNotice />}
      {offline && <SinConexion />}
      {failed && <ErrorGenerico />}
      <div className="historial">
        {rows.map((entry) => {
          const bulkLine = showBulk ? bulkLineText(entry, unit, money) : null
          return (
            <div key={entry.id} className="historial-fila">
              <span className="historial-fila__fecha">
                {VARIETIES_TEXT.rigeDesde2}{formatDateShort(entry.effective_from)}
                {currentPriceId === entry.id && <span className="historial-fila__vigente">{VARIETIES_TEXT.vigenteHoy}</span>}
              </span>
              <span>
                <span className="historial-fila__precio cifra-s">{money.keepTogether(money.money(entry.list_price))}</span>
                {bulkLine !== null && <span className="historial-fila__detalle">{bulkLine}</span>}
                {showVip && entry.vip_price !== null && (
                  <span className="historial-fila__detalle">{VARIETIES_TEXT.precioVip2}{money.keepTogether(money.money(entry.vip_price))}</span>
                )}
              </span>
              {!readOnly && (
                <Boton variant="icon" action="delete" ariaLabel={VARIETIES_TEXT.borrarEstePrecio} onClick={() => setDeleting(entry)} />
              )}
            </div>
          )
        })}
      </div>
      {deleting !== null && (
        <ConfirmDialog
          title={VARIETIES_TEXT.borrasElPrecioDesde(formatDateShort(deleting.effective_from))}
          detail={deleteNotice(history, deleting.id, t, money, unit)}
          confirmText={COMMON_TEXT.yesDelete}
          cancelText={COMMON_TEXT.noKeep}
          onConfirm={() => {
            if (!sending) void onConfirmDelete(deleting)
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
