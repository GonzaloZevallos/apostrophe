/**
 * `VentaDetalle` (`sales.md`, "On screen: Detalle de venta"; `VentaDetalle.dc.html`), one layout
 * for phone and computer: the title row "Sale #N" with the one Share, `SaleCustomerCard` (who,
 * when, the payment chip), `SaleDetailCard` (the lines, shipping, Total and note), the toasts and
 * errors, the Sale bill's Copy and the Void row, all from the API's own answer (docs/adr/0011;
 * plan, invariants: nothing here is the preview). `useSaleBillShare` is called once, here, before
 * the error and pending returns: the title row's Share calls `share.onTap`, the block copies
 * through `share.onCopy`. A line's cost of goods and pending cost (`SaleDetailLine.cost`) answer
 * in the API but are left out here, as they were before this rebuild.
 * "Borrás
 * la venta" is confirmed
 * with `Antes de borrar`, naming the date and the amount of the Sale read again at the tap
 * (`useVoidSale`); "Venta guardada" with
 * Deshacer (`Estados`) is this screen's own banner, read once through
 * `readFeedback`/`clearSaleJustSaved` and cleared from history state so a refresh
 * or Back never resurrects it. "Asignar cliente" (`assign-customer`) shows only
 * when `sale.customer` is `null`, never to change one: it opens the same "Elegir
 * cliente" sheet `NuevaVenta` uses (`NuevaVentaCliente`), with `allowNone={false}`
 * so "Sin cliente" never shows here (PM round 4). On success the toast "Cliente
 * asignado" shows in place — no navigation, so it is a local `AvisoExito`, not a
 * history-state toast.
 *
 * The screen is keyed by the Sale, and an assignment can outlive it: the request carries
 * its Sale id in the mutation's variables, and its answer changes the screen only if the
 * page that made it is still mounted, on the history entry it was made from (the Sale's
 * page or its Customer sheet). The notice, the failure and the wait for the new detail
 * each keep their Sale's id. The cache work runs wherever the seller is.
 *
 * If a partner assigned one first, `sale.customer_already_assigned`
 * shows its own fixed message (through `RefusalCode`/`resolveOverride`, like every
 * other screen's refusal handling) and the detail is invalidated so it refreshes
 * with the customer now on it; lines are never repriced (PRD, "Detalle de venta").
 * A gone answer on the assign itself — the sale or the chosen customer deleted
 * meanwhile (`sale.not_found`, `sale.customer_not_found`) — follows, on that entry,
 * the same gone path `removeSale` already takes: `GONE_NOTICE` on `Ventas` (PRD:
 * "assigning a customer, deleting or undoing shows 'Eso ya no está. La lista ya está
 * al día.'").
 *
 * Opened from a Customer's Account (`accountEntry`), the back arrow names that Customer once a
 * loaded Sale gives the name (`useBackParent`); a later read that fails keeps it. A gone Sale
 * declares nothing, and drops the Customer card's cached reads so going back never shows the old
 * Account.
 */

