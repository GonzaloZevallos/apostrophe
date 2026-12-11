/**
 * `BalanceCard`: the Balance block of a Customer's card, drawn only from the account read
 * (`GET /customers/:id/account`), never from the customer record. `balanceCardState` is the one
 * mapping from the query to what shows here; every figure and the age come from the server, and
 * nothing is computed. Until the account has data (loading) and when its read failed (offline or
 * failed) the block is an empty shell of the owes block's own boxes: no digit, no symbol, no
 * wording, no control, so it never claims a balance and its height holds. The global Offline
 * notice is the only message when the network is down.
 */

import { paymentLink } from '../../routes'
import BotonLink from '../../components/BotonLink'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { balanceCardState, type AccountQueryResult } from './balanceCardState'

/** A line's height held with no text a person could read. */
const HOLD = ' '

export default function BalanceCard({
  customerId,
  query,
}: {
  customerId: string
  /** `live`: the card with its Record payment link. */
  actions: 'live'
  query: AccountQueryResult
}) {
  const money = useMoney()
  const state = balanceCardState(query)
  const name = CUSTOMERS_TEXT.balanceGroup

  switch (state.kind) {
    case 'owes':
      return (
        <div role="group" aria-label={name} className="ficha-deuda">
          <span className="cifra-l monto-deuda">{money.keepTogether(CUSTOMERS_TEXT.balanceOwes(money.money(state.balance)))}</span>
          {state.age_days !== null && state.owing_since !== null && (
            <span className="rotulo">{CUSTOMERS_TEXT.oldestDebt(formatDateShort(state.owing_since), state.age_days)}</span>
          )}
          <div className="clientes__accion">
            <BotonLink {...paymentLink(customerId, 'card')} icon="cobro">
              {COMMON_TEXT.recordPayment}
            </BotonLink>
          </div>
        </div>
      )
    case 'nothing':
      return (
        <div role="group" aria-label={name} className="ficha-deuda ficha-deuda--credito">
          <span className="cifra-l">{CUSTOMERS_TEXT.balanceOwesNothing}</span>
        </div>
      )
    case 'credit':
      return (
        <div role="group" aria-label={name} className="ficha-deuda ficha-deuda--credito">
          <span className="cifra-l monto-credito">{money.keepTogether(CUSTOMERS_TEXT.creditAmount(money.magnitude(state.balance)))}</span>
        </div>
      )
    case 'loading':
    case 'offline':
    case 'failed':
      return (
        <div role="group" aria-label={name} aria-busy={state.kind === 'loading'} className="ficha-deuda">
          <span className="cifra-l monto-deuda" aria-hidden="true">{HOLD}</span>
          <span className="rotulo" aria-hidden="true">{HOLD}</span>
          <div className="clientes__accion" style={{ height: 'var(--alto-boton)' }} />
        </div>
      )
  }
}
