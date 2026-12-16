/**
 * `NuevaVentaSheet`: the frame of New sale (drawings `NuevaVenta` and `NuevaVentaOscuro`), drawn inside
 * the shared `Sheet` as `CollectSheet` is. Not routed: no route or navigation entry mounts it until the
 * flip part of GH-496, and `front-exclude.json` lists it until then.
 *
 * It holds the Customer row at the top, New sale's Product list, and the sale bar as the last child of
 * `SheetActions`. Its host owns Escape, the system back, the Customer (a `CustomerView`, Change and
 * the choice of another one) and what happens after Collect.
 *
 * - The one price result comes in as the `reads` and `pricing` props, from the host's `useNewSalePricing`
 *   (the `pricedSaleOf` run once per render): every figure here is read from it, this component does no
 *   money arithmetic and never calls `priceSale`.
 * - The sale bar's one state is `saleBarState`: Collect exists only in the `total` state and is never
 *   drawn disabled; in every other state there is no Collect button at all. It is a sibling of the
 *   `role="status"` region, never inside it.
 * - The re-pricing note is the host's `repricingNote` prop: one muted `role="status"` line right under the
 *   row, never in place of its price line and absent (no gap) when there is none.
 * - The Customer row's price line is `customerPriceLineOf` alone: a failed read never shows a label.
 * - A failed Customer types read has one notice under the Customer row, the one `typesNoticeOf` says: the
 *   existing `SinConexion` or `ErrorGenerico`, unwrapped, no button.
 * - The Sheet is touched exactly when the draft has a line (`isDirty`), and its Close leaves at once.
 */

import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import ErrorGenerico from '../../components/ErrorGenerico'
import Loading from '../../components/Loading'
import Sheet, { SheetActions } from '../../components/Sheet'
import SinConexion from '../../components/SinConexion'
import { SALES_TEXT } from '../../copy/sales'
import { useMoney } from '../../format/moneyContext'
import type { CompleteSale, LineRead, NewSalePricing } from '../../sales/newSalePricing'
import {
  type CustomerView,
  customerPriceLineOf,
  customerTypeIdOf,
  type PriceLine,
  type RepricingNote,
  saleBarState,
  type SaleBarState,
  typesNoticeOf,
} from '../../sales/newSaleView'
import { isDirty } from '../../sales/saleDraft'
import type { NewSaleReads } from '../../sales/useNewSaleReads'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import NuevaVentaProductos from './NuevaVentaProductos'

const TEXT = SALES_TEXT.newSale

export interface NuevaVentaSheetProps {
  draft: SaleDraftApi
  customer: CustomerView
  /** The reads and the one price result, from the host's `useNewSalePricing`. */
  reads: NewSaleReads
  pricing: NewSalePricing
  /** The host's re-pricing note, drawn as one muted line under the Customer row; absent draws nothing. */
  repricingNote?: RepricingNote
  /** The one read of the draft's lines and the last-known Product names, from the same `useNewSalePricing`. */
  lineRead: LineRead | null
  nameOf: (id: number) => string
  onClose: () => void
  onChangeCustomer: () => void
  onCollect: (sale: CompleteSale) => void
  /** A line's name and price was tapped: the host opens its detail. */
  onOpenLine: (productId: number) => void
  /** The Sheet frame, passed through (`computerClass` is the host's own frame on a computer). */
  computer: boolean
  computerClass: string
  computerDialog: boolean
}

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

/** The status region's content: the copy text, with the total's figure in a figure element that never splits. */
function BarText({ bar, lineCount, figure }: { bar: SaleBarState; lineCount: number; figure: string | null }) {
  switch (bar.kind) {
    case 'empty':
      return <>{TEXT.addProductToCollect}</>
    case 'count':
      return <>{TEXT.itemsCount(lineCount)}</>
    case 'counting':
      return (
        <>
          {TEXT.itemsCount(lineCount)}
          <Loading compacto />
        </>
      )
    case 'total': {
      const shown = figure ?? ''
      const text = TEXT.itemsTotal(bar.n, shown)
      const at = text.lastIndexOf(shown)
      return (
        <>
          {text.slice(0, at)}
          <span className="cifra-m sale-bar__cifra">{shown}</span>
          {text.slice(at + shown.length)}
        </>
      )
    }
    default: {
      const unreachable: never = bar
      return unreachable
    }
  }
}

export default function NuevaVentaSheet({
  draft,
  customer,
  reads,
  pricing,
  repricingNote,
  lineRead,
  nameOf: productNameOf,
  onClose,
  onChangeCustomer,
  onCollect,
  onOpenLine,
  computer,
  computerClass,
  computerDialog,
}: NuevaVentaSheetProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const titleId = useId()
  const { state } = draft
  const { status, settings } = reads
  const customerTypeId = customerTypeIdOf(customer)
  const { lines } = state
  const bar = saleBarState({ status, customer, pricing, lineCount: lines.length })
  const line = customerPriceLineOf({ customer, status, settings })
  const name = nameOf(customer)
  const notice = typesNoticeOf(customer, status)

  return (
    <Sheet
      computer={computer}
      computerClass={computerClass}
      computerDialog={computerDialog}
      titleId={titleId}
      touched={isDirty(state)}
      onClose={onClose}
    >
      <div className="encabezado-fila">
        <span id={titleId} className="panel__titulo">
          {t('common:newSale')}
        </span>
        <Boton variant="icon" action="close" ariaLabel={t('common:close')} onClick={onClose} />
      </div>
      <div className="nv-cliente">
        <div className="nv-cliente__texto">
          <span className="nv-cliente__nombre">{name ?? <Loading compacto />}</span>
          <PriceLineText line={line} />
        </div>
        <Boton variant="link" onClick={onChangeCustomer}>
          {t('common:change')}
        </Boton>
      </div>
      {repricingNote !== undefined && (
        <p className="nv-cliente__aviso" role="status">
          {repricingNote.kind === 'type' ? TEXT.pricesForApplied(repricingNote.name) : TEXT.listPricesApplied}
        </p>
      )}
      {notice === 'network' && <SinConexion />}
      {notice === 'server' && <ErrorGenerico />}
      <NuevaVentaProductos
        {...reads}
        customerTypeId={customerTypeId}
        draft={draft}
        pricing={pricing}
        lineRead={lineRead}
        nameOf={productNameOf}
        onOpenLine={onOpenLine}
      />
      <SheetActions>
        <div className="sale-bar">
          <div className="sale-bar__estado" role="status">
            <BarText
              bar={bar}
              lineCount={lines.length}
              figure={bar.kind === 'total' ? money.money(bar.sale.totals.total) : null}
            />
          </div>
          {bar.kind === 'total' && (
            <Boton textOnly="submit" type="submit" onClick={() => onCollect(bar.sale)}>
              {SALES_TEXT.collectShort}
            </Boton>
          )}
        </div>
      </SheetActions>
    </Sheet>
  )
}
