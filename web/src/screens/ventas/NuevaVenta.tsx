/**
 * `NuevaVenta`/`NuevaVentaCompu` (`sales.md`, "On screen: Nueva venta"): loading a
 * sale in the middle of a chat — date, customer, one or more lines, shipping, a
 * note and how it was paid, each line priced live from `sales/pricing.ts` (plan,
 * invariants: the preview computes line totals and special-price rates only there).
 * What the screen shows after saving is what the API answered, never the preview
 * (invariants) — this screen only navigates to the new sale's detail, with the
 * "Venta guardada" notice as history state; `VentaDetalle` (`sales-list-and-detail`)
 * owns rendering that notice and its Deshacer.
 *
 * Prices (`GET /api/products?on=`) and, when opened via "Nueva venta a <name>", the
 * chosen customer, are fetched under the frozen `sale-form` keys
 * (`api/keys.ts`): `gcTime: 0`, `staleTime: Infinity`, no refetch on focus,
 * reconnect or an interval (plan, invariants) — every mount and every date change
 * fetches fresh, and nothing an earlier mount or another screen cached ever
 * surfaces here. The one other refetch is on `sale.no_price_that_day`.
 *
 * The leave guard (`useLeaveGuard`, invariants: "reading a ref at call time") only
 * blocks Back/close once something has been typed, and never blocks the
 * replace-navigation a successful save performs — `disarm()` short-circuits the
 * blocker's predicate once `onSubmit` has already saved.
 *
 * The line editor (plan, "Binding UX decision: the line editor" — no design file
 * draws it): one open line at a time, in place. `openKey` names which line is
 * open; every other line renders as the design's closed row (name, grams as a
 * large figure, price per gram, `ReglaInsignia` and the line total) or, when it
 * carries a message with no valid preview, as an incomplete row (the variety name
 * or "Sin variedad" plus that message, never figures). `combinedLineError` is the
 * one source of a line's message, in the plan's priority order.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { tooManyDecimalsMessage } from '../../api/amountRefusal'
import { ApiError, NetworkError, UNKNOWN_CODE, get, post } from '../../api/client'
import type { Customer } from '../../api/customers'
import { customerTypesQueryOptions } from '../../api/customerTypes'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { resolveOverride, type RefusalCode } from '../../api/refusals'
import type { PaymentMethod } from '../../api/payments'
import Boton from '../../components/Boton'
import { SALE, SALES, pathTo } from '../../routes'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { readNewSaleState, saleJustSaved } from '../../components/feedback'
import Icono from '../../components/Icono'
import LeaveConfirm from '../../components/LeaveConfirm'
import Loading, { LoadingAnuncio } from '../../components/Loading'
import SelectorPago from '../../components/SelectorPago'
import SinConexion from '../../components/SinConexion'
import { useBackOr } from '../../components/useBackOr'
import { useLeaveGuard } from '../../components/useLeaveGuard'
import { useViewport } from '../../shell/useViewport'
import { SheetStackProvider, useSheet } from '../../components/useSheetStack'
import { useVisualViewport } from '../../components/useVisualViewport'
import { formatDateLong, formatDateShort, maxSaleDate } from '../../format/dates'
import { formatGrams, type MoneyFormat } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import MoneyInput from '../../components/MoneyInput'
import { parseGrams, parseMoneyInput } from '../../format/parse'
import {
  type LineValidation,
  type PayState,
  paymentChoiceOf,
  type PricingSettings,
  fromHundredths,
  priceLines,
  quoteOf,
  saleTotals,
  toHundredths,
  validateSale,
} from '../../sales/pricing'
import { paymentMethodName } from '../../sales/paymentMethods'
import { parseShipping } from '../../sales/shipping'
import { isMethodUnavailable } from '../../sales/saleRefusal'
import { type SaleBody, saleBodyOf } from '../../sales/saleBody'
import { nothingSellable } from '../../sales/nothingSellable'
import {
  pricingSettingsOf,
  saleFormPricingSettingsQuery,
  saleFormProductsQuery,
} from '../../sales/saleFormQueries'
import { OWING_HINT, SALES_TEXT } from '../../copy/sales'
import type { Variety } from '../Variedades'
import NuevaVentaCliente from './NuevaVentaCliente'
import NuevaVentaLinea, { type LinePreview, type LineState } from './NuevaVentaLinea'
import SaleExpenseSheet, { ExpenseRow } from './SaleExpenseSheet'
import { productCount } from './saleLineCount'
import { useLeaveQuestion } from './leaveQuestion'
import { COMMON_TEXT } from '../../copy/common'
import { GENERIC_REFUSAL_MESSAGE } from '../../copy/settings'
import ContentArea from '../../components/ContentArea'

export const GENERIC_REFUSAL = GENERIC_REFUSAL_MESSAGE
export const NO_LINES_MESSAGE = SALES_TEXT.addAtLeastOne
export { OWING_HINT }
export const PAYMENT_REQUIRED_MESSAGE = SALES_TEXT.pickHowPaid
export const LINE_GRAMS_INVALID = SALES_TEXT.enterGrams
export const LINE_VARIETY_MISSING = COMMON_TEXT.pickAVariety

function emptyLine(): LineState {
  return {
    key: typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    varietyId: '',
    varietyName: '',
    grams: '',
    gift: false,
    specialPrice: '',
  }
}

function isBlank(line: LineState): boolean {
  return line.varietyId === '' && line.grams.trim() === '' && !line.gift && line.specialPrice.trim() === ''
}

interface SavedSale {
  id: number
}

type SubmitOverrides = Partial<
  Record<
    RefusalCode,
    { field: 'customer' | 'shipping' | 'note' | 'date' | 'payment' | 'form'; message: string }
  >
>

function submitOverrides(format: MoneyFormat): SubmitOverrides {
  return {
    'sale.owing_without_customer': { field: 'customer', message: OWING_HINT },
    'sale.shipping_negative': { field: 'shipping', message: SALES_TEXT.shippingNotNegative },
    'sale.note_too_long': { field: 'note', message: SALES_TEXT.noteTooLong },
    'sale.date_in_future': { field: 'date', message: COMMON_TEXT.dateCannotBeFuture },
    'sale.payment_required': { field: 'payment', message: PAYMENT_REQUIRED_MESSAGE },
    'sale.customer_not_found': { field: 'form', message: GENERIC_REFUSAL },
    'sale.variety_not_found': { field: 'form', message: GENERIC_REFUSAL },
    'sale.lines_missing': { field: 'form', message: GENERIC_REFUSAL },
    'sale.gift_with_special_price': { field: 'form', message: GENERIC_REFUSAL },
    'sale.special_price_invalid': { field: 'form', message: GENERIC_REFUSAL },
    'sale.grams_invalid': { field: 'form', message: GENERIC_REFUSAL },
    'sale.rule_broken': { field: 'form', message: GENERIC_REFUSAL },
    'money.too_many_decimals': { field: 'form', message: tooManyDecimalsMessage(format) },
    'sale.price_quote_invalid': { field: 'form', message: GENERIC_REFUSAL },
  }
}

/** One sheet stack per screen (ADR-0027): Elegir cliente is level 1, Nuevo cliente level 2. */
export default function NuevaVenta() {
  return (
    <SheetStackProvider>
      <NuevaVentaForm />
    </SheetStackProvider>
  )
}