import { CUSTOMER, SALES } from '../../routes'
import { type MouseEvent, useCallback, useEffect, useId, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { matchPath, useLocation, useNavigate, useParams } from 'react-router'
import { ApiError, NetworkError } from '../../api/client'
import type { Customer } from '../../api/customers'
import { invalidateResource, keys } from '../../api/keys'
import { assignCustomer, deleteSale, getSale, type SaleDetail } from '../../api/sales'
import { isGone, resolveOverride, type RefusalCode } from '../../api/refusals'
import AvisoExito from '../../components/AvisoExito'
import Boton from '../../components/Boton'
import ConfirmDialog from '../../components/ConfirmDialog'
import { clearSaleJustSaved, gone, readFeedback, SALE_SAVED, toast } from '../../components/feedback'
import ErrorGenerico from '../../components/ErrorGenerico'
import GoneScreen from '../../components/GoneScreen'
import SinConexion from '../../components/SinConexion'
import Loading from '../../components/Loading'
import { SheetStackProvider, useRouterHandle, useSheet } from '../../components/useSheetStack'
import { isUnit, type Unit } from '../../domain/units'
import { formatDateShort } from '../../format/dates'
import type { MoneyFormatter } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import { formatQuantityByUnit } from '../../format/quantity'
import { GENERIC_REFUSAL } from './NuevaVenta'
import NuevaVentaCliente from './NuevaVentaCliente'
import SaleBillButton from './SaleBillButton'
import SaleCustomerCard from './SaleCustomerCard'
import SaleDetailCard from './SaleDetailCard'
import { COMMON_TEXT } from '../../copy/common'
import { SALES_TEXT } from '../../copy/sales'
import { accountEntry } from '../../sales/accountEntry'
import { useSaleBillShare } from '../../sales/useSaleBillShare'
import { useVoidSale } from '../../sales/useVoidSale'
import { useBackParent } from '../../shell/useBackParent'
import ContentArea from '../../components/ContentArea'

export const CUSTOMER_ALREADY_ASSIGNED_MESSAGE = SALES_TEXT.saleHasCustomer
const ASSIGN_TOAST_MS = 2500

/** `PUT /sales/{id}/customer`'s own refusals, matched only through `RefusalCode`
 * (plan, invariants: "screens reference codes only through RefusalCode"), never a
 * bare string comparison. `refetch` is set only for the one code whose refusal
 * means another customer is already on the sale: the detail must then show who,
 * not the stale "no customer" this screen last rendered. */
const ASSIGN_OVERRIDES: Partial<Record<RefusalCode, { message: string; refetch: boolean }>> = {
  'sale.customer_already_assigned': { message: CUSTOMER_ALREADY_ASSIGNED_MESSAGE, refetch: true },
}

export const UNDO_WINDOW_MS = 5000

/** What goes back to Stock, one figure per Unit in server order, or null when any entry cannot be
 * read (not an object, a quantity that is not a number, a Unit that is not one of the seven):
 * the confirmation then says it without a figure rather than invent one. Never throws. */
function stockBackText(value: unknown): string | null {
  if (!Array.isArray(value)) return null
  const list: readonly unknown[] = value
  const entries: { unit: Unit; quantity: number }[] = []
  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) return null
    if (!('quantity' in entry) || !('unit' in entry)) return null
    const { quantity, unit } = entry
    if (typeof quantity !== 'number' || !isUnit(unit)) return null
    entries.push({ unit, quantity })
  }
  return formatQuantityByUnit(entries)
}

function deleteTitle(sale: SaleDetail, money: MoneyFormatter): string {
  const total = money.money(sale.total)
  const day = formatDateShort(sale.date)
  const quantity = stockBackText(sale.total_quantity_by_unit)
  if (quantity === null || quantity === '') return SALES_TEXT.deleteSaleConfirmNoQuantity(total, day)
  return SALES_TEXT.deleteSaleConfirm(total, day, quantity)
}

const DELETE_TOAST = 'common:saleDeleted'
const UNDO_TOAST = 'common:saleDeletedStockBack'

/** What an assignment was made from, taken from the render that drew its sheet: the Sale, and
 * the history entries of that Sale's page and of the sheet over it (ADR-0027). */
interface AssignOrigin {
  saleId: string
  pageKey: string | null
  sheetKey: string
}

type AssignFailure = { saleId: string; kind: 'offline' } | { saleId: string; kind: 'refused'; message: string }

/** One sheet stack per screen (ADR-0027): Asignar cliente is level 1, Nuevo cliente level 2.
 * The screen is keyed by the Sale, so no notice, wait or Undo window outlives its Sale. */
export default function VentaDetalle() {
  const { id: saleId = '' } = useParams<{ id: string }>()
  return (
    <SheetStackProvider>
      <VentaDetalleScreen key={saleId} />
    </SheetStackProvider>
  )
}

