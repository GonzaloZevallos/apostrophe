/**
 * `WithdrawalDetail` (`/withdrawals/:id`, `RetiroDetalle`): a detail under the navigation
 * rule, with the bar or sidebar and the shell's one back, "‹ Variedades"
 * (history, or Variedades with none; `useBackOr` serves the delete's exit); a computer's sidebar has its
 * "+ Nueva venta" (a `card` in `routes.ts`). It shows the date, the reason by word, every line and the note, with
 * "Editar" (the same form, filled in) and "Borrar" ("Antes de borrar", naming the reason,
 * the date and the total per Unit: `stock.md`; a total that cannot be read leaves the figure out and
 * adds the "can't be shown" notice, and Delete stays available).
 *
 * A withdrawal that is gone shows "Eso ya no está." with "Volver a Variedades"; a delete
 * that finds it gone leaves by the gone exit (`useGoneExit`) to Variedades with "Eso ya no
 * está. La lista ya está al día."
 */

import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useOutletContext, useParams } from 'react-router'
import { ApiError, NetworkError } from '../../api/client'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { isGone } from '../../api/refusals'
import { deleteWithdrawal, getWithdrawal } from '../../api/stock'
import { reportUnexpected } from '../../errorReports/report'
import Boton from '../../components/Boton'
import BotonLink from '../../components/BotonLink'
import ConfirmDialog from '../../components/ConfirmDialog'
import ErrorGenerico, { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import GoneScreen from '../../components/GoneScreen'
import Loading from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import { useBackOr } from '../../components/useBackOr'
import { useGoneExit } from '../../components/useGoneExit'
import { useFlash } from '../../flash/useFlash'
import { formatDate } from '../../format/dates'
import { totalText } from '../../stock/quantityText'
import { VARIETIES, WITHDRAWAL_EDIT, pathTo } from '../../routes'
import WithdrawalFacts from './WithdrawalFacts'
import { COMMON_TEXT } from '../../copy/common'
import { STOCK_TEXT } from '../../copy/stock'
import ContentArea from '../../components/ContentArea'


/** A deleted withdrawal's own query shares the `'stock'` prefix every other stock figure
 * is refreshed through. A plain invalidation would refetch it while the detail is still
 * mounted (the moment before `navigate` unmounts it) and the browser would log the 404
 * (the e2e run asserts a silent console). This marks that one query stale without
 * refetching it, and refreshes every other `'stock'` query as usual. */
function invalidateStockAfterDeleting(queryClient: QueryClient, id: string): void {
  queryClient.invalidateQueries({
    queryKey: keys.stockWithdrawal(id),
    exact: true,
    refetchType: 'none',
  })
  queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === 'stock' && !(query.queryKey[1] === 'withdrawals' && query.queryKey[2] === id),
  })
}

export default function WithdrawalDetail() {
  const me = useOutletContext<Me>()
  const { id } = useParams<{ id: string }>()
  const withdrawalId = id ?? ''
  const back = useBackOr(VARIETIES)
  const goneExit = useGoneExit('withdrawal', { id: withdrawalId })
  const queryClient = useQueryClient()
  const flash = useFlash()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const query = useQuery({
    queryKey: keys.stockWithdrawal(withdrawalId),
    queryFn: () => getWithdrawal(withdrawalId),
    retry: false,
  })

  async function onConfirmDelete(): Promise<void> {
    setDeleting(true)
    setDeleteError(null)
    setOffline(false)
    try {
      await deleteWithdrawal(withdrawalId)
      invalidateStockAfterDeleting(queryClient, withdrawalId)
      flash.armAfterLeaving(STOCK_TEXT.retiroEliminado)
      back()
    } catch (caught) {
      reportUnexpected(caught)
      setConfirmingDelete(false)
      if (caught instanceof ApiError && isGone(caught.code)) {
        invalidateStockAfterDeleting(queryClient, withdrawalId)
        goneExit()
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setDeleteError(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      setDeleting(false)
    }
  }

  if (query.isError) {
    if (query.error instanceof ApiError && isGone(query.error.code)) {
      return <GoneScreen label={COMMON_TEXT.varieties} to={VARIETIES} />
    }
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          {query.error instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />}
        </div>
      </ContentArea>
    )
  }
  if (query.data === undefined) {
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          <Loading />
        </div>
      </ContentArea>
    )
  }

  const withdrawal = query.data
  const date = formatDate(withdrawal.date, me.today)
  // One reading per render: the Total row and the confirmation both take this text.
  const total = totalText(withdrawal.total_quantity_by_unit)
  const confirmation =
    total === null
      ? STOCK_TEXT.deleteWithdrawalWithoutQuantity(withdrawal.reason_name, date)
      : STOCK_TEXT.borrasElRetiroDel(withdrawal.reason_name, date, total)

  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo">
        <WithdrawalFacts withdrawal={withdrawal} today={me.today} total={total} />
        {offline && <SinConexion />}
        {deleteError !== null && (
          <span className="campo__error" role="alert">
            {deleteError}
          </span>
        )}
        <div className="retiro__acciones">
          <BotonLink variant="icon" action="edit" ariaLabel={COMMON_TEXT.edit} to={pathTo(WITHDRAWAL_EDIT, { id: withdrawal.id })} />
          <Boton variant="destructive" icon="tacho" onClick={() => setConfirmingDelete(true)}>
            {STOCK_TEXT.borrar}
          </Boton>
        </div>
      </div>
      {confirmingDelete && (
        <ConfirmDialog
          title={STOCK_TEXT.antesDeBorrar}
          detail={confirmation}
          attention={total === null ? STOCK_TEXT.quantityCantBeShown : undefined}
          confirmText={COMMON_TEXT.yesDelete}
          cancelText={COMMON_TEXT.noKeep}
          onConfirm={() => {
            if (!deleting) void onConfirmDelete()
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </ContentArea>
  )
}