function NuevaVentaForm() {
  const me = useOutletContext<Me>()
  const money = useMoney()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  // Save looks unready before the choice on the phone only; the computer draws it as it always did.
  const onPhone = useViewport() === 'phone'
  // The expense Sheet over the sale (phone only): what the host mirrors of its own history entry.
  const [expenseOpen, setExpenseOpen] = useState(false)
  const expenseActive = expenseOpen && onPhone
  // What the Expense reports, and a latch for a save: the form keeps reporting a changed field
  // after it saved, which must not count as a change that a leave would lose.
  const [expenseDirty, setExpenseDirty] = useState(false)
  const [expenseSaved, setExpenseSaved] = useState(false)
  const expenseLive = expenseActive && expenseDirty && !expenseSaved
  const [closeNonce, setCloseNonce] = useState(0)
  const appliedCloseRef = useRef(0)
  const rowRef = useRef<HTMLElement | null>(null)
  const wasExpenseActiveRef = useRef(false)

  const initialCustomerId = readNewSaleState(location.state)

  const [date, setDate] = useState(me.today)
  const [customerOverride, setCustomerOverride] = useState<Customer | null | undefined>(undefined)
  const [lines, setLines] = useState<LineState[]>(() => [emptyLine()])
  const [openKey, setOpenKey] = useState<string>(() => lines[0]?.key ?? '')
  const [shipping, setShipping] = useState('0')
  const [note, setNote] = useState('')
  const [payState, setPayState] = useState<PayState | null>(null)
  // Held only while the state is Paid: leaving Paid empties it, so Paid → Owing → Paid starts empty.
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [methodRefused, setMethodRefused] = useState(false)
  const [methodGone, setMethodGone] = useState<string | null>(null)
  const methodFieldRef = useRef<HTMLButtonElement | null>(null)
  const customerSheet = useSheet(1)
  // The expense Sheet's own handle: a save closes it through this one, not the customer sheet's.
  const expenseSheet = useSheet(1)
  // `useSheet(1).isOpen` is true for any sheet at level 1, a line's Product list included:
  // the customer Sheet mounts only when the seller opened it.
  const [customerAsked, setCustomerAsked] = useState(false)
  const [customerWasOpen, setCustomerWasOpen] = useState(customerSheet.isOpen)
  if (customerWasOpen !== customerSheet.isOpen) {
    setCustomerWasOpen(customerSheet.isOpen)
    if (customerWasOpen) setCustomerAsked(false)
  }
  const customerShown = customerAsked && customerSheet.isOpen
  // A level-1 Selector list (a line's Product list, the Payment method list) is open on a sheet: it
  // is drawn in `listHost`, outside the form, and the form beneath is `inert`, so what is covered is
  // reported as covered (mobile check) and unreachable. Every Selector in the form shares `listHost`.
  const [listHost, setListHost] = useState<HTMLElement | null>(null)
  const pickerListOpen = useViewport() !== 'computer' && customerSheet.isOpen && !customerAsked && !expenseActive
  // The Phone country list of "Pick a customer"'s new customer is a third sheet, over the sale.
  const countryListSheet = useSheet(3)
  const countryListOpen = useViewport() !== 'computer' && countryListSheet.isOpen
  function askCustomer(): void {
    setCustomerAsked(true)
    customerSheet.open()
  }
  const [formError, setFormError] = useState<string | null>(null)
  const [shippingError, setShippingError] = useState<string | null>(null)
  const [noteError, setNoteError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{
    lineKey: string
    field: 'variety' | 'grams' | 'specialPrice'
    nonce: number
  } | null>(null)
  const focusNonceRef = useRef(0)
  const appliedNonceRef = useRef(0)
  const formRef = useRef<HTMLFormElement | null>(null)
  useVisualViewport(formRef)

  const varietyFieldRef = useRef<HTMLButtonElement | null>(null)
  const gramsFieldRef = useRef<HTMLInputElement | null>(null)
  const specialPriceFieldRef = useRef<HTMLInputElement | null>(null)

  const varietiesQuery = useQuery(saleFormProductsQuery(date))

  // The switches come with each day's prices: on opening and on every date change.
  const settingsQuery = useQuery(saleFormPricingSettingsQuery(date))

  const customerByIdQuery = useQuery({
    queryKey: keys.saleFormCustomer(initialCustomerId ?? ''),
    queryFn: () => get<Customer>(`/customers/${initialCustomerId ?? ''}`),
    enabled: initialCustomerId !== null,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const customer: Customer | null =
    customerOverride !== undefined ? customerOverride : (customerByIdQuery.data ?? null)
  const varieties = varietiesQuery.data ?? []
  // Until the first prices arrive the body is the shared loading state; after a date change
  // the form stays and every figure that depends on a price waits behind a compact bar.
  // A read that failed or is paused is named by `readFailure` below: the form body and its notice
  // slot then render, with no figure on it.
  const readFailure: Error | null =
    (varietiesQuery.isError && !varietiesQuery.isFetching ? varietiesQuery.error : null) ??
    (settingsQuery.isError && !settingsQuery.isFetching ? settingsQuery.error : null) ??
    (varietiesQuery.fetchStatus === 'paused' || settingsQuery.fetchStatus === 'paused' ? new NetworkError() : null)
  const opening = (varietiesQuery.isPending || settingsQuery.isPending) && readFailure === null
  // The hint is worked out only from a successful answer for the date shown: `isSuccess` stays
  // true while a date change keeps the previous day's list (`isPlaceholderData`), so both count.
  // Both answers for the date shown, or nothing: every reader of a price goes through `known`.
  const known =
    varietiesQuery.isSuccess &&
    settingsQuery.isSuccess &&
    !varietiesQuery.isPlaceholderData &&
    !settingsQuery.isPlaceholderData
      ? { products: varietiesQuery.data, settings: pricingSettingsOf(settingsQuery.data) }
      : null
  const pricesKnown = known !== null
  // While no read has failed, the figures that wait for a price show the loading look.
  const loadingFigures = !pricesKnown && readFailure === null
  const sellable = known === null ? null : nothingSellable(known.products)
  // While the next date's answer is awaited, the previous one decides only how much room the open
  // line keeps for the hint: it is drawn hidden and never read (a failed answer keeps none).
  const reservedHint = varietiesQuery.isPlaceholderData ? nothingSellable(varietiesQuery.data) : null
  const settings: PricingSettings | null =
    settingsQuery.data === undefined ? null : pricingSettingsOf(settingsQuery.data)

  const customerTypeId = customer?.customer_type_id ?? null
  // The name for the badge: the list of types is asked only while it can matter.
  const customerTypesQuery = useQuery({
    ...customerTypesQueryOptions(),
    enabled: settings?.vip === true && customerTypeId !== null,
  })
  const customerTypeName = customerTypesQuery.data?.find((type) => type.id === customerTypeId)?.name ?? null

  function chooseCustomer(chosen: Customer | null): void {
    setCustomerOverride(chosen)
    if (chosen === null && payState === 'owing') setPayState(null)
  }

  function choosePayState(next: PayState): void {
    setPayState(next)
    setMethod(null)
    setMethodRefused(false)
    setMethodGone(null)
  }

  function updateLine(key: string, patch: Partial<LineState>): void {
    setLines((previous) => previous.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  /** Opens `targetKey` in place, closing whatever was open — removing it first if
   * it was left blank and the sale has more than one line (plan: "a line closed
   * with nothing typed is removed, unless it is the sale's only line"). */
  function openLine(targetKey: string): void {
    if (targetKey === openKey) return
    setLines((previous) => {
      const current = previous.find((line) => line.key === openKey)
      if (current !== undefined && isBlank(current) && previous.length > 1) {
        return previous.filter((line) => line.key !== current.key)
      }
      return previous
    })
    setOpenKey(targetKey)
  }

  /** "Agregar otra variedad": always ends with exactly one more open line than
   * before, dropping the just-open line first if it was left blank. */
  function addLine(): void {
    const created = emptyLine()
    setLines((previous) => {
      const withoutBlankOpen = previous.filter((line) => !(line.key === openKey && isBlank(line)))
      return [...withoutBlankOpen, created]
    })
    setOpenKey(created.key)
    // The new line's Product field takes focus once it is on the page; its list stays closed.
    focusNonceRef.current += 1
    setFocusRequest({ lineKey: created.key, field: 'variety', nonce: focusNonceRef.current })
  }

  /** "Quitar", only offered on the open line when the sale has more than one —
   * the next open line is whichever remains first. */
  function removeLine(key: string): void {
    setLines((previous) => {
      if (previous.length <= 1) return previous
      const next = previous.filter((line) => line.key !== key)
      const nextFirst = next[0]
      if (key === openKey && nextFirst !== undefined) setOpenKey(nextFirst.key)
      return next
    })
  }

  function varietyOf(id: string): Variety | undefined {
    return varieties.find((variety) => String(variety.id) === id)
  }

  function specialPriceOf(line: LineState): number | null {
    if (line.specialPrice.trim() === '') return null
    const parsed = parseMoneyInput(line.specialPrice, money.format)
    return parsed.ok ? parsed.value : null
  }

  /** `parseMoneyInput` already rejects `$0`, a decimal or a negative amount —
   * but today's code must still never fall silently back to list/bulk pricing for
   * such a line (sales.md: "Precio especial doesn't accept $0"). A line with
   * something typed in `specialPrice` that doesn't parse is its own error, distinct
   * from "no special price at all" (an empty field), and blocks saving the same way
   * `validateSale`'s own errors do. */
  function specialPriceErrorFor(line: LineState): string | null {
    if (line.specialPrice.trim() === '') return null
    const parsed = parseMoneyInput(line.specialPrice, money.format)
    if (parsed.ok) return null
    return parsed.tooManyDecimals
      ? tooManyDecimalsMessage(money.format)
      : SALES_TEXT.specialPriceAboveZero(money.attached(0))
  }

  const lineValidations: LineValidation[] = lines
    .filter((line) => line.varietyId !== '')
    .map((line) => {
      const variety = varietyOf(line.varietyId)
      return {
        id: line.key,
        varietyName: variety?.name ?? line.varietyName,
        gift: line.gift,
        specialPrice: specialPriceOf(line),
        quote: variety !== undefined ? quoteOf(variety, null) : null,
      }
    })

  function noPriceErrorFor(key: string): string | null {
    for (const error of errors) {
      if (error.field === `line:${key}` && 'message' in error) return error.message
    }
    return null
  }

  /** The one message a line shows, in the plan's priority order: an invalid typed
   * special price; `validateSale`'s "no price that day"; bad grams; a missing
   * variety when something else was typed. A fully blank line never reaches here
   * closed (it is removed instead), so returning `null` here only ever means a
   * line that prices cleanly. */
  function combinedLineError(line: LineState): string | null {
    const special = specialPriceErrorFor(line)
    if (special !== null) return special
    const noPrice = pricesKnown ? noPriceErrorFor(line.key) : null
    if (noPrice !== null) return noPrice
    const gramsTyped = line.grams.trim() !== ''
    const somethingTyped = line.varietyId !== '' || gramsTyped || line.gift || line.specialPrice.trim() !== ''
    if (!parseGrams(line.grams).ok && somethingTyped) return LINE_GRAMS_INVALID
    if (line.varietyId === '' && somethingTyped) return LINE_VARIETY_MISSING
    return null
  }

  const priced =
    known === null
      ? []
      : priceLines({
          lines: lines.map((line) => {
            const grams = parseGrams(line.grams)
            const special = specialPriceOf(line)
            return {
              id: line.key,
              // A Product the day's list does not hold prices nothing, as before.
              productId: varietyOf(line.varietyId)?.id ?? null,
              gramsHundredths: grams.ok ? toHundredths(grams.value) : null,
              gift: line.gift,
              special:
                specialPriceErrorFor(line) !== null
                  ? { kind: 'invalid' as const }
                  : special === null
                    ? { kind: 'none' as const }
                    : { kind: 'amount' as const, value: special },
            }
          }),
          products: known.products,
          customerTypeId,
          pricingSettings: known.settings,
        })
  const previews: (LinePreview | null)[] = lines.map((line, index) => {
    const pricing = priced[index]?.pricing ?? null
    const grams = parseGrams(line.grams)
    if (pricing === null || !grams.ok) return null
    return {
      ...pricing,
      gramsHundredths: toHundredths(grams.value),
      typeName: pricing.rule === 'type' ? customerTypeName : null,
    }
  })
  // The grams are what was typed, not a price: they are summed on their own and stay while the
  // prices are unknown. The money total is built only from `known`.
  const gramsOf = (line: LineState, index: number): number => {
    const preview = previews[index]
    if (preview !== null && preview !== undefined) return preview.gramsHundredths
    if (pricesKnown) return 0
    const typed = parseGrams(line.grams)
    return line.varietyId !== '' && typed.ok ? toHundredths(typed.value) : 0
  }
  // Read only while the prices are known: the unknown case carries no total.
  const saleTotal: number | null =
    known === null
      ? null
      : saleTotals(
          lines.map((line, index) => ({
            gift: line.gift,
            gramsHundredths: previews[index]?.gramsHundredths ?? 0,
            lineTotal: previews[index]?.lineTotal ?? 0,
          })),
          parseShipping(shipping, money.format) ?? 0,
        ).total
  const gramsSoldHundredths = lines.reduce((sum, line, index) => (line.gift ? sum : sum + gramsOf(line, index)), 0)
  const gramsGiftedHundredths = lines.reduce((sum, line, index) => (line.gift ? sum + gramsOf(line, index) : sum), 0)
  // Without both answers the total is unknown: no line is judged for a price and the method rule,
  // which reads the total, is dropped instead of being judged against 0.
  const errors = validateSale({
    payState,
    method,
    // The method rule is the only reader of the total and is dropped below while it is unknown.
    total: saleTotal ?? 0,
    hasCustomer: customer !== null,
    lines: pricesKnown ? lineValidations : [],
  }).filter((error) => pricesKnown || error.field !== 'method')

  const touched =
    customer !== null ||
    note.trim() !== '' ||
    shipping !== '0' ||
    lines.some((line) => !isBlank(line))
  const { blocker, disarm } = useLeaveGuard(touched || expenseLive, {
    sheetFloor: expenseActive ? 1 : undefined,
    sheetDirty: expenseLive,
  })
  // Lines with a Product chosen: the strip's N and the toast wording read this one count.
  const n = productCount(lines)
  const leaveWords = useLeaveQuestion(blocker, { touched, strip: n > 0, onTop: 'expense' })
  const leaveConfirm = leaveWords !== null && (
    <LeaveConfirm
      blocker={blocker}
      question={leaveWords.question}
      detail={leaveWords.detail}
      keepLabel={COMMON_TEXT.noKeepEntering}
      discardLabel={COMMON_TEXT.yesDiscard}
    />
  )

  // A saved expense asks for the Sheet to close: a nonce compared with a ref, never a state
  // cleared by an effect. The close is `sheet.close()`; the host's mirror clears `expenseOpen`.
  useEffect(() => {
    if (closeNonce === appliedCloseRef.current) return
    appliedCloseRef.current = closeNonce
    expenseSheet.close()
  }, [closeNonce, expenseSheet])

  // Focus returns to the Expense tile once the Sheet has closed, however it closed.
  useEffect(() => {
    if (wasExpenseActiveRef.current && !expenseActive) rowRef.current?.querySelector('button')?.focus()
    wasExpenseActiveRef.current = expenseActive
  }, [expenseActive])

  const save = useMutation({
    mutationFn: (body: SaleBody) => post<SavedSale>('/sales', body),
  })

  // The lines are unreachable while a save is in flight (`locked`, the `inert` on the
  // lines' container below): a save's answer runs `openLine` or navigates, and would
  // otherwise swap or unmount a line whose Product list is open — a history entry the
  // Selector does not pop on unmount.
  const locked = save.isPending

  // Saving with a line in error opens and focuses that field (plan, "Saving"):
  // `openLine` may or may not change `openKey` (the line could already be open),
  // so the actual `.focus()` call waits for this effect, which re-runs once a
  // fresh `focusRequest` lands, after the line's own fields are on the page. The
  // request's own `nonce` (never reset) is what makes a second request with the same
  // field at fault count as a new one — a plain `setState` inside the effect would
  // only start another, unnecessary render (oxlint's own `set-state-in-effect`).
  // While `locked` the effect does nothing, and a request is applied once, after
  // that lock lifts: `appliedNonceRef` remembers it, so the lock lifting again on a
  // later save never takes focus back for a request already served. Guarded on
  // `openKey === focusRequest.lineKey`, so a request never steals focus from a line
  // the seller opened by hand afterwards — only the field this same request named,
  // on the line it named, is ever focused.
  useEffect(() => {
    if (locked || focusRequest === null) return
    if (focusRequest.nonce === appliedNonceRef.current) return
    if (focusRequest.lineKey !== openKey) return
    appliedNonceRef.current = focusRequest.nonce
    const ref =
      focusRequest.field === 'grams'
        ? gramsFieldRef
        : focusRequest.field === 'specialPrice'
          ? specialPriceFieldRef
          : varietyFieldRef
    ref.current?.focus()
  }, [focusRequest, openKey, locked])

  function fieldForError(line: LineState): 'variety' | 'grams' | 'specialPrice' {
    if (specialPriceErrorFor(line) !== null) return 'specialPrice'
    if (noPriceErrorFor(line.key) !== null) return 'variety'
    if (!parseGrams(line.grams).ok) return 'grams'
    return 'variety'
  }

  const close = useBackOr(SALES)

  // The one message in the alert span: a refused save's, else the generic one for a read that
  // failed with anything but a lost connection (that one is the Offline notice).
  const noticeError =
    formError ?? (readFailure !== null && !(readFailure instanceof NetworkError) ? ERROR_GENERICO_MENSAJE : null)

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setFormError(null)
    setShippingError(null)
    setNoteError(null)
    setDateError(null)
    setPaymentError(null)
    setMethodRefused(false)
    setOffline(false)

    const firstInError = lines.find((line) => combinedLineError(line) !== null)
    if (firstInError !== undefined) {
      openLine(firstInError.key)
      focusNonceRef.current += 1
      setFocusRequest({
        lineKey: firstInError.key,
        field: fieldForError(firstInError),
        nonce: focusNonceRef.current,
      })
      return
    }

    const filled = lines.filter((line) => line.varietyId !== '')
    if (filled.length === 0) {
      setFormError(NO_LINES_MESSAGE)
      return
    }
    const shippingCharged = parseShipping(shipping, money.format)
    if (shippingCharged === null) {
      const refused = parseMoneyInput(shipping, money.format)
      setShippingError(
        !refused.ok && refused.tooManyDecimals ? tooManyDecimalsMessage(money.format) : SALES_TEXT.shippingNotNegative,
      )
      return
    }
    // Paid above $0 with no method: the refusal draws at the field and nothing is sent, so the
    // save never enters its pending state.
    if (errors.some((error) => error.field === 'method')) {
      setMethodRefused(true)
      methodFieldRef.current?.focus()
      return
    }

    const body = saleBodyOf({
      date,
      customerId: customer?.id ?? null,
      shippingCharged,
      note,
      payment: paymentChoiceOf(payState, method, saleTotal ?? 0),
      lines: filled.map((line) => {
        const grams = parseGrams(line.grams)
        return {
          productId: Number(line.varietyId),
          quantity: grams.ok ? grams.value : '0',
          gift: line.gift,
          specialPrice: specialPriceOf(line),
        }
      }),
    })

    try {
      const saved = await save.mutateAsync(body)
      disarm()
      navigate(pathTo(SALE, { id: saved.id }), { replace: true, state: saleJustSaved() })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        // The session boundary already cleared the cache and is navigating to
        // Entrar (queryClient.ts's MutationCache.onError).
        return
      }
      if (caught instanceof ApiError && caught.code === 'sale.no_price_that_day') {
        // The one other refetch (plan, invariants): a partner may have deleted the
        // price between this form's own fetch and now. Awaited, so the cache
        // already carries the fresh answer below — reading it straight from the
        // cache rather than `varieties` (this closure's own, from the render that
        // started this submit) is what lets the line that lost its price open and
        // focus right away, instead of waiting for a render this handler doesn't
        // itself cause.
        await queryClient.invalidateQueries({ queryKey: keys.saleFormVarieties(date) })
        const freshVarieties = queryClient.getQueryData<Variety[]>(keys.saleFormVarieties(date)) ?? []
        const flagged = lines.find((line) => {
          if (line.varietyId === '' || line.gift || specialPriceOf(line) !== null) return false
          const variety = freshVarieties.find((item) => String(item.id) === line.varietyId)
          return variety === undefined || quoteOf(variety, null) === null
        })
        if (flagged !== undefined) {
          openLine(flagged.key)
          focusNonceRef.current += 1
          setFocusRequest({ lineKey: flagged.key, field: 'variety', nonce: focusNonceRef.current })
        }
        return
      }
      if (isMethodUnavailable(caught)) {
        // The method was archived or deleted meanwhile: the form stays and the field keeps the
        // chosen method with the "no longer available" mark until the person picks another.
        if (method !== null) setMethodGone(paymentMethodName(queryClient, method) ?? '')
        void queryClient.invalidateQueries({ queryKey: keys.paymentMethods() })
      } else if (caught instanceof ApiError) {
        const override = resolveOverride(submitOverrides(money.format), caught.code)
        if (override !== undefined) {
          if (override.field === 'shipping') setShippingError(override.message)
          else if (override.field === 'note') setNoteError(override.message)
          else if (override.field === 'date') setDateError(override.message)
          else if (override.field === 'payment') setPaymentError(override.message)
          else setFormError(override.message)
        } else if (caught.code !== UNKNOWN_CODE) {
          setFormError(GENERIC_REFUSAL)
        } else {
          setFormError(ERROR_GENERICO_MENSAJE)
        }
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setFormError(ERROR_GENERICO_MENSAJE)
      }
    }
  }

  return (
    <ContentArea as="main" className="pantalla">
      <form ref={formRef} className="nueva-venta" inert={pickerListOpen || countryListOpen || expenseActive} onSubmit={onSubmit}>
        <div className="nueva-venta__disposicion">
        <div className="nueva-venta__cuerpo" aria-busy={loadingFigures || opening || undefined}>
          <div className="encabezado-fila nueva-venta__cabecera">
            <span className="encabezado__titulo">{COMMON_TEXT.newSale}</span>
            <span className="fecha-pildora">
              <input
                className="fecha-pildora__input"
                type="date"
                aria-label={COMMON_TEXT.date}
                value={date}
                max={maxSaleDate(me.today)}
                onChange={(event) => setDate(event.target.value)}
                required
              />
              <span className="fecha-pildora__texto" aria-hidden="true">
                {date === me.today ? COMMON_TEXT.todayWith(formatDateShort(date)) : formatDateLong(date)}
                <Icono nombre="abajo" />
              </span>
            </span>
            <span className="nueva-venta__cerrar">
              <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={close} />
            </span>
          </div>
          {dateError !== null && (
            <span className="campo__error" role="alert">
              {dateError}
            </span>
          )}

          {opening ? (
            <Loading />
          ) : (
            <>
              {loadingFigures && !customerShown && <LoadingAnuncio refresco />}
              {customer === null ? (
                <Boton variant="secondary" icon="clientes" onClick={askCustomer}>
                  {SALES_TEXT.pickCustomer}
                </Boton>
              ) : (
                <Boton variant="row" onClick={askCustomer}>
                  <div className="nueva-venta__cliente">
                    <div className="nueva-venta__cliente-texto">
                      <span className="lista-clientes__nombre">
                        <span className="lista-clientes__nombre-texto">{customer.name}</span>
                        {settings?.vip === true && customer.vip && <span className="vip-insignia">{COMMON_TEXT.vip}</span>}
                      </span>
                      {customer.phone_display !== null && (
                        <span className="nueva-venta__cliente-telefono">{customer.phone_display}</span>
                      )}
                    </div>
                    <span className="nueva-venta__cliente-cambiar">{COMMON_TEXT.change}</span>
                  </div>
                </Boton>
              )}

              <div className="nueva-venta__lineas" inert={locked}>
                {lines.map((line, index) => (
                  <NuevaVentaLinea
                    key={line.key}
                    n={index + 1}
                    line={line}
                    isOpen={line.key === openKey}
                    preview={previews[index] ?? null}
                    error={combinedLineError(line)}
                    figuresLoading={loadingFigures && line.varietyId !== '' && parseGrams(line.grams).ok}
                    variety={varietyOf(line.varietyId)}
                    varieties={varieties}
                    varietiesLoading={!varietiesQuery.isSuccess}
                    nothingSellable={line.key === openKey ? sellable : null}
                    reservedHint={line.key === openKey ? reservedHint : null}
                    canRemove={lines.length > 1}
                    varietyRef={varietyFieldRef}
                    listHost={listHost}
                    gramsRef={gramsFieldRef}
                    specialPriceRef={specialPriceFieldRef}
                    onOpen={() => openLine(line.key)}
                    onChange={(patch) => updateLine(line.key, patch)}
                    onRemove={() => removeLine(line.key)}
                  />
                ))}
              </div>
              <div className="nueva-venta__agregar" inert={locked}>
                <Boton variant="secondary" icon="agregar" onClick={addLine}>
                  {COMMON_TEXT.addAnotherVariety}
                </Boton>
              </div>

              <div className="nueva-venta__fila-dato">
                <span>{SALES_TEXT.shippingCharged}</span>
                <MoneyInput
                  className="campo__input"
                  aria-label={SALES_TEXT.shipping}
                  type="text"
                  value={shipping}
                  onChange={setShipping}
                />
              </div>
              {shippingError !== null && (
                <span className="campo__error" role="alert">
                  {shippingError}
                </span>
              )}

              <div className="nueva-venta__fila-dato">
                <span>{COMMON_TEXT.note}</span>
                <textarea
                  className="campo__input"
                  aria-label={COMMON_TEXT.note}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
              {noteError !== null && (
                <span className="campo__error" role="alert">
                  {noteError}
                </span>
              )}

              {noticeError !== null && (
                <span className="campo__error" role="alert">
                  {noticeError}
                </span>
              )}
              {(offline || readFailure instanceof NetworkError) && <SinConexion />}
            </>
          )}
        </div>

        {!opening && (
          <div className="nueva-venta__resumen">
            <div className="nueva-venta__pago">
              <SelectorPago
                payState={payState}
                onPayState={choosePayState}
                method={method}
                onMethod={(next) => {
                  setMethod(next)
                  setMethodRefused(false)
                  setMethodGone(null)
                }}
                owingDisabled={customer === null}
                owingDescription={OWING_HINT}
                listHost={listHost}
                methodRefused={methodRefused}
                methodGone={methodGone}
                methodRef={methodFieldRef}
              />
              {paymentError !== null && (
                <span className="campo__error" role="alert">
                  {paymentError}
                </span>
              )}
            </div>

            <div className="nueva-venta__pie">
              <span className="rotulo">{SALES_TEXT.total}</span>
              <span className="cifra-xl">
                {saleTotal !== null ? (
                  money.money(saleTotal)
                ) : loadingFigures ? (
                  <Loading compacto />
                ) : (
                  <span aria-hidden="true">{' '}</span>
                )}
              </span>
              <span className="rotulo nueva-venta__gramos">
                {formatGrams(fromHundredths(gramsSoldHundredths))}{COMMON_TEXT.soldSuffix}
                {gramsGiftedHundredths > 0 &&
                  SALES_TEXT.giftGrams(formatGrams(fromHundredths(gramsGiftedHundredths)))}
              </span>
              <Boton
                textOnly="submit"
                type="submit"
                variant={onPhone && payState === null ? 'secondary' : 'primary'}
                disabled={save.isPending || varietiesQuery.isFetching || settingsQuery.isFetching}>
                {SALES_TEXT.saveSale}
              </Boton>
            </div>
          </div>
        )}
        {onPhone && (
          <ExpenseRow words={SALES_TEXT} rowRef={rowRef} locked={locked} onOpen={() => {
              setExpenseDirty(false)
              setExpenseSaved(false)
              setExpenseOpen(true)
            }} />
        )}
        </div>
      </form>
      <div className="nueva-venta__lista" ref={setListHost} />

      {expenseOpen && (
        <SaleExpenseSheet
          words={{
            expenseRecorded: SALES_TEXT.expenseRecorded,
            strip: {
              saleInProgress: SALES_TEXT.saleInProgress,
              back: SALES_TEXT.back,
              name: (amount) => SALES_TEXT.saleInProgressName(SALES_TEXT.products(n), amount),
            },
            products: SALES_TEXT.products,
          }}
          n={n}
          total={saleTotal ?? 0}
          repricing={!pricesKnown}
          onClosed={() => {
            setExpenseOpen(false)
            setExpenseDirty(false)
            setExpenseSaved(false)
          }}
          onSaved={() => {
            setExpenseSaved(true)
            setCloseNonce((k) => k + 1)
          }}
          onDirtyChange={setExpenseDirty}
          leaveConfirm={leaveConfirm}
        />
      )}

      {customerShown && <NuevaVentaCliente allowNone onChosen={chooseCustomer} />}

      {!expenseActive && leaveConfirm && <div className="nueva-venta__aviso">{leaveConfirm}</div>}
    </ContentArea>
  )
}
