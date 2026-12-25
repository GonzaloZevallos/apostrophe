/**
 * What sits behind the edit-customer sheet on a phone (ADR-0062): the customer's card, from the
 * card's own query keys, so opened from inside the app it is already cached. It draws only from
 * resolved data: while pending and on any error (a gone customer included) it is empty, and the
 * form route shows its own gone handling. It keeps the card's header (name, type and phone), balance and account
 * rows, and draws no chrome, no `h1`, no ids and no control (its top row is empty: the same height as
 * the card's, so the page does not jump when the sheet closes).
 */

import { useQuery } from '@tanstack/react-query'
import { getCustomer } from '../../api/customers'
import { keys } from '../../api/keys'
import { getAccount } from '../../api/payments'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import AccountRowLine from './AccountRowLine'
import { rowKey, shownRows } from './accountRows'
import CustomerCardTopRow from './CustomerCardTopRow'
import CustomerCardHeader from './CustomerCardHeader'

export default function CustomerCardBehind({ customerId }: { customerId: string }) {
  const money = useMoney()
  const customer = useQuery({
    queryKey: keys.customer(customerId),
    queryFn: () => getCustomer(customerId),
    retry: false,
  })
  const account = useQuery({
    queryKey: keys.customerAccount(customerId),
    queryFn: () => getAccount(customerId),
    enabled: customer.data !== undefined,
    retry: false,
  })

  const data = customer.data
  if (data === undefined) return null

  return (
    <div className="pantalla">
      <div className="cuerpo">
        <CustomerCardTopRow />
        <CustomerCardHeader live={false} customer={data} />
        {data.standing === 'owes' && (
          <div className="ficha-deuda">
            <span className="rotulo ficha-deuda__rotulo">{CUSTOMERS_TEXT.owesYou}</span>
            <span className="cifra-l monto-deuda">{money.money(data.balance)}</span>
            {data.owing_since !== null && (
              <span className="rotulo">{CUSTOMERS_TEXT.since}{formatDateShort(data.owing_since)}</span>
            )}
          </div>
        )}
        {data.standing === 'credit' && (
          <div className="ficha-deuda ficha-deuda--credito">
            <span className="rotulo ficha-deuda__rotulo">{CUSTOMERS_TEXT.creditLabel}</span>
            <span className="cifra-l monto-credito">{money.magnitude(data.balance)}</span>
          </div>
        )}
        {account.data !== undefined && (
          <section className="cuenta-cliente">
            <span className="rotulo cuenta-cliente__encabezado">{CUSTOMERS_TEXT.accountHeading}</span>
            {shownRows(account.data.rows).map((row) => (
              <AccountRowLine key={rowKey(row)} row={row} />
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
