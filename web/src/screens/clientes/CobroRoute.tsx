/**
 * `CobroRoute`: the host of Registrar cobro on its own route, `/customers/{id}/payment`. On a
 * computer the frame is a modal over the screen it was opened from (`CobroCompu.dc.html`,
 * ADR-0044: drawn by its own route, so a direct link or a reload opens it with the customer
 * chosen); on a phone it is a bottom sheet over that screen (`Cobro.dc.html`), a dialog
 * on both. The host owns the queries, the gone, error and loading
 * states, the leave guard and where the form goes: "Cerrar", Escape and the backdrop end in one
 * `leave`, and a save in `onDone`; both go back by history or, with none (a direct link), to
 * Clientes. The three closing gestures do nothing while the save is in flight or while the
 * leave confirmation is showing. A save that settles after the seller has left (the discard is
 * confirmed, or the host is unmounted) does nothing here. The balance, the standing and the
 * date come from the API (`GET /customers/{id}`): the browser computes none.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useOutletContext, useParams } from 'react-router'
import { ApiError, NetworkError } from '../../api/client'
import { getCustomer } from '../../api/customers'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { isGone } from '../../api/refusals'
import ErrorGenerico from '../../components/ErrorGenerico'
import GoneScreen from '../../components/GoneScreen'
import LeaveConfirm from '../../components/LeaveConfirm'
import Loading from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import { SheetStackProvider } from '../../components/useSheetStack'
import { useBackOr } from '../../components/useBackOr'
import { useGoneExit } from '../../components/useGoneExit'
import { useLeaveGuard } from '../../components/useLeaveGuard'
import { setJustRecorded } from '../../justRecorded'
import { consumePaymentReturn, setPaymentReturn } from '../../paymentReturn'
import { CUSTOMERS, hasPaymentUnderneath, readPaymentUnderneath } from '../../routes'
import { useViewport } from '../../shell/useViewport'
import Cobro from './Cobro'
import CobroFrame from './CobroFrame'
import { COMMON_TEXT } from '../../copy/common'
import { PAYMENTS_TEXT } from '../../copy/payments'

const LABEL = COMMON_TEXT.recordPayment

/** The element focus returns to after "No, seguí cargando": the title when it is gone or is `body`. */
function stillFocusable(element: Element | null): element is HTMLElement {
  return element instanceof HTMLElement && element !== document.body && element.isConnected
}

/** The Payment method Selector opens its list as a history entry, so the route has a sheet stack. */
export default function CobroRoute() {
  return (
    <SheetStackProvider>
      <CobroHost />
    </SheetStackProvider>
  )
}

function CobroHost() {
  const { id } = useParams<{ id: string }>()
  const customerId = id ?? ''
  const me = useOutletContext<Me>()
  const computer = useViewport() === 'computer'
  const back = useBackOr(CUSTOMERS)
  const { state: entryState } = useLocation()
  const goneExit = useGoneExit('customer-payment', { id: customerId })
  const [dirty, setDirty] = useState(false)
  const [sending, setSending] = useState(false)
  const { blocker, disarm } = useLeaveGuard(dirty)
  const onDirtyChange = useCallback((value: boolean) => setDirty(value), [])
  const titleId = useId()
  const titleRef = useRef<HTMLSpanElement>(null)
  const { data, error, isError } = useQuery({
    queryKey: keys.customer(customerId),
    queryFn: () => getCustomer(customerId),
  })

  // Whether the seller has left. A ref, not state: a save in flight holds the `onDone` of the
  // render in which Save was tapped. It is set by the discard click itself, because the router
  // publishes `blocker.state` in a transition, and by the unmount.
  const leftRef = useRef(false)
  useLayoutEffect(() => {
    // StrictMode runs the effect twice: the body undoes the first cleanup.
    leftRef.current = false
    return () => {
      leftRef.current = true
    }
  }, [])

  // The one way out of every close gesture: none does anything while the save is in
  // flight or while the leave confirmation is showing.
  const blocked = blocker.state === 'blocked'
  // Close, Escape and the backdrop leave the hand-off too: the origin focuses this customer's
  // control, as after a save. Opening the link never does, and the page's place is ScrollSync's.
  const leave = useCallback(() => {
    if (sending || blocked) return
    setPaymentReturn(Number(customerId))
    back()
  }, [sending, blocked, back, customerId])

  // A save leaves the hand-off: the origin focuses this customer's control. One opened from the
  // card also records which row is new.
  function onDone(paymentId: number): void {
    if (leftRef.current) return
    disarm()
    setPaymentReturn(Number(customerId))
    // Both checks: with no state at all `readPaymentUnderneath` answers `card` too.
    if (hasPaymentUnderneath(entryState) && readPaymentUnderneath(entryState) === 'card') {
      setJustRecorded({ customerId: Number(customerId), kind: 'payment', id: paymentId })
    }
    back()
  }

  function onGone(): void {
    if (leftRef.current) return
    disarm()
    goneExit()
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      leave()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [leave])

  // On a computer the title takes focus; on a phone `Sheet` puts it on the first field.
  const ready = data !== undefined
  const focusedTitle = useRef(false)
  useEffect(() => {
    if (!ready || focusedTitle.current) return
    // Decided once, at the first draw: a phone that flips to a computer keeps the focus it has.
    focusedTitle.current = true
    if (computer) titleRef.current?.focus()
  }, [computer, ready])

  const focusBeforeAsking = useRef<Element | null>(null)
  const wasBlocked = useRef(false)
  useEffect(() => {
    if (blocked) {
      if (!wasBlocked.current) {
        focusBeforeAsking.current = document.activeElement
        // The leave was asked, not made: the note `leave` left must not outlive "keep editing".
        consumePaymentReturn()
      }
    } else if (wasBlocked.current) {
      const before = focusBeforeAsking.current
      if (stillFocusable(before)) before.focus()
      else titleRef.current?.focus()
    }
    wasBlocked.current = blocked
  }, [blocked])

  if (isError) {
    const state =
      error instanceof ApiError && isGone(error.code) ? (
        <GoneScreen label={COMMON_TEXT.customers} to={CUSTOMERS} />
      ) : error instanceof NetworkError ? (
        <SinConexion />
      ) : (
        <ErrorGenerico />
      )
    return <CobroFrame computer={computer} label={LABEL} onBackdrop={leave} form={state} />
  }
  if (data === undefined) {
    return <CobroFrame computer={computer} label={LABEL} onBackdrop={leave} form={<Loading />} />
  }

  return (
    <CobroFrame
      computer={computer}
      titleId={titleId}
      onBackdrop={leave}
      form={
        <Cobro
          customerId={customerId}
          customer={data}
          today={me.today}
          titleId={titleId}
          titleRef={titleRef}
          onCancel={leave}
          onDone={onDone}
          onGone={onGone}
          onDirtyChange={onDirtyChange}
          onSendingChange={setSending}
        />
      }
    >
      {blocked && (
        <LeaveConfirm
          blocker={{
            ...blocker,
            proceed: () => {
              leftRef.current = true
              blocker.proceed()
            },
          }}
          question={PAYMENTS_TEXT.discardThePayment}
          detail={COMMON_TEXT.losesWhatYouEntered}
          keepLabel={COMMON_TEXT.noKeepEntering}
          discardLabel={COMMON_TEXT.yesDiscard}
        />
      )}
    </CobroFrame>
  )
}
