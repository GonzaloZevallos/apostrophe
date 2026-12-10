/**
 * The top of a Customer's card (`ClienteFicha.dc.html`): the avatar, the name with the Customer
 * type's name beside it as plain muted text, and the phone on its own line. It reads only the
 * Customer record, never the account, so it shows as soon as the Customer loads. Without a
 * `customer` it is the blank header: the same root and height, no avatar and no text, for loading
 * and the failures. The phone is left out when there is none: no label, no dash.
 *
 * Only the live card (`live`) marks the name as the return-to-place fallback; the card behind the
 * edit sheet draws no focus target.
 */

import Avatar from '../../components/Avatar'
import { useCustomerTypeName } from './useCustomerTypeName'

export interface CustomerCardHeaderProps {
  live: boolean
  customer?: { name: string; phone_display: string | null; customer_type_id: number | null }
}

function LoadedHeader({ live, customer }: { live: boolean; customer: NonNullable<CustomerCardHeaderProps['customer']> }) {
  const typeName = useCustomerTypeName(customer.customer_type_id)
  return (
    <>
      <Avatar name={customer.name} />
      <div className="ficha-cliente__datos">
        <div className="ficha-cliente__titulo">
          {live ? (
            <span className="encabezado__titulo" tabIndex={-1} data-place="card-heading">{customer.name}</span>
          ) : (
            <span className="encabezado__titulo">{customer.name}</span>
          )}
          {typeName !== undefined && <span className="ficha-cliente__tipo">{typeName}</span>}
        </div>
        {customer.phone_display !== null && <span className="ficha-cliente__telefono">{customer.phone_display}</span>}
      </div>
    </>
  )
}

export default function CustomerCardHeader({ live, customer }: CustomerCardHeaderProps) {
  return (
    <div className="ficha-cliente__encabezado">
      {customer !== undefined && <LoadedHeader live={live} customer={customer} />}
    </div>
  )
}
