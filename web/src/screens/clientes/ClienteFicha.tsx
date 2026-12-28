/**
 * `ClienteFicha`: a customer's card — the header (name, type, phone), the balance and
 * "Registrar cobro" (`payments.md`, "En pantalla"). Every figure here —
 * `balance`, `owing_since`, `standing`, the account's rows and their own
 * `running_balance`/`standing` — is the payments domain's own answer
 * (`settle()`), never computed here (plan, invariants): this screen only reads
 * `standing` (or a row's `kind`) to choose a label, never a sign on `balance` or
 * `running_balance`. A `gone` answer (another business's id, or an old link)
 * shows `GoneScreen`, never a 403 or a hint that a record exists somewhere else
 * (ADR-0004).
 */

import { CUSTOMERS, CUSTOMER_EDIT, SALE, SALE_NEW, paymentLink, pathTo } from '../../routes'
import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'
import Boton from '../../components/Boton'
import BotonLink from '../../components/BotonLink'
import { useGoneNotice } from '../../components/goneExit'
import { ApiError, NetworkError } from '../../api/client'
import { getCustomer } from '../../api/customers'
import { invalidateResource, keys } from '../../api/keys'
import {
  deletePayment,
  getAccount,
} from '../../api/payments'
import { GONE_NOTICE, isGone } from '../../api/refusals'
import { reportUnexpected } from '../../errorReports/report'
import { useReturnToPlace } from '../../components/useReturnToPlace'

// `payment.not_found` is not yet in `contract.json` (`isGone` would answer
// `false` for it): that code's own `kind: "gone"` entry ships with the
// `payments-api` subtask's diff, the same diff that answers it (plan,
// invariants: a refusal's code and its `contract.json` entry land together).
// Checked here by its literal string, not through the shared, contract-backed
// `isGone`, until that lands.
const PAYMENT_NOT_FOUND = 'payment.not_found'
import ConfirmDialog from '../../components/ConfirmDialog'
import ErrorGenerico from '../../components/ErrorGenerico'
import { newSaleFor, readFeedback } from '../../components/feedback'
import GoneScreen from '../../components/GoneScreen'
import Notice from '../../components/Notice'
import SinConexion from '../../components/SinConexion'
import Loading from '../../components/Loading'
import { formatDateShort } from '../../format/dates'
import type { MoneyFormatter } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import AccountHeading from './AccountHeading'
import AccountRowLine from './AccountRowLine'
import { rowKey, shownRows } from './accountRows'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import ContentArea from '../../components/ContentArea'
import type { ReactNode, Ref } from 'react'
import CustomerCardTopRow from './CustomerCardTopRow'
import CustomerCardHeader from './CustomerCardHeader'

function deletePaymentTitle(payment: { amount: number; method: string; paid_on: string }, money: MoneyFormatter): string {
  return CUSTOMERS_TEXT.deletePaymentOf(money.money(payment.amount), payment.method, formatDateShort(payment.paid_on))
}

/** Every non-gone state of the card: the top row (with "Edit" once the customer is there) and
 * the body, so the content does not move when the customer arrives. `pantalla--pinned-footer`
 * says the card has a button fixed at its foot, and the phone's notices stand above it
 * (`app.css`); it is on in the states that draw no footer yet, so a notice does not jump when
 * the customer arrives. */
function CardFrame({
  editTo,
  ref,
  settled,
  after,
  children,
}: {
  editTo?: string
  ref?: Ref<HTMLElement>
  /** Nothing the card draws is still being read; the root says so with `data-account-settled`. */
  settled?: boolean
  /** What sits after the body, outside it (the delete-payment dialog). */
  after?: ReactNode
  children: ReactNode
}) {
  return (
    <ContentArea
      as="main"
      className="pantalla pantalla--pinned-footer"
      ref={ref}
      data-account-settled={settled ? '' : undefined}
    >
      <div className="cuerpo">
        <CustomerCardTopRow editTo={editTo} />
        {children}
      </div>
      {after}
    </ContentArea>
  )
}

function cardHeading(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>('[data-place="card-heading"]')
}

