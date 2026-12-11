/**
 * The "Nuevo cliente" form (`NuevaVentaCliente.dc.html`), shared by add
 * (/clientes/nuevo) and edit (`/clientes/:id/editar`): only the name is required
 * (GH-54, "a customer's phone number is optional"); the phone field stays, and
 * clearing it on edit is just an ordinary save — the form never rewrites `''` to
 * `null` or tests it for emptiness; that is the domain's job alone (invariants).
 * A refusal maps to its field through `refusals.ts`; a phone or name refusal never
 * repeats what was typed —
 * the field simply keeps it and shows the fixed message next to it. Saving an
 * edit that lands on a `gone` id closes the form, refreshes the list and shows
 * `GONE_NOTICE` instead (plan, "Gone records").
 *
 * The form itself (the sheet, the save and the refusals) is `CustomerFormCore`, its state
 * `useCustomerFormState`; both are guard-free. This file keeps what belongs to the route: the
 * leave guard and its confirmation, the close, and the exits after a save.
 *
 * `ClienteForm` only gates on the existing customer loading before mounting
 * `ClienteFormBody`, so the hook's `useState` initializers run once, already with
 * the right values — no effect re-seeds state after a render (oxlint's
 * `set-state-in-effect`).
 */

import { CUSTOMER, CUSTOMERS, parentOf, pathTo } from '../../routes'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import LeaveConfirm from '../../components/LeaveConfirm'
import { useFlash } from '../../flash/useFlash'
import { useBackOr } from '../../components/useBackOr'
import { useGoneExit } from '../../components/useGoneExit'
import { useLeaveGuard } from '../../components/useLeaveGuard'
import { SheetStackProvider } from '../../components/useSheetStack'
import { useViewport } from '../../shell/useViewport'
import { ApiError, NetworkError } from '../../api/client'
import { type Customer, getCustomer } from '../../api/customers'
import { keys } from '../../api/keys'
import { isGone } from '../../api/refusals'
import ErrorGenerico from '../../components/ErrorGenerico'
import { toast } from '../../components/feedback'
import GoneScreen from '../../components/GoneScreen'
import SinConexion from '../../components/SinConexion'
import Loading from '../../components/Loading'
import CustomerFormCore from './CustomerFormCore'
import { useCustomerFormState } from './useCustomerFormState'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import ContentArea from '../../components/ContentArea'

export const SAVED_TOAST = 'common:customerSaved'
export {
  GENERIC_REFUSAL,
  NAME_REQUIRED,
  PHONE_INVALID,
  PHONE_NEEDS_COUNTRY_CODE,
  PHONE_TAKEN,
} from './CustomerFormCore'

interface Props {
  mode: 'nuevo' | 'editar'
}

/** One sheet stack per screen (ADR-0027): the type list is level 1, above the form (new and edit). */
export default function ClienteForm({ mode }: Props) {
  return (
    <SheetStackProvider>
      <ClienteFormGate mode={mode} />
    </SheetStackProvider>
  )
}

function ClienteFormGate({ mode }: Props) {
  const { id } = useParams<{ id: string }>()
  const customerId = id ?? ''

  const existing = useQuery({
    queryKey: keys.customer(customerId),
    queryFn: () => getCustomer(customerId),
    enabled: mode === 'editar',
  })

  if (mode === 'nuevo') return <ClienteFormBody mode="nuevo" customerId={customerId} />

  if (existing.isError) {
    if (existing.error instanceof ApiError && isGone(existing.error.code)) {
      return <GoneScreen label={COMMON_TEXT.customers} to={CUSTOMERS} />
    }
    if (existing.error instanceof NetworkError) {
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

  if (existing.data === undefined) {
    return (
      <ContentArea as="main" className="pantalla">
        <div className="cuerpo">
          <Loading />
        </div>
      </ContentArea>
    )
  }

  return <ClienteFormBody mode="editar" customerId={customerId} initial={existing.data} />
}

interface BodyProps {
  mode: 'nuevo' | 'editar'
  customerId: string
  initial?: Customer
}

function ClienteFormBody({ mode, customerId, initial }: BodyProps) {
  const navigate = useNavigate()
  const viewport = useViewport()
  const flash = useFlash()

  const state = useCustomerFormState({
    name: initial?.name ?? '',
    phone: initial?.phone ?? '',
    typeId: initial?.customer_type_id == null ? '' : String(initial.customer_type_id),
    phoneLocal: initial?.phone_local ?? null,
  })
  const { blocker, disarm } = useLeaveGuard(state.dirty)
  const parent = parentOf(mode === 'nuevo' ? 'customer-new' : 'customer-edit', viewport)
  const goneExit = useGoneExit(mode === 'nuevo' ? 'customer-new' : 'customer-edit', { id: customerId })
  const close = useBackOr(
    parent === undefined ? CUSTOMERS : pathTo(parent.path, mode === 'editar' ? { id: customerId } : {}),
  )

  return (
    <CustomerFormCore
      mode={mode}
      customerId={customerId}
      state={state}
      computer={viewport === 'computer'}
      computerClass="pantalla"
      computerDialog={false}
      onClose={close}
      onSaved={(saved) => {
        disarm()
        if (mode === 'nuevo') {
          void navigate(pathTo(CUSTOMER, { id: saved.id }), { replace: true, state: toast(SAVED_TOAST) })
        } else {
          flash.armAfterLeaving(SAVED_TOAST)
          close()
        }
      }}
      onGone={() => {
        disarm()
        goneExit()
      }}
      aside={
        blocker.state === 'blocked' && (
          <LeaveConfirm
            blocker={blocker}
            question={CUSTOMERS_TEXT.discardTheCustomer}
            detail={COMMON_TEXT.losesWhatYouEntered}
            keepLabel={COMMON_TEXT.noKeepEntering}
            discardLabel={COMMON_TEXT.yesDiscard}
          />
        )
      }
    />
  )
}
