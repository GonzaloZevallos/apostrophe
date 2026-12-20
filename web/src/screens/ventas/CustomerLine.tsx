/**
 * `CustomerLine`: the Customer of the Sale in progress as one line, shared by the phone Sheet's row and the
 * register's line above its search box: the name (or "No customer", or the Loading mark where the name is not
 * known), the price line, and the failure notice `customerNoticeOf` says (`SinConexion` or `ErrorGenerico`,
 * unwrapped, no button). It derives nothing from the reads: it draws only the `CustomerView`, `status` and
 * `settings` it is given. `action` is the caller's own control (the Sheet's Change link); the register passes none. `between` is what the
 * Sheet draws between the row and the notice (its Re-pricing note).
 * Not routed: it is only mounted by the Sheet and the register, which are unrouted until the flip.
 */

import type { ReactNode } from 'react'
import ErrorGenerico from '../../components/ErrorGenerico'
import Loading from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import { SALES_TEXT } from '../../copy/sales'
import { type CustomerView, customerNoticeOf, customerPriceLineOf, type PriceLine } from '../../sales/newSaleView'
import type { NewSaleReads } from '../../sales/useNewSaleReads'

const TEXT = SALES_TEXT.newSale

/** The Customer row's first line: the name, "No customer", or the Loading mark where the name is not known. */
function nameOf(customer: CustomerView): string | null {
  switch (customer.kind) {
    case 'none':
      return SALES_TEXT.noCustomer
    case 'known':
    case 'typePending':
      return customer.name
    case 'failed':
      return customer.name
    case 'namePending':
    case 'nameFailed':
      return null
    default: {
      const unreachable: never = customer
      return unreachable
    }
  }
}

function PriceLineText({ line }: { line: PriceLine }) {
  switch (line.kind) {
    case 'list':
      return <span className="nv-cliente__linea">{TEXT.listPrices}</span>
    case 'type':
      return <span className="nv-cliente__linea">{TEXT.pricesFor(line.name)}</span>
    case 'loading':
      return <Loading compacto />
    case 'none':
      return null
    default: {
      const unreachable: never = line
      return unreachable
    }
  }
}

export interface CustomerLineProps {
  customer: CustomerView
  status: NewSaleReads['status']
  settings: NewSaleReads['settings']
  action?: ReactNode
  /** Drawn between the row and the failure notice: the Sheet's Re-pricing note keeps its place there. */
  between?: ReactNode
}

export default function CustomerLine({ customer, status, settings, action, between }: CustomerLineProps) {
  const line = customerPriceLineOf({ customer, status, settings })
  const name = nameOf(customer)
  const notice = customerNoticeOf(customer, status)
  return (
    <>
      <div className="nv-cliente">
        <div className="nv-cliente__texto">
          <span className="nv-cliente__nombre">{name ?? <Loading compacto />}</span>
          <PriceLineText line={line} />
        </div>
        {action}
      </div>
      {between}
      {notice === 'network' && <SinConexion />}
      {notice === 'server' && <ErrorGenerico />}
    </>
  )
}
