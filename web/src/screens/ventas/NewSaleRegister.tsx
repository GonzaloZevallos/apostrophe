/**
 * `NewSaleRegister`: the computer layout of New sale (drawing `NuevaVentaClienteCompu`), as its own
 * component beside `NuevaVentaSheet`. Mounted by `NewSaleSheetHost` at computer width, which
 * `router.tsx` maps `sale-new` to; only the host imports it.
 *
 * Left, the Products table, unchanged. Right, the Sale in progress panel with exactly three children: the
 * head (title and Close), the scroll area (the Customer line, only once the sale has a Customer, then the Customer typeahead, the re-pricing note, one `SaleLine` per line, the
 * empty text, the date/shipping/note row) and the bar, outside the scroll area so Collect never scrolls away.
 * The panel is not a dialog. With nobody chosen there is no Customer line at all: the empty search box is how the
 * register says so. The line is the Sheet's `CustomerLine` with no `action` (the search box below it changes
 * the Customer), and a failed Customer read's notice sits right under it, outside `customerWrap`.
 *
 * `onCustomerFieldLeft` says the seller left the Customer field without choosing: the focus moved out of
 * `customerWrap`. It is not said while the register is `inert` (something covers it, which is not leaving),
 * from a choice until the field is focused from outside again, or when the browser window lost the focus
 * (`armedAfterBlur`). A mousedown inside the wrapper on anything but the input or a button is prevented: on
 * the field's label it would take the focus to nowhere, which reads as leaving. It is listened for on the
 * element from an effect: the wrapper is not a control, and nothing on it is tappable.
 *
 * It reads the draft, the Customer, the reads, the pricing and the typeahead's text only from props; its only
 * state is the Date, shipping and note row's open state (inside `DateShippingNoteRow`), and a ref remembers
 * that the Customer field has just had a choice. It runs two effects: the mousedown listener above, and one for
 * focus: the host's `focusRequest` is acted on at most once (`handledRef`), a request present at mount is
 * ignored, and nothing is acted on while `inert`, so a request made under a covering fires once when it
 * clears. The typeahead's text is the host's (`customerQuery`, `onCustomerQueryChange`); `queryEpoch` remounts
 * the typeahead (a remount never takes focus). It computes no price, total, note or refusal: they come from
 * `pricing`, `saleBarState`, `saleLineStateOf` and `shippingRefusalOf`. A Unit is read only
 * through `productUnitOf`. A line's text is read and stepped by its `QuantityField` and written through
 * `draft.writeQuantity`; a quantity is raised from the table only through `addOrRaise`. Both go through the
 * original `draft`, never the copy handed to the table, so the raise reads the draft's own snapshot.
 */

import { type FocusEvent, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import Sheet from '../../components/Sheet'
import { SALES_TEXT } from '../../copy/sales'
import { useMoney } from '../../format/moneyContext'
import { armedAfterBlur } from '../../sales/customerTypeahead'
import type { CompleteSale, LineRead, NewSalePricing } from '../../sales/newSalePricing'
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
import CustomerLine from './CustomerLine'
import CustomerTypeahead from './CustomerTypeahead'
import DateShippingNoteRow from './DateShippingNoteRow'
import ProductResultsTable from './ProductResultsTable'
import SaleBar from './SaleBar'
import { SaleLine } from './SaleLineRow'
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
  /** A line's name was tapped: the host opens its detail. */
  onOpenLine: (productId: number) => void
  onCollect: (sale: CompleteSale) => void
  onClose: () => void
  /** True while something is over the register: the main frame takes `inert`. */
  inert: boolean
  /** The host's one-shot ask to focus the Customer typeahead or the Products search; `n` names the request. */
  focusRequest?: FocusRequest | null
  /** The typeahead's text, which the host keeps; it seeds the field when it mounts. */
  customerQuery?: string
  onCustomerQueryChange?: (query: string) => void
  /** Changing it remounts the typeahead (empty or seeded again). */
  queryEpoch?: number
  /** The seller left the Customer field without choosing. */
  onCustomerFieldLeft?: () => void
}