export default function ClienteFicha() {
  const money = useMoney()
  const { id } = useParams<{ id: string }>()
  const customerId = id ?? ''
  const location = useLocation()
  const goneShown = useGoneNotice()
  const feedback = readFeedback(location.state) ?? (goneShown ? { kind: 'notice' as const, refusal: GONE_NOTICE } : null)
  const queryClient = useQueryClient()

  const [deletedToast, setDeletedToast] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState<
    { id: number; amount: number; method: string; paid_on: string } | null
  >(null)
  const [accountGone, setAccountGone] = useState(false)
  const [deletePaymentOffline, setDeletePaymentOffline] = useState(false)
  const [deletePaymentFailed, setDeletePaymentFailed] = useState(false)

  const { data, error, isFetching } = useQuery({
    queryKey: keys.customer(customerId),
    queryFn: () => getCustomer(customerId),
  })

  const account = useQuery({
    queryKey: keys.customerAccount(customerId),
    queryFn: () => getAccount(customerId),
    enabled: data !== undefined,
  })

  // Back from Record payment the card returns to its place (PM option a): "Record payment" gets
  // focus, or the card's heading when the balance is paid and the control is gone. The place is
  // taken up once the account has answered too: it is the long part of the card, and a page still
  // short of it would clamp the offset.
  const root = useRef<HTMLElement>(null)
  const accountAnswered = account.isError || (account.data !== undefined && !account.isFetching)
  const settled = data !== undefined && !isFetching && accountAnswered
  useReturnToPlace({
    root,
    ready: settled,
    customerId,
    fallback: cardHeading,
  })

  const removePayment = useMutation({
    mutationFn: (paymentId: number) => deletePayment(String(paymentId)),
  })

  async function onConfirmDeletePayment(): Promise<void> {
    if (confirmingDelete === null) return
    const paymentId = confirmingDelete.id
    setConfirmingDelete(null)
    setDeletePaymentOffline(false)
    setDeletePaymentFailed(false)
    try {
      await removePayment.mutateAsync(paymentId)
      invalidateResource(queryClient, 'payments')
      setDeletedToast(true)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && caught.code === PAYMENT_NOT_FOUND) {
        setAccountGone(true)
        invalidateResource(queryClient, 'payments', { refetchType: 'none' })
      } else if (caught instanceof NetworkError) {
        setDeletePaymentOffline(true)
      } else {
        // Any other refusal (`payment.on_the_spot`, once `payments-api` answers
        // it, included) or an unexpected status: the seller must still see that
        // the payment was *not* deleted, never silence — `ErrorGenerico` is the
        // same generic retry every other screen's delete falls back to.
        setDeletePaymentFailed(true)
      }
    }
  }

  // Only the Customer read says the Customer is gone, even over a card already shown.
  if (error instanceof ApiError && isGone(error.code)) {
    return <GoneScreen label={COMMON_TEXT.customers} to={CUSTOMERS} />
  }

  // With nothing to draw, the whole card is the failure or the loading marker.
  if (data === undefined) {
    if (error instanceof NetworkError) {
      return (
        <CardFrame>
          <CustomerCardHeader live />
          <SinConexion />
        </CardFrame>
      )
    }
    if (error !== null) {
      return (
        <CardFrame>
          <CustomerCardHeader live />
          <ErrorGenerico />
        </CardFrame>
      )
    }
    return (
      <CardFrame>
        <CustomerCardHeader live />
        <Loading />
      </CardFrame>
    )
  }

  const rows = account.data?.rows ?? []
  // One failure for the card's two reads, the account's first. Both keep their `error` while they
  // read again over cached data, so it stays until a read succeeds.
  const readError = account.error ?? error
  const failure = readError === null ? undefined : readError instanceof NetworkError ? 'offline' : 'generic'

  const confirmDialog =
    confirmingDelete === null ? null : (
      <ConfirmDialog
        title={deletePaymentTitle(confirmingDelete, money)}
        detail={COMMON_TEXT.cannotUndo}
        confirmText={COMMON_TEXT.yesDelete}
        cancelText={COMMON_TEXT.noKeep}
        onConfirm={() => void onConfirmDeletePayment()}
        onCancel={() => setConfirmingDelete(null)}
      />
    )

  return (
    <CardFrame
      ref={root}
      settled={settled}
      editTo={pathTo(CUSTOMER_EDIT, { id: customerId })}
      after={confirmDialog}
    >
      <CustomerCardHeader live customer={data} />
      {feedback !== null && <Notice {...feedback} />}
      {accountGone && <Notice kind="notice" refusal={GONE_NOTICE} />}
      {deletedToast && (
        <div className="toast" role="status">
          <span className="toast__texto">{CUSTOMERS_TEXT.paymentDeleted}</span>
        </div>
      )}
      {deletePaymentOffline && <SinConexion />}
      {deletePaymentFailed && <ErrorGenerico />}

      {data.standing === 'owes' && (
        <div className="ficha-deuda">
          <span className="rotulo ficha-deuda__rotulo">{CUSTOMERS_TEXT.owesYou}</span>
          <span className="cifra-l monto-deuda">{money.money(data.balance)}</span>
          {data.owing_since !== null && (
            <span className="rotulo">{CUSTOMERS_TEXT.since}{formatDateShort(data.owing_since)}</span>
          )}
          <div className="clientes__accion">
            <BotonLink {...paymentLink(customerId, 'card')} icon="cobro">
              {COMMON_TEXT.recordPayment}
            </BotonLink>
          </div>
        </div>
      )}
      {data.standing === 'credit' && (
        <div className="ficha-deuda ficha-deuda--credito">
          <span className="rotulo ficha-deuda__rotulo">{CUSTOMERS_TEXT.creditLabel}</span>
          <span className="cifra-l monto-credito">{money.magnitude(data.balance)}</span>
        </div>
      )}

      <section className="cuenta-cliente" aria-labelledby="cuenta-cliente-titulo">
        <AccountHeading live failure={rows.length > 0 ? failure : undefined} />
        {/* The first read only: a re-read keeps what is drawn. Never beside the failed-read line. */}
        {account.isPending && failure === undefined && <Loading />}
        {/* A failed read with nothing to draw must not look like an empty history. */}
        {rows.length === 0 && failure !== undefined && (failure === 'offline' ? <SinConexion /> : <ErrorGenerico />)}
        {shownRows(rows).map((row) => (
          <AccountRowLine key={rowKey(row)} row={row} to={row.kind === 'sale' ? pathTo(SALE, { id: row.sale.id }) : undefined}>
            {row.kind === 'payment' && (
              <Boton
                variant="icon"
                action="delete"
                ariaLabel={CUSTOMERS_TEXT.deletePayment}
                onClick={() =>
                  setConfirmingDelete({
                    id: row.payment.id,
                    amount: row.payment.amount,
                    method: row.payment.payment_method.name,
                    paid_on: row.payment.paid_on,
                  })
                }
              />
            )}
          </AccountRowLine>
        ))}
      </section>

      <div className="ficha-cliente__pie">
        <BotonLink to={SALE_NEW} state={newSaleFor(customerId)} icon="agregar">
          <span className="ficha-cliente__pie-texto">{CUSTOMERS_TEXT.newSaleTo}{data.name}</span>
        </BotonLink>
      </div>
    </CardFrame>
  )
}
