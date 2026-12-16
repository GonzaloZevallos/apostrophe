/**
 * New sale's Product list (`docs/product/sale-in-progress.md`, "Lista de Products de New sale"):
 * the lines of the sale with their `QuantityField`, then the Most sold rows, then the hint when nothing
 * is sellable. Not mounted by any route until the flip part of GH-496.
 *
 * Every figure is `pricing.ts`'s: the lines' price per unit comes from the parent's `NewSalePricing`
 * (`newSalePricing.ts`, the one `priceSale` over `lineRead.priced`; shipping reaches only its
 * totals, so no line price depends on it), every other row's is `rowPrices` over `saleLineInputsOf` of
 * `lineRead.priced`, so it is priced on the Bulk basis of the priced lines plus one step; "No price"
 * renders exactly when that pricing is `null`. The component computes no money and no quantity, and reads
 * `current_price` nowhere (`nothingSellable` does, for the hint).
 *
 * A line's quantity is a `QuantityField` in its Product's Unit (`docs/product/quantity-field.md`). A line in
 * `lineRead.refused` is decided first, by cause: a refused text (the Unit is known) shows the No price mark from
 * the first keystroke and stays typable with the steps `stepQuantity` allows, and the one refusal sentence is
 * `QuantityField`'s own, after a blur; a line whose Product is gone (no Unit) shows No price and the row's own
 * `lineProductGone` sentence only once `status` is `ready`, and the Loading mark before. The field is
 * `decreaseOnly` (only −) exactly when the line is not refused, the sale is priced and this line has no
 * price: derived each render, never stored.
 *
 * What shows is decided by `status` (`useNewSaleReads`) alone: `loading` is `MOST_SOLD_ROWS` skeleton
 * rows with no text, `refreshing` (and a `'pending'` Customer) keeps the names and the line fields
 * and puts the compact loading mark where a price goes, `failed` is SinConexion for a `NetworkError`
 * and ErrorGenerico for any other error, and `ready` is the list. `rowPrices` runs on
 * no other render, and the lines' prices are read only from a `priced` result. The busy state goes through `LoadingWhile` on the screen's `ContentArea`, which
 * the list counts on and never renders. No state here reads or writes the draft's lines.
 *
 * The stock hint is in the Product's own Unit (`stockText`): none when the Product has no row, no Unit, or the row's
 * Unit is another one; never converted and never defaulting to grams. A Stock answer the front cannot read fails
 * `readStock`, so `stock` is `null` and no row shows a hint.
 *
 * The search field always shows, in every status, and keeps its text (local state, carried nowhere).
 * While it holds text and the list shows its names (`listed`), "Results · N" and the matches in name
 * order replace the hint and the two sections, with the same price marks and "+" rules as the sections;
 * matching, sorting and the highlight are `selectorSearch.ts`'s. No barcode scan and no category
 * select: the Products have neither. While the list shows a skeleton or a failure, no result or count
 * shows.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NetworkError } from '../../api/client'
import Boton from '../../components/Boton'
import ErrorGenerico from '../../components/ErrorGenerico'
import Icono from '../../components/Icono'
import { byFoldedName, matchesQuery, matchRange } from '../../components/selectorSearch'
import Loading, { LoadingWhile } from '../../components/Loading'
import SinConexion from '../../components/SinConexion'
import { formatQuantity } from '../../format/quantity'
import { useMoney } from '../../format/moneyContext'
import { NO_PRICE_HINT, SALES_TEXT } from '../../copy/sales'
import { nothingSellable } from '../../sales/nothingSellable'
import FieldRefusal from '../../components/FieldRefusal'
import { QuantityField } from '../../components/QuantityField'
import { newSaleReady, type LineRead, type NewSalePricing } from '../../sales/newSalePricing'
import {
  priceLinesInputOf,
  rowPrices,
  signedHundredthsOfApiGrams,
  type LinePricing,
} from '../../sales/pricing'
import { MOST_SOLD_ROWS, mostSoldRows } from '../../sales/productList'
import { saleLineInputsOf } from '../../sales/saleLines'
import type { NewSaleReads } from '../../sales/useNewSaleReads'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import { safeHundredths } from '../../domain/stockUnit'
import type { Unit } from '../../domain/units'
import type { Variety } from '../Variedades'

const TEXT = SALES_TEXT.newSale

interface NuevaVentaProductosProps extends Pick<NewSaleReads, 'status' | 'products' | 'settings' | 'mostSoldIds' | 'stock' | 'failed'> {
  /** The sale's Customer type id, `null` for none, or `'pending'` while the Customer read is in flight
   * and only then: the parent maps a failed Customer read, the list never decides what it means. */
  customerTypeId: number | null | 'pending'
  draft: SaleDraftApi
  /** The sale's one price result: `notReady` while a figure cannot be priced, else the `priceSale` the
   * parent made. The list prices no line itself. */
  pricing: NewSalePricing
  /** The one read of the draft's lines (`useNewSalePricing`): the rows that are not in the sale are priced on
   * the Bulk basis of `priced` only, and a line in `refused` shows No price and its refusal as it is. `null`
   * while the Products are not loaded. */
  lineRead: LineRead | null
  /** A Product's last known name, for the lines of the sale (safe for a Product the list has shown). */
  nameOf: (id: number) => string
  /** The name and price of a line was tapped: the host opens that line's detail. */
  onOpenLine: (productId: number) => void
}