export interface FocusRequest {
  target: 'customer' | 'search'
  n: number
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
  focusRequest = null,
  customerQuery = '',
  onCustomerQueryChange,
  queryEpoch = 0,
  onCustomerFieldLeft,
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
  const customerWrap = useRef<HTMLDivElement>(null)
  const productsWrap = useRef<HTMLDivElement>(null)
  const handledRef = useRef<number | null>(focusRequest === null ? null : focusRequest.n)
  useEffect(() => {
    if (focusRequest === null || focusRequest.n === handledRef.current || inert) return
    handledRef.current = focusRequest.n
    const wrap = focusRequest.target === 'customer' ? customerWrap.current : productsWrap.current
    wrap?.querySelector('input')?.focus()
  }, [focusRequest, inert])
  // True from a choice until the field is focused from outside again.
  const choseRef = useRef(false)
  function onCustomerFocus(event: FocusEvent<HTMLDivElement>): void {
    if (!event.currentTarget.contains(event.relatedTarget)) choseRef.current = false
  }
  function onCustomerBlur(event: FocusEvent<HTMLDivElement>): void {
    const { currentTarget: wrap, relatedTarget: next } = event
    if (wrap.contains(next) || wrap.closest('[inert]') !== null || choseRef.current) return
    if (!armedAfterBlur({ hasDestination: next !== null, pageFocused: document.hasFocus() })) return
    onCustomerFieldLeft?.()
  }
  useEffect(() => {
    const wrap = customerWrap.current
    if (wrap === null) return undefined
    function keepFocus(event: MouseEvent): void {
      if (event.target instanceof Element && event.target.closest('input, button') === null) event.preventDefault()
    }
    wrap.addEventListener('mousedown', keepFocus)
    return () => wrap.removeEventListener('mousedown', keepFocus)
  }, [])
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
      <div className="nv-register__products" ref={productsWrap} role="group" aria-label={REGISTER_TEXT.tableName}>
        <ProductResultsTable
          draft={tableDraft}
          customerTypeId={customerTypeIdOf(customer)}
          lineRead={lineRead}
          nameOf={nameOf}
          addWhilePending
        />
      </div>
      <section aria-label={REGISTER_TEXT.panelName} className="nv-register__panel">
        <div className="nv-register__head">
          <h2 className="panel__titulo">{REGISTER_TEXT.panelTitle}</h2>
          <Boton variant="icon" action="close" ariaLabel={t('common:close')} onClick={onClose} />
        </div>
        <div className="nv-register__scroll">
          {customer.kind !== 'none' && (
            <CustomerLine customer={customer} status={reads.status} settings={reads.settings} />
          )}
          <div ref={customerWrap} onFocus={onCustomerFocus} onBlur={onCustomerBlur}>
            <CustomerTypeahead
              key={queryEpoch}
              recentIds={recentCustomerIds}
              onChosen={(picked) => {
                choseRef.current = true
                onChosen(picked)
              }}
              onCreate={onCreate}
              defaultQuery={customerQuery}
              onQueryChange={onCustomerQueryChange}
            />
          </div>
          {repricingNote !== undefined && (
            <p className="nv-cliente__aviso" role="status">
              {repricingNote.kind === 'type' ? TEXT.pricesForApplied(repricingNote.name) : TEXT.listPricesApplied}
            </p>
          )}
          {lines.length > 0 && (
            <ul className="nv-register__lines">
              {lines.map(({ productId, quantityText, quantityChecked }) => {
                const unit = productUnitOf(productOf(productId))
                return (
                  <li key={productId} className="nv-register__line">
                    <SaleLine
                      layout="register"
                      name={nameOf(productId)}
                      nameRange={null}
                      stock={null}
                      state={saleLineStateOf({ status: reads.status, pricing, lineRead, productId, unit })}
                      unit={unit}
                      text={quantityText}
                      checked={quantityChecked}
                      onTextChange={(text, checked) => draft.writeQuantity(productId, text, checked)}
                      onOpenLine={() => onOpenLine(productId)}
                    />
                  </li>
                )
              })}
            </ul>
          )}
          {lines.length === 0 && <p className="nv-register__empty">{REGISTER_TEXT.linesEmpty}</p>}
          <DateShippingNoteRow
            draft={draft}
            title={REGISTER_TEXT.moreDetails}
            noteLoading={pricing.kind !== 'priced'}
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
