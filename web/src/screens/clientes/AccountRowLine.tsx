/**
 * One line of a customer's account (`ClienteFicha`): the date, what happened, the amount and the
 * running balance. `ClienteFicha` draws it with its delete control as `children`; the card behind
 * a sheet (`CustomerCardBehind`) draws it without one, so the two cannot drift apart.
 *
 * With `to` the line's content is a link to that screen, marked as entered from the Account
 * (`sales/accountEntry.ts`). The link stops short of `children`, so a control never nests in it.
 */

import type { ReactNode } from 'react'
import type { AccountRow } from '../../api/payments'
import InAppLink from '../../components/InAppLink'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { FROM_ACCOUNT } from '../../sales/accountEntry'
import { type BalanceTone, ledgerRowView, rowKey } from './accountRows'

/** The balance line's class, by the tone `ledgerRowView` chose: amber only for what is
 * owed, the neutral/blue accent for a credit, plain ink for a settled balance. */
const BALANCE_TONE_CLASS: Record<BalanceTone, string> = {
  debt: 'monto-deuda',
  credit: 'monto-credito',
  neutral: '',
}

export default function AccountRowLine({ row, to, children }: { row: AccountRow; to?: string; children?: ReactNode }) {
  const money = useMoney()
  const view = ledgerRowView(row, money)
  const line = (
    <>
      <span className="cuenta-cliente__fecha">{formatDateShort(row.date)}</span>
      <div className="cuenta-cliente__texto">
        <span className="cuenta-cliente__titulo">{view.title}</span>
        <span className="cuenta-cliente__sub">{view.sub}</span>
      </div>
      <div className="cuenta-cliente__cifras">
        <span className="cuenta-cliente__monto cifra-s">{view.own}</span>
        <span className={`cuenta-cliente__saldo cifra-n ${BALANCE_TONE_CLASS[view.balanceTone]}`.trim()}>{view.balance}</span>
      </div>
    </>
  )
  return (
    <div
      className={to === undefined ? 'cuenta-cliente__fila' : 'cuenta-cliente__fila cuenta-cliente__fila--enlace'}
      data-account-row={rowKey(row)}
    >
      {to === undefined ? (
        line
      ) : (
        <InAppLink className="cuenta-cliente__enlace" to={to} state={FROM_ACCOUNT}>
          {line}
        </InAppLink>
      )}
      {children}
    </div>
  )
}