export default function NuevaVentaProductos(props: NuevaVentaProductosProps) {
  const { status, products, settings, mostSoldIds, stock, failed, customerTypeId, draft, pricing, lineRead, nameOf, onOpenLine } = props
  const { t } = useTranslation()
  const money = useMoney()
  const lines = draft.state.lines
  const refusalId = useId()
  const [query, setQuery] = useState('')
  const searching = query.trim() !== ''

  // The one condition under which a figure is priced: every read is in for the sale's date and the
  // Customer is known. `pending` stands for the marks, whatever the status was.
  const readyReads = useMemo(() => {
    const reads = { status, products, settings, mostSoldIds, customerTypeId }
    return newSaleReady(reads) ? reads : null
  }, [status, products, settings, mostSoldIds, customerTypeId])
  const ready = readyReads !== null

  // The names and steppers of a loaded list stay while the date's figures come: which Most sold rows
  // there are depends on ids only, never on a price.
  const listed =
    (status === 'ready' || status === 'refreshing') && products !== null && mostSoldIds !== null
  const mostSold = useMemo(
    () =>
      listed
        ? mostSoldRows(
            mostSoldIds,
            products,
            lines.map((line) => line.productId),
            MOST_SOLD_ROWS,
          )
        : [],
    [listed, mostSoldIds, products, lines],
  )

  // The draft as `rowPrices` reads it: the rows are priced on the whole Sale's Bulk basis.
  const priceInputs = useMemo(() => priceLinesInputOf(saleLineInputsOf(lineRead?.priced ?? [])), [lineRead])

  const rows = useMemo(
    () =>
      readyReads === null
        ? new Map<number, LinePricing | null>()
        : rowPrices({
            lines: priceInputs,
            productIds: mostSold,
            products: readyReads.products,
            customerTypeId: readyReads.customerTypeId,
            pricingSettings: readyReads.settings,
          }),
    [readyReads, mostSold, priceInputs],
  )

  const inSale = useMemo(() => new Set(lines.map((line) => line.productId)), [lines])

  /** A result's "+" turns into its stepper in place: focus follows to the stepper's "+", or a keyboard or
   * screen reader loses its place. */
  const rowNodes = useRef(new Map<number, HTMLLIElement>())
  const focusAfterAdd = useRef<number | null>(null)
  useEffect(() => {
    const id = focusAfterAdd.current
    if (id === null || !inSale.has(id)) return
    focusAfterAdd.current = null
    const buttons = rowNodes.current.get(id)?.querySelectorAll('button')
    buttons?.[buttons.length - 1]?.focus()
  }, [inSale])

  // The Products that match, and the lines whose Product the answer no longer lists, matched by their last name.
  const matches = useMemo(() => {
    if (!listed || !searching) return []
    const listedIds = new Set(products.map((product) => product.id))
    const gone = lines.filter((line) => !listedIds.has(line.productId)).map((line) => ({ id: line.productId, name: nameOf(line.productId) }))
    return [...products.map((product) => ({ id: product.id, name: product.name })), ...gone]
      .filter((candidate) => matchesQuery(candidate.name, query))
      .sort(byFoldedName)
  }, [listed, searching, products, lines, nameOf, query])

  const matchPrices = useMemo(
    () =>
      readyReads === null
        ? new Map<number, LinePricing | null>()
        : rowPrices({
            lines: priceInputs,
            productIds: matches.filter((match) => !inSale.has(match.id)).map((match) => match.id),
            products: readyReads.products,
            customerTypeId: readyReads.customerTypeId,
            pricingSettings: readyReads.settings,
          }),
    [readyReads, matches, inSale, priceInputs],
  )

  const field = (
    <label className="campo">
      <span className="visualmente-oculto">{TEXT.productSearchLabel}</span>
      <input
        className="campo__input nv-productos__buscar"
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={TEXT.productSearchPlaceholder}
        value={query}
        onChange={(event) => {
          focusAfterAdd.current = null
          setQuery(event.target.value)
        }}
      />
    </label>
  )

  if (status === 'failed') {
    return (
      <div className="nv-productos">
        {field}
        {failed instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />}
      </div>
    )
  }

  if (!listed) {
    return (
      <div className="nv-productos">
        {field}
        <LoadingWhile active />
        <ul className="nv-productos__lista">
          {Array.from({ length: MOST_SOLD_ROWS }, (_, index) => (
            <li key={index} className="nv-productos__fila nv-productos__fila--esqueleto" aria-hidden="true">
              <span className="cargando__barra cargando__barra--corta" />
              <span className="cargando__barra cargando__barra--corta" />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  const byId = new Map(products.map((product) => [product.id, product]))
  const pricedLines = new Map(
    (pricing.kind === 'priced' ? pricing.sale.lines : []).map((line) => [line.id, line.pricing]),
  )
  const stockOf = new Map((stock ?? []).map((row) => [row.product_id, { quantity: row.quantity, unit: row.unit }]))
  const hint = ready ? nothingSellable(products) : null

  /** The Stock in the Product's own Unit: none for no row, no Unit or another Unit, never converted. */
  function stockText(productId: number, productUnit: Unit | null): string | null {
    const row = stockOf.get(productId)
    if (row === undefined || productUnit === null || row.unit !== productUnit) return null
    const hundredths = safeHundredths(signedHundredthsOfApiGrams(row.quantity))
    return hundredths === null ? null : TEXT.productStock(formatQuantity(hundredths, row.unit))
  }

  const noPriceMark = (
    <span className="nv-productos__precio nv-productos__precio--sin cifra-n">
      <span className="aviso-ambar__icono">
        <Icono nombre="atencion" />
      </span>
      {TEXT.lineNoPrice}
    </span>
  )
  const loadingMark = (
    <span className="nv-productos__precio cifra-n">
      <Loading compacto />
    </span>
  )

  function priceCell(figure: LinePricing | null | undefined) {
    return (
      <span className="nv-productos__precio cifra-n">
        {pricing.kind !== 'priced' ? (
          <Loading compacto />
        ) : figure === null || figure === undefined ? (
          TEXT.productNoPrice
        ) : (
          money.money(figure.pricePerGram)
        )}
      </span>
    )
  }

  function nameCell(name: string, known: boolean) {
    const range = searching && known ? matchRange(name, query) : null
    if (range === null) return name
    return (
      <>
        {name.slice(0, range[0])}
        <mark className="nv-productos__marca">{name.slice(range[0], range[1])}</mark>
        {name.slice(range[1])}
      </>
    )
  }

  function datos(name: string, productId: number, productUnit: Unit | null, known: boolean) {
    const stockLabel = known ? stockText(productId, productUnit) : null
    return (
      <span className="nv-productos__datos">
        <span className="nv-productos__nombre">{nameCell(name, known)}</span>
        {stockLabel === null ? null : <span className="nv-productos__stock">{stockLabel}</span>}
      </span>
    )
  }

  function rowRef(productId: number) {
    return (node: HTMLLIElement | null) => {
      if (node === null) rowNodes.current.delete(productId)
      else rowNodes.current.set(productId, node)
    }
  }

  function lineRow(productId: number, product: Variety | undefined) {
    const line = lines.find((candidate) => candidate.productId === productId)
    if (line === undefined) return null
    const name = nameOf(productId)
    // A Product no longer offered has no Unit, never a default one.
    const unit = product?.unit ?? null
    // Refused is decided first. A refused text (Unit known) is typable and its sentence is QuantityField's; a
    // Product gone (no Unit) has the row's own sentence, only once the Products are in (`ready`), never while a
    // date's answer is still coming, since the read may change with it.
    const refusal = lineRead?.refused.find((refused) => refused.productId === productId)?.refusal
    const textRefused = refusal !== undefined && unit !== null
    const goneRefused = refusal !== undefined && unit === null
    const refused = textRefused || goneRefused
    // While the Customer's type is pending only the lines it cannot change have a price (`fixed`); the
    // rest are `undefined`, which draws the Loading mark.
    const linePricing = pricing.kind === 'typePending' ? pricing.fixed.get(productId)?.pricing : pricedLines.get(String(productId))
    // A line with no price on the sale's date may only go down; never a refused line, never stored.
    const decreaseOnly = !refused && pricing.kind === 'priced' && linePricing === null
    return (
      <li key={productId} ref={rowRef(productId)} className="nv-productos__fila nv-productos__fila--linea">
        {/* The row proper (name, price, field) is its own flex line; a refusal of the Product goes below it. */}
        <div className="nv-productos__linea">
          <span className="nv-productos__abrir">
            <Boton variant="row" ariaLabel={TEXT.lineOpenDetail(name)} onClick={() => onOpenLine(productId)}>
              {datos(name, productId, unit, product !== undefined)}
              {textRefused || (goneRefused && status === 'ready') ? (
                noPriceMark
              ) : goneRefused || linePricing === undefined ? (
                loadingMark
              ) : pricing.kind === 'typePending' ? (
                // A fixed line's price is settled even while the type is not: shown as it is, never "No price".
                <span className="nv-productos__precio cifra-n">
                  {linePricing === null ? <Loading compacto /> : money.money(linePricing.pricePerGram)}
                </span>
              ) : pricing.kind === 'priced' && linePricing === null ? (
                noPriceMark
              ) : (
                priceCell(linePricing)
              )}
            </Boton>
          </span>
          <QuantityField
            unit={unit}
            productName={name}
            text={line.quantityText}
            checked={line.quantityChecked}
            floor="positive"
            readOnly={false}
            decreaseOnly={decreaseOnly}
            decreaseName={TEXT.productDecrease(name)}
            increaseName={TEXT.productIncrease(name)}
            onTextChange={(text, checked) => {
              draft.writeQuantity(productId, text, checked)
            }}
          />
        </div>
        {goneRefused && status === 'ready' ? <FieldRefusal id={`${refusalId}-${productId}`}>{refusal}</FieldRefusal> : null}
      </li>
    )
  }

  function add(productId: number) {
    if (searching) focusAfterAdd.current = productId
    draft.addProduct(productId)
  }

  function addRow(product: Variety, figure: LinePricing | null | undefined) {
    return (
      <li key={product.id} ref={rowRef(product.id)} className="nv-productos__fila">
        {datos(product.name, product.id, product.unit, true)}
        {priceCell(figure)}
        {!ready || figure === null || figure === undefined ? null : (
          <span className="nv-productos__paso">
            <Boton variant="row" ariaLabel={TEXT.productAdd(product.name)} onClick={() => add(product.id)}>
              <span aria-hidden="true">+</span>
            </Boton>
          </span>
        )}
      </li>
    )
  }

  const results = (
    <section className="nv-productos__seccion" aria-label={TEXT.productsResults(matches.length)}>
      <h2 className="nv-productos__titulo">{TEXT.productsResults(matches.length)}</h2>
      {matches.length === 0 ? null : (
        <ul className="nv-productos__lista">
          {matches.map((match) => {
            const product = byId.get(match.id)
            return inSale.has(match.id) || product === undefined ? lineRow(match.id, product) : addRow(product, matchPrices.get(match.id))
          })}
        </ul>
      )}
    </section>
  )

  const sections = (
    <>
      {hint === null ? null : (
        <p className="pie nueva-venta__sin-vendible">
          <span className="aviso-ambar__icono">
            <Icono nombre="atencion" />
          </span>
          <span>{hint === 'noProducts' ? t('emptyStates:selectorNoVarieties') : NO_PRICE_HINT}</span>
        </p>
      )}
      {lines.length === 0 ? null : (
        <section className="nv-productos__seccion" aria-label={TEXT.productsInSale(lines.length)}>
          <h2 className="nv-productos__titulo">{TEXT.productsInSale(lines.length)}</h2>
          <ul className="nv-productos__lista">{lines.map((line) => lineRow(line.productId, byId.get(line.productId)))}</ul>
        </section>
      )}
      {mostSold.length === 0 ? null : (
        <section className="nv-productos__seccion" aria-label={TEXT.productsMostSold}>
          <h2 className="nv-productos__titulo">{TEXT.productsMostSold}</h2>
          <ul className="nv-productos__lista">
            {mostSold.flatMap((id) => {
              const product = byId.get(id)
              return product === undefined ? [] : [addRow(product, rows.get(id))]
            })}
          </ul>
        </section>
      )}
    </>
  )

  return (
    <div className="nv-productos">
      {field}
      <LoadingWhile active={!ready} />
      {searching ? results : sections}
    </div>
  )
}
