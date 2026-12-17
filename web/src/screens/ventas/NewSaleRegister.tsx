/**
 * `NewSaleRegister`: the computer layout of New sale (drawing `NuevaVentaClienteCompu`), as its own
 * component beside `NuevaVentaSheet`. Not mounted: only `NewSaleSheetHost` may import it, and nothing imports
 * that (`architecture/newSaleRegisterUnrouted.test.ts`). It is in `front-exclude.json` until then.
 *
 * Left, the Products table, unchanged. Right, the Sale in progress panel with exactly three children: the
 * head (title and Close), the scroll area (Customer typeahead, the re-pricing note, one row per line, the
 * empty text, the date/shipping/note row) and the bar, outside the scroll area so Collect never scrolls away.
 * The panel is not a dialog.
 *
 * It holds no state and runs no effect, and it computes no price, total, note or refusal: they come from
 * `pricing`, `saleBarState`, `saleLineStateOf`, `collectStateOf` and `shippingRefusalOf`. A Unit is read only
 * through `productUnitOf` and a quantity is raised only through `addOrRaise`; the table's Add goes through the
 * original `draft`, never the copy handed to the table, so the raise reads the draft's own snapshot.
 */

import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import Sheet from '../../components/Sheet'
import { SALES_TEXT } from '../../copy/sales'
import { useMoney } from '../../format/moneyContext'
import { collectStateOf, type CompleteSale, type LineRead, type NewSalePricing } from '../../sales/newSalePricing'
import {
  type CustomerView,
  customerTypeIdOf,
  type RepricingNote,
  saleBarState,
  saleLineStateOf,
} from '../../sales/newSaleView'
import { productUnitOf } from '../../sales/pricing'
import { isDirty } from '../../sales/saleDraft'
import { addOrRaise } from '../../sales/saleLines'
import { shippingRefusalOf } from '../../sales/shipping'
import type { NewSaleReads } from '../../sales/useNewSaleReads'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import type { Customer } from '../../api/customers'
import type { CustomerPrefill } from '../../sales/customerSearch'
import CustomerTypeahead from './CustomerTypeahead'
import DateShippingNoteRow from './DateShippingNoteRow'
import ProductResultsTable from './ProductResultsTable'
import SaleBar from './SaleBar'
import SaleLineRow from './SaleLineRow'
import './NewSaleRegister.css'

const TEXT = SALES_TEXT.newSale
const REGISTER_TEXT = SALES_TEXT.newSaleRegister

export interface NewSaleRegisterProps {
  draft: SaleDraftApi
  customer: CustomerView
  /** The reads and the one price result, from the host's `useNewSalePricing`. */
  reads: NewSaleReads
  pricing: NewSalePricing
  /** The host's re-pricing note; absent draws nothing. */
  repricingNote?: RepricingNote
  /** The one read of the draft's lines and the last-known Product names, from the same `useNewSalePricing`. */
  lineRead: LineRead | null
  nameOf: (id: number) => string
  recentCustomerIds: readonly number[]
  /** A Customer, or `null` for No customer. */
  onChosen: (customer: Customer | null) => void
  onCreate: (prefill: CustomerPrefill) => void
  /** A line's name and price was tapped: the host opens its detail. */
  onOpenLine: (productId: number) => void
  onCollect: (sale: CompleteSale) => void
  onClose: () => void
  /** True while something is over the register: the main frame takes `inert`. */
  inert: boolean
}

export default function NewSaleRegister({
  draft,
  customer,
  reads,
  pricing,
  repricingNote,
  lineRead,
  nameOf,
  recentCustomerIds,
  onChosen,
  onCreate,
  onOpenLine,
  onCollect,
  onClose,
  inert,
}: NewSaleRegisterProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const { lines } = draft.state
  const productOf = (id: number) => reads.products?.find((product) => product.id === id)
  // The table calls `addProduct` for a Product it shows; the register turns that into add-or-raise. The
  // closure reads the original `draft` (its `state` is this render's snapshot), never the copy below.
  const tableDraft: SaleDraftApi = {
    ...draft,
    addProduct: (id: number) => addOrRaise(draft, id, productUnitOf(productOf(id))),
  }
  const bar = saleBarState({ status: reads.status, customer, pricing, lineCount: lines.length })

  return (
    <Sheet
      computer
      computerDialog={false}
      frameTag="main"
      computerClass="pantalla nv-register"
      touched={isDirty(draft.state)}
      onClose={onClose}
      inert={inert}
    >
      <div className="nv-register__products" role="group" aria-label={REGISTER_TEXT.tableName}>
        <ProductResultsTable
          draft={tableDraft}
          customerTypeId={customerTypeIdOf(customer)}
          lineRead={lineRead}
          nameOf={nameOf}
        />
      </div>
      <section aria-label={REGISTER_TEXT.panelName} className="nv-register__panel">
        <div className="nv-register__head">
          <h2 className="panel__titulo">{REGISTER_TEXT.panelTitle}</h2>
          <Boton variant="icon" action="close" ariaLabel={t('common:close')} onClick={onClose} />
        </div>
        <div className="nv-register__scroll">
          <CustomerTypeahead recentIds={recentCustomerIds} onChosen={onChosen} onCreate={onCreate} />
          {repricingNote !== undefined && (
            <p className="nv-cliente__aviso" role="status">
              {repricingNote.kind === 'type' ? TEXT.pricesForApplied(repricingNote.name) : TEXT.listPricesApplied}
            </p>
          )}
          {lines.map(({ productId }) => {
            const state = saleLineStateOf({
              status: reads.status,
              pricing,
              lineRead,
              productId,
              unit: productUnitOf(productOf(productId)),
            })
            return (
              <SaleLineRow
                key={productId}
                name={nameOf(productId)}
                nameRange={null}
                stock={null}
                price={state.price}
                onOpenLine={() => onOpenLine(productId)}
              />
            )
          })}
          {lines.length === 0 && <p className="nv-register__empty">{REGISTER_TEXT.linesEmpty}</p>}
          <DateShippingNoteRow
            draft={draft}
            title={REGISTER_TEXT.moreDetails}
            noteLoading={collectStateOf(pricing, nameOf).kind === 'loading'}
            shippingRefusal={shippingRefusalOf(draft.state.shipping, money.format)}
          />
        </div>
        <div className="nv-register__bar">
          <SaleBar bar={bar} lineCount={lines.length} onCollect={onCollect} />
        </div>
      </section>
    </Sheet>
  )
}