function VentaDetalleScreen() {
  const money = useMoney()
  const { id } = useParams<{ id: string }>()
  const saleId = id ?? ''
  const location = useLocation()
  const { t, i18n } = useTranslation()
  const titleId = useId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const router = useRouterHandle()
  // Set in the setup, not only at creation: StrictMode runs the cleanup once on a live page.
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const [feedback] = useState(() => readFeedback(location.state))
  const justSaved = feedback?.kind === 'saved'
  const [undoAvailable, setUndoAvailable] = useState(justSaved)

  useEffect(() => {
    // `justSaved` is fixed for this mount (plain `useState` lazy init above), so
    // this clears the marker exactly once, never on a later render.
    if (!justSaved) return
    navigate(location.pathname, { replace: true, state: clearSaleJustSaved() })
  }, [justSaved, location.pathname, navigate])

  useEffect(() => {
    if (!undoAvailable) return
    const timer = setTimeout(() => setUndoAvailable(false), UNDO_WINDOW_MS)
    return () => clearTimeout(timer)
  }, [undoAvailable])

  const { data, error, isPending, isError, fetchStatus } = useQuery({
    queryKey: keys.sale(saleId),
    queryFn: () => getSale(saleId),
  })

  const saleGone = error instanceof ApiError && isGone(error.code)
  const accountPath = accountEntry(location.state)
  const customerName = data?.customer?.name
  const namesCustomer = accountPath !== null && !saleGone && customerName !== undefined && customerName.trim() !== ''
  useBackParent('sale', namesCustomer ? { title: customerName } : undefined)

  const accountCustomerId = accountPath === null ? undefined : matchPath(CUSTOMER, accountPath)?.params.id
  const forgetGoneSale = useCallback(() => {
    invalidateResource(queryClient, 'sales', { refetchType: 'none' })
    if (accountCustomerId === undefined) return
    queryClient.removeQueries({ queryKey: keys.customer(accountCustomerId) })
    queryClient.removeQueries({ queryKey: keys.customerAccount(accountCustomerId) })
  }, [accountCustomerId, queryClient])

  useEffect(() => {
    if (saleGone && accountCustomerId !== undefined) forgetGoneSale()
  }, [saleGone, accountCustomerId, forgetGoneSale])

  // Kept with its Sale's id, so another Sale's page never draws it.
  const [voidNotice, setVoidNotice] = useState<{ saleId: string; kind: 'offline' | 'failed' } | null>(null)
  const voidOpener = useRef<HTMLElement | null>(null)
  const voiding = useVoidSale(
    saleId,
    data?.number,
    { customerId: data?.customer?.id ?? null, readError: error, fetchStatus },
    {
      onGone: () => {
        forgetGoneSale()
        navigate(SALES, { replace: true, state: gone() })
      },
      onOffline: () => setVoidNotice({ saleId, kind: 'offline' }),
      onFailed: () => setVoidNotice({ saleId, kind: 'failed' }),
      onDeleted: ({ reason }) =>
        navigate(SALES, { replace: true, state: toast(reason === 'undo' ? UNDO_TOAST : DELETE_TOAST) }),
    },
  )

  const [deleting, setDeleting] = useState(false)
  const [deleteOffline, setDeleteOffline] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  const assignSheet = useSheet(1)
  // The page's history entry at the "Assign customer" tap.
  const [pageKey, setPageKey] = useState<string | null>(null)
  // Kept with its Sale's id, like `voidNotice`.
  const [assignFailure, setAssignFailure] = useState<AssignFailure | null>(null)
  // One notice slot: "Customer assigned" and "Bill copied" share the one `AvisoExito` and timer.
  const [notice, setNotice] = useState<'copied' | { assignedTo: string } | null>(null)
  // After a successful PUT the detail is read again; the sale bill stays busy until the loaded
  // detail shows the customer (never a timestamp: a focus refetch that began before the PUT can
  // still answer the detail from before it). Holds the id of the Sale it waits for.
  const [awaitingAssigned, setAwaitingAssigned] = useState<string | null>(null)

  // Variables only: a request paused offline is sent later, to the Sale it was made on,
  // whatever has rendered since.
  const assignMutation = useMutation({
    mutationFn: (assignment: { saleId: string; customerId: number }) =>
      assignCustomer(assignment.saleId, assignment.customerId),
  })

  useEffect(() => {
    if (notice === null) return
    const timer = setTimeout(() => setNotice(null), ASSIGN_TOAST_MS)
    return () => clearTimeout(timer)
  }, [notice])

  const assignedCustomerArrived = data !== undefined && data.customer !== null
  // Derived while rendering, not in an effect: the wait ends the render the detail shows the
  // customer, or the query errors. Only the read of the Sale it waits for can end it.
  if (awaitingAssigned === saleId && (isError || assignedCustomerArrived)) setAwaitingAssigned(null)
  const refreshing = assignMutation.isPending || (awaitingAssigned === saleId && data?.customer === null)

  // The one share of the screen, called before the error and pending returns: the title row taps
  // `onTap`, the block taps `onCopy`.
  const share = useSaleBillShare({
    state: data === undefined ? { kind: 'loading' } : { kind: 'ready', bill: data.bill },
    refreshing,
    onCopied: () => setNotice('copied'),
  })

  function openAssignSheet(): void {
    setPageKey(location.key)
    assignSheet.open()
  }

  async function onCustomerChosen(customer: Customer | null, origin: AssignOrigin): Promise<void> {
    if (customer === null) return // `allowNone={false}`: the sheet never offers it here.
    setAssignFailure((failure) => (failure?.saleId === origin.saleId ? null : failure))
    const failed = await assignMutation.mutateAsync({ saleId: origin.saleId, customerId: customer.id }).then(
      () => null,
      (caught: unknown) => ({ caught }),
    )
    // Judged once, after the request settles: is the seller still where they made it?
    const { key } = router.state.location
    const onEntry = mounted.current && (key === origin.pageKey || key === origin.sheetKey)

    if (failed === null) {
      // The detail is read back from `GET /sales/{id}`, never rebuilt from the PUT's
      // answer: the sale bill's balance comes from the settlement pass only that read
      // runs (ADR-0053), and the PUT's `SaleOut` carries no bill and no line cost
      // (ADR-0009). `keys.sale(id)` shares the `sales` prefix, so this refetches it.
      if (onEntry) setAwaitingAssigned(origin.saleId)
      invalidateResource(queryClient, 'sales')
      if (onEntry) setNotice({ assignedTo: origin.saleId })
      return
    }

    const { caught } = failed
    if (caught instanceof ApiError && isGone(caught.code)) {
      // The sale, or the customer just chosen, is gone (a partner deleted
      // either meanwhile): on the entry, the same gone path `removeSale` takes below.
      // `refetchType: 'none'`: on the entry, this screen's own Sale query is still
      // mounted for one more tick and would otherwise refetch into a 404 the
      // browser logs on its own (keys.ts). Off it, the list is only left stale.
      invalidateResource(queryClient, 'sales', { refetchType: 'none' })
      if (onEntry) navigate(SALES, { replace: true, state: gone() })
      return
    }
    const override = caught instanceof ApiError ? resolveOverride(ASSIGN_OVERRIDES, caught.code) : undefined
    if (override?.refetch === true) {
      void queryClient.invalidateQueries({ queryKey: keys.sale(origin.saleId) })
    }
    if (!onEntry) return
    setAssignFailure(
      caught instanceof NetworkError
        ? { saleId: origin.saleId, kind: 'offline' }
        : { saleId: origin.saleId, kind: 'refused', message: override?.message ?? GENERIC_REFUSAL },
    )
  }

  function askToVoid(event: MouseEvent<HTMLElement>): void {
    if (deleting || !voiding.ask()) return
    voidOpener.current = event.currentTarget
    setVoidNotice(null)
    setDeleteOffline(false)
    setDeleteFailed(false)
  }

  async function removeSale(reason: 'borrar' | 'deshacer'): Promise<void> {
    setDeleting(true)
    setVoidNotice(null)
    setDeleteOffline(false)
    setDeleteFailed(false)
    try {
      await deleteSale(saleId)
      // `refetchType: 'none'` (keys.ts): the sale just deleted is this screen's own
      // `keys.sale(saleId)`, still mounted for one more tick — refetching it now
      // would only answer 404. Ventas still gets a fresh list on its next mount,
      // since the invalidated query is left stale.
      invalidateResource(queryClient, 'sales', { refetchType: 'none' })
      // Deshacer's own toast names the grams going back to stock (sales.md, PM
      // adjustment 4); the explicit "Borrar venta" confirmation already named them
      // in its question, so its toast stays the plain, existing one.
      navigate(SALES, {
        replace: true,
        state: toast(reason === 'deshacer' ? UNDO_TOAST : DELETE_TOAST),
      })
    } catch (caught) {
      if (caught instanceof ApiError && isGone(caught.code)) {
        invalidateResource(queryClient, 'sales', { refetchType: 'none' })
        navigate(SALES, { replace: true, state: gone() })
      } else if (caught instanceof NetworkError) {
        setDeleteOffline(true)
      } else {
        setDeleteFailed(true)
      }
    } finally {
      setDeleting(false)
      voiding.close()
    }
  }

  if (isError) {
    if (saleGone) {
      return <GoneScreen label={COMMON_TEXT.sales} to={SALES} />
    }
    if (error instanceof NetworkError) {
      return (
        <ContentArea as="main" className="pantalla">
          <div className="cuerpo">
            <SinConexion />
          </div>
        </ContentArea>
      )
    }
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          <ErrorGenerico />
        </div>
      </ContentArea>
    )
  }

  if (isPending || data === undefined) {
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          <div className="encabezado__fila">
            <span className="encabezado__titulo" />
          </div>
          <Loading />
          <div className="venta-detalle__acciones">
            <SaleBillButton share={share} hasBill />
          </div>
        </div>
      </ContentArea>
    )
  }
  const sale = data

  return (
    <ContentArea as="main" className="pantalla venta-detalle">
      <div className="cuerpo">
        <div className="encabezado-fila" role="group" aria-labelledby={titleId}>
          <h1 id={titleId} className="encabezado__titulo">
            {t('sales:detail.title')}
            {sale.number}
          </h1>
          {share.sharing && sale.bill !== null && (
            <Boton
              variant="icon"
              action="share"
              ariaLabel={t('sales:detail.share')}
              disabled={share.busy}
              ariaBusy={share.busy ? true : undefined}
              onClick={share.onTap}
            />
          )}
        </div>

        {undoAvailable && (
          <div className="venta-guardada" role="status">
            <span className="venta-guardada__texto">{t(SALE_SAVED)}</span>
            <Boton
              variant="undo"
              disabled={deleting}
              onClick={() => {
                voiding.cancel()
                void removeSale('deshacer')
              }}
            >
              {SALES_TEXT.undo}
            </Boton>
          </div>
        )}
        {deleteOffline && <SinConexion />}
        {deleteFailed && <ErrorGenerico />}

        <SaleCustomerCard
          customerName={sale.customer?.name ?? null}
          date={sale.date}
          language={i18n.language}
          payment={sale}
          onAssign={sale.customer === null ? openAssignSheet : undefined}
          assignDisabled={refreshing || deleting}
        />

        <SaleDetailCard
          lines={sale.lines}
          shipping_charged={sale.shipping_charged}
          total={sale.total}
          note={sale.note}
        />

        {notice !== 'copied' && notice?.assignedTo === saleId && <AvisoExito texto={SALES_TEXT.customerAssigned} />}
        {notice === 'copied' && <AvisoExito texto={t('sales:bill.copied')} />}
        {assignFailure?.saleId === saleId &&
          (assignFailure.kind === 'offline' ? (
            <SinConexion />
          ) : (
            <span className="campo__error" role="alert">
              {assignFailure.message}
            </span>
          ))}

        <div className="venta-detalle__acciones">
          <SaleBillButton share={share} hasBill={sale.bill !== null} />
        </div>

        <div className="venta-detalle__botones">
          <Boton
            variant="secondary"
            icon="tacho"
            ariaBusy={voiding.busy || deleting ? true : undefined}
            ariaDisabled={deleting ? true : undefined}
            onClick={askToVoid}
          >
            {t('sales:detail.void')}
          </Boton>
        </div>
        {/* Below Void, so a notice never moves the button under the finger. */}
        {voidNotice?.saleId === saleId && (voidNotice.kind === 'offline' ? <SinConexion /> : <ErrorGenerico />)}
      </div>

      {assignSheet.isOpen && (
        // The origin is this render's: "New customer" calls `onChosen` after its own request,
        // when the seller may already be on another Sale.
        <NuevaVentaCliente
          allowNone={false}
          onChosen={(customer) => void onCustomerChosen(customer, { saleId, pageKey, sheetKey: location.key })}
        />
      )}

      {voiding.question !== null && (
        <ConfirmDialog
          title={deleteTitle(voiding.question, money)}
          returnFocusTo={voidOpener}
          detail={COMMON_TEXT.cannotUndo}
          confirmText={t('sales:detail.yesVoid')}
          cancelText={COMMON_TEXT.noKeep}
          onConfirm={() => {
            if (!deleting) void removeSale('borrar')
          }}
          onCancel={voiding.close}
        />
      )}
    </ContentArea>
  )
}
