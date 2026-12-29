/**
 * `CollectSheet`: the closing step of New sale (drawing `NuevaVentaCobrar` and its dark twin, with
 * accepted departure 3), drawn inside the shared `Sheet` as `Cobro`/`CobroRoute` are. "Collect
 * Sheet" is a code name for an instance of the glossary's Sheet, not a new kind of surface.
 *
 * It has no route of its own: `NewSaleSheetHost` opens it over New sale. Its host:
 * - opens it and keeps it mounted while it saves; it owns Escape, the system back and any cache work after
 *   a success: this Sheet adds no Escape or popstate listener, and its own Close does nothing while a save
 *   is in flight;
 * - hands it its one `pricing`, `lineProblems` and `nameOf` (the host's single `useNewSalePricing`
 *   result), and `opened`,
 *   the `{date, total}` of the moment it opened (`total` is the goods total). The Sheet keeps `opened` as
 *   its snapshot and never prices anything: it calls `collectStateOf`, `collectViewOf` and
 *   `shippingRefusalOf` once per render, and every figure, warning, note, Change and the shipping refusal
 *   is drawn from those results.
 *
 * The date, the shipping and the note are editable here. A date change re-prices the Sale in progress from
 * that day's prices (the host's pricing reads them), so the Total row, the Collect label and Change show
 * `totals.total` (with shipping) only for a total figure. The warnings (one per line problem, under
 * Total and outside the inert block, in an always-mounted status container) and the note come from the same
 * view; the shipping refusal is drawn in the row. A blank shipping is $0.
 *
 * Collect is one of the three states of `collectStateOf` (`docs/product/collect-total.md`): waiting (no
 * total and nothing to fix, a failed read included: "Getting total…", busy, and the Total row's loading
 * mark), fix (the seller has something to correct: "Collect", with the warnings or the shipping refusal as
 * the explanation and no loading mark) or ready (the total). Without a total it is `aria-disabled`, so it
 * stays focusable, and never while saving. A tap or Enter then does nothing: `collect()` returns before
 * `validateSale`, any state change or any request unless the state is `ready`, so focus does not move and
 * no refusal appears. With a total the order is: the method error (no request, the refusal at the field,
 * focus on it), then save. The payment is decided only through `collectableChoice(effectiveChoice(...))`
 * and refused only through `validateSale` (its lines are `[]`: an unpriced line is never `ready`); the body
 * is built once, at the tap, only by `saleBodyOf`, and `send` takes that finished body, so a form change
 * while the save is in flight cannot reach it.
 *
 * Received and Change are a helper only: Received is text in this Sheet's own state, Change is what
 * `changeFor` says of it, and neither reaches the body. The helper is hidden by one predicate, the
 * effective choice being owing; what was typed outlives that, a method change and a failed save.
 * The Collect label is "Collect {total}" only for a total figure; when it overflows, the short word is
 * drawn over it, and the button's name stays the full text. A label with no figure has no short form.
 *
 * Under the Total, first in the `inert={saving}` block, sits `DateShippingNoteRow` (date, shipping,
 * note). The Note writes the draft, which the body already reads. Loading shows in the Total row only.
 *
 * What is above Collect keeps its height while the total loads, arrives, goes or fails
 * (`docs/product/collect-button.md`): the row holds the reprice note's lines (`noteHold`), and Change
 * keeps its line while Received is typed.
 *
 * "Owes it" is always offered, last in "How they pay". With no Customer the line saying owing needs one
 * follows from the choice and the draft, not from a tap on Collect (`docs/product/owes-it.md`); the tap
 * still sends nothing and focuses the field. With `onChooseCustomer`, the line carries "Choose a customer";
 * the Sheet only asks: the host closes it, has the Customer chosen and opens it again.
 *
 * A save that fails always releases the Sheet (`onSavingChange(false)`,
 * Close works again) and keeps the method and the lines. A 401 is left to the session boundary and
 * shows nothing. The refusal that the chosen method is no longer available (`isMethodUnavailable`,
 * the same predicate New sale uses) marks the method in the Selector, reads the list again, and
 * from then on that method counts as no method. The server's 409 `sale.key_already_used`
 * (`isKeyAlreadyUsed`, checked before the method refusal) shows `SALES_TEXT.saleKeyAlreadyUsed` in the same
 * slot, with no link and no action: the Save key is never changed here, so the seller is sent to Sales
 * and the lines stay. Any other cause shows `SALES_TEXT.saleNotSaved`
 * above Collect, never the API's `detail`; the one exception is a `NetworkError` (no answer from the
 * server), which shows the existing Offline notice (`SinConexion`, with the Attention icon) in that same
 * place. Only one of the three is ever drawn, and Collect, a method change or a success clears it. On a
 * computer `SaveFailureSlot` draws them, directly above the button, in a place kept for the tallest, so the
 * button does not move; on a phone they are in the flow above the pinned actions. A failed
 * methods list never blocks a $0 sale: Collect
 * is disabled only while the list is being read, the browser is online and the total is above $0.
 * The save never pauses offline (`networkMode: 'always'`), so it always ends.
 *
 * A save that succeeds refreshes, in `onSuccess`, what it changed: Sales (and through the cross
 * invalidation Customers, Payments and search), Stock and the New sale suggestions. It also drops
 * the Panel query (`removeQueries`, so Home's next mount reads it fresh), and a failed save drops and
 * invalidates nothing. The refetches are not awaited, so they never delay the toast or the exit.
 */

import { onlineManager, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Fragment,
  type FormEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { ApiError, NetworkError, post } from '../../api/client'
import { invalidateResource, keys } from '../../api/keys'
import AvisoAmbar from '../../components/AvisoAmbar'
import Boton from '../../components/Boton'
import FieldRefusal from '../../components/FieldRefusal'
import Loading from '../../components/Loading'
import MoneyInput from '../../components/MoneyInput'
import SaveFailureSlot, { type SaveFailure } from '../../components/SaveFailureSlot'
import Selector from '../../components/Selector'
import SinConexion from '../../components/SinConexion'
import Sheet, { SheetActions } from '../../components/Sheet'
import { reportUnexpected } from '../../errorReports/report'
import { useTranslation } from 'react-i18next'
import { COMMON_TEXT } from '../../copy/common'
import { SALES_TEXT } from '../../copy/sales'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import {
  choiceOfValue,
  collectableChoice,
  howTheyPayView,
  paymentMethodName,
  usePaymentMethodOptions,
} from '../../sales/paymentMethods'
import { changeFor, paymentChoiceOf, payStateOfEffective, validateSale } from '../../sales/pricing'
import { collectStateOf, collectViewOf, type LineProblem, type NewSalePricing } from '../../sales/newSalePricing'
import { bodyLinesOf, type SaleBody, saleBodyOf } from '../../sales/saleBody'
import { effectiveChoice } from '../../sales/saleDraft'
import { isKeyAlreadyUsed, isMethodUnavailable } from '../../sales/saleRefusal'
import { shippingRefusalOf } from '../../sales/shipping'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import DateShippingNoteRow from './DateShippingNoteRow'

/** What the server answers a saved sale with; the Sheet hands it on untouched. */
export interface SavedSale {
  id: number
}

export interface CollectSheetProps {
  draft: SaleDraftApi
  /** The host's single price result: read through `collectStateOf`, never priced here. */
  pricing: NewSalePricing
  /** The host's known problems of the lines (`useNewSalePricing`), handed to `collectStateOf` as they are. */
  lineProblems: readonly LineProblem[]
  /** The last-known name of a product, for the warnings. */
  nameOf: (id: number) => string
  /** The date and the goods total (`sale.totals.goods`) of the moment Collect opened: kept as the snapshot. */
  opened: { date: string; total: number }
  customerName: string | null
  onClose: () => void
  onSaved: (sale: SavedSale) => void
  /** Told true when a save starts and false when it ends, however it ends. */
  onSavingChange: (saving: boolean) => void
  /** The way out of owing with no Customer: with it, the owing line carries "Choose a customer". */
  onChooseCustomer?: () => void
  /** The Sheet frame, passed through (`computerClass` is the host's own frame on a computer). */
  computer: boolean
  computerClass: string
  computerDialog: boolean
}

export default function CollectSheet({
  draft,
  pricing,
  lineProblems,
  nameOf,
  opened,
  customerName,
  onClose,
  onSaved,
  onSavingChange,
  onChooseCustomer,
  computer,
  computerClass,
  computerDialog,
}: CollectSheetProps) {
  const money = useMoney()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const titleId = useId()
  const refusalId = useId()
  const listLineId = useId()
  const notSavedId = useId()
  const methodOptions = usePaymentMethodOptions()
  const receivedId = useId()
  const receivedHelpId = useId()
  const online = useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline())
  const fieldRef = useRef<HTMLButtonElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const [received, setReceived] = useState('')
  const [short, setShort] = useState(false)
  // The last Collect was stopped for want of a method: it shows only while the choice is not owing.
  // Owing with no Customer needs no such state: its line follows from the choice and the draft.
  const [refusal, setRefusal] = useState<'method' | null>(null)
  // The method the server said is no longer available: kept in the field with the mark, never offered.
  const [methodGone, setMethodGone] = useState<{ id: number; name: string } | null>(null)
  // Every id this Sheet was refused for, kept for its whole life: never offered and never sent again,
  // whether or not the list was read again (the mark above clears on another pick, this does not).
  const [refusedIds, setRefusedIds] = useState<readonly number[]>([])
  // Why the last save failed, when it did: one state, so only one notice is ever drawn. A network failure
  // (no answer from the server) is the Offline notice; any other failure that is not the method refusal is
  // `saleNotSaved`, except the server's answer that this Sale in progress was already saved (`alreadySaved`).
  const [failure, setFailure] = useState<'offline' | 'notSaved' | 'alreadySaved' | null>(null)
  const [saving, setSaving] = useState(false)
  // The guard is a ref set before the request: two taps in one frame still make one request.
  const savingRef = useRef(false)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  // The host's hold on the system back follows `onSavingChange`: if this Sheet unmounts mid-save, `send`'s
  // `finally` no longer tells it (it is behind `mountedRef`), so the cleanup does, through the latest callback.
  const onSavingChangeRef = useRef(onSavingChange)
  useLayoutEffect(() => {
    onSavingChangeRef.current = onSavingChange
  }, [onSavingChange])
  useEffect(
    () => () => {
      if (savingRef.current) onSavingChangeRef.current(false)
    },
    [],
  )
  // `networkMode: 'always'`: offline the request fails and the save ends, instead of pausing with the Sheet locked.
  // Only a save that succeeded refreshes what it changed, and it drops the Panel query so Home's next mount
  // reads it fresh; a failed save drops nothing.
  const save = useMutation({
    mutationFn: (body: SaleBody) => post<SavedSale>('/sales', body),
    networkMode: 'always',
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: keys.panel() })
      invalidateResource(queryClient, 'sales')
      invalidateResource(queryClient, 'stock')
      void queryClient.invalidateQueries({ queryKey: keys.saleFormSuggestionsAll() })
    },
  })

  const { state } = draft
  // The snapshot is the opening's, kept for the Sheet's whole life.
  const [snapshot] = useState(() => opened)
  const collectState = collectStateOf({ pricing, lineProblems, shipping: state.shipping, format: money.format, nameOf })
  const view = collectViewOf({ collectState, snapshot, date: state.date })
  const shippingRefusal = shippingRefusalOf(state.shipping, money.format)
  const total = view.figure.kind === 'total' ? view.figure.total : null
  const waiting = view.figure.kind === 'loading'
  const label =
    total !== null ? SALES_TEXT.collect(money.money(total)) : waiting ? SALES_TEXT.collectGettingTotal : SALES_TEXT.collectShort
  const owing = effectiveChoice(state.choice, state.proposedMethodId, methodOptions.offeredIds)?.kind === 'owing'
  const showShort = short && total !== null
  const change = total === null ? null : changeFor(received, total, money.format)
  // The Change row keeps its line from the typed Received, never from the figure, which goes with the total.
  const holdsChange = received.trim() !== ''

  // The label is measured on mount, when its text or the saving state changes, and on every resize.
  // The full text is always in it, so the label can come back to it. A label with no figure is never
  // shortened: nothing is drawn over it.
  const hasFigure = total !== null
  useLayoutEffect(() => {
    const element = labelRef.current
    if (saving || element === null) return undefined
    // `showShort` needs a figure, so a stale `short` is never drawn without one.
    if (!hasFigure) return undefined
    const measure = () => setShort(element.scrollWidth > element.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [label, hasFigure, saving])

  // A refusal never outlives a change of Customer or of choice kind: reset while rendering, with no effect.
  const [seen, setSeen] = useState({ customerId: state.customerId, kind: state.choice.kind })
  if (seen.customerId !== state.customerId || seen.kind !== state.choice.kind) {
    setSeen({ customerId: state.customerId, kind: state.choice.kind })
    setRefusal(null)
  }

  /** Focuses the method field, or the group around it while the field is disabled (the list is loading). */
  function focusMethodField(): void {
    const field = fieldRef.current
    if (field === null) return
    if (!field.disabled) {
      field.focus()
      return
    }
    const group = field.closest('[role="group"]')
    if (group instanceof HTMLElement) group.focus()
  }

  async function send(body: SaleBody, paid: number | null): Promise<void> {
    let sale: SavedSale | null = null
    try {
      sale = await save.mutateAsync(body)
    } catch (caught) {
      reportUnexpected(caught)
      if (mountedRef.current) {
        if (caught instanceof ApiError && caught.status === 401) {
          // Left to the session boundary (queryClient's MutationCache.onError): nothing to show here.
        } else if (isKeyAlreadyUsed(caught)) {
          setFailure('alreadySaved')
        } else if (isMethodUnavailable(caught)) {
          if (paid !== null) {
            setMethodGone({ id: paid, name: paymentMethodName(queryClient, paid) ?? '' })
            setRefusedIds((ids) => (ids.includes(paid) ? ids : [...ids, paid]))
          }
          void queryClient.invalidateQueries({ queryKey: keys.paymentMethods() })
        } else {
          setFailure(caught instanceof NetworkError ? 'offline' : 'notSaved')
        }
      }
    } finally {
      savingRef.current = false
      if (mountedRef.current) {
        setSaving(false)
        onSavingChange(false)
      }
    }
    if (sale !== null && mountedRef.current) {
      setMethodGone(null)
      setFailure(null)
      onSaved(sale)
    }
  }

  function collect(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    // No total to stand behind: nothing is validated, set or sent, and focus stays where it is. The button
    // is only `aria-disabled` then, so a tap and Enter in a field still submit the form.
    if (collectState.kind !== 'ready') return
    if (savingRef.current) return
    const { complete } = collectState
    const { totals } = complete.sale
    const chosen = collectableChoice(effectiveChoice(state.choice, state.proposedMethodId, methodOptions.offeredIds))
    // A method the server refused as no longer available counts as no method, whether or not the list was read again.
    const effective =
      chosen !== null && chosen.kind === 'paid' && refusedIds.includes(chosen.payment_method_id) ? null : chosen
    const pay = payStateOfEffective(effective)
    const errors = validateSale({
      ...pay,
      total: totals.total,
      hasCustomer: state.customerId !== null,
      lines: [],
    })
    const stopping = errors.find((error) => error.field === 'method' || error.field === 'customer')
    if (stopping !== undefined) {
      // The owing line is already drawn; only the method refusal appears on the tap.
      if (stopping.field === 'method') setRefusal('method')
      focusMethodField()
      return
    }
    const body = saleBodyOf({
      date: state.date,
      customerId: state.customerId,
      shippingCharged: totals.shippingCharged,
      note: state.note,
      payment: paymentChoiceOf(pay.payState, pay.method, totals.total),
      lines: bodyLinesOf(complete.lines),
      saveKey: state.saveKey,
    })
    savingRef.current = true
    setSaving(true)
    setRefusal(null)
    setFailure(null)
    onSavingChange(true)
    void send(body, effective?.kind === 'paid' ? effective.payment_method_id : null)
  }

  const payView = howTheyPayView({
    choice: state.choice,
    proposedMethodId: state.proposedMethodId,
    offeredIds: methodOptions.offeredIds,
    methodOptions: methodOptions.selector.options,
    refusedIds,
    methodGone,
    owesItLabel: SALES_TEXT.owesIt,
  })
  // The lines under the field: each has an id, and the field points at exactly the ones drawn.
  // Owing with no Customer says so as soon as it is chosen; it, or a refusal of this Collect, replaces the
  // "no longer available" line.
  const lines: { id: string; node: ReactNode }[] = []
  if (owing && state.customerId === null) {
    // The link sits under the sentence and is no part of the field's description, which is the sentence's id.
    lines.push({
      id: refusalId,
      node: (
        <>
          <FieldRefusal id={refusalId}>{SALES_TEXT.owingNeedsCustomer}</FieldRefusal>
          {onChooseCustomer !== undefined && (
            <Boton variant="link" onClick={onChooseCustomer}>
              {SALES_TEXT.chooseCustomer}
            </Boton>
          )}
        </>
      ),
    })
  } else if (refusal === 'method' && !owing) {
    lines.push({ id: refusalId, node: <FieldRefusal id={refusalId}>{SALES_TEXT.noMethodToCollect}</FieldRefusal> })
  } else if (methodGone !== null) {
    lines.push({
      id: refusalId,
      node: <FieldRefusal id={refusalId}>{t('common:paymentMethodUnavailable')}</FieldRefusal>,
    })
  }
  // The messages a computer keeps a place for. A key that is not a value of `failure` would never show.
  const saveFailures: (SaveFailure & { key: NonNullable<typeof failure> })[] = [
    { key: 'offline', kind: 'offline' },
    { key: 'notSaved', kind: 'refusal', words: SALES_TEXT.saleNotSaved },
    { key: 'alreadySaved', kind: 'refusal', words: SALES_TEXT.saleKeyAlreadyUsed },
  ]
  // "Owes it" is always in the list, so the Selector's own empty/failed message never shows (the list is
  // not empty) and the Sheet says it. An empty list is read on the server's list, before the refused ids go.
  if (!methodOptions.selector.loading && (methodOptions.failure !== null || methodOptions.offeredIds?.length === 0)) {
    lines.push({
      id: listLineId,
      node:
        methodOptions.failure !== null ? (
          <FieldRefusal id={listLineId}>{methodOptions.selector.emptySetMessage}</FieldRefusal>
        ) : (
          <span id={listLineId} className="campo__ayuda" data-copy="help">
            {methodOptions.selector.emptySetMessage}
          </span>
        ),
    })
  }

  return (
    <Sheet
      computer={computer}
      computerClass={computerClass}
      computerDialog={computerDialog}
      titleId={titleId}
      touched
      onClose={() => {
        if (!savingRef.current) onClose()
      }}
    >
      <div className="encabezado-fila">
        <span id={titleId} className="panel__titulo">
          {SALES_TEXT.collectTitle(state.lines.length)}
        </span>
        <Boton
          variant="icon"
          action="close"
          ariaLabel={COMMON_TEXT.close}
          onClick={() => {
            if (!savingRef.current) onClose()
          }}
        />
      </div>
      <span className="cobro__cliente">
        {state.customerId === null ? SALES_TEXT.noCustomer : (customerName ?? <Loading compacto />)}
      </span>
      <form className="formulario cobro__formulario" onSubmit={collect}>
        <div className="cobro__total">
          <span>{SALES_TEXT.totalLabel}</span>{' '}
          {total !== null ? (
            <span className="cifra-n cobro__importe">{money.money(total)}</span>
          ) : waiting ? (
            <Loading compacto />
          ) : null}
        </div>
        {/* Always mounted, outside the inert block: a warning stays visible and announced with the row collapsed. */}
        <div role="status" className="cobro__avisos">
          {view.warnings.map((warning) => (
            <AvisoAmbar key={`${warning.productId}-${warning.cause}`} attention className="cobro__aviso">
              {warning.cause === 'quantity'
                ? SALES_TEXT.lineQuantityRefused(warning.name, warning.refusal)
                : SALES_TEXT.noPriceOnDate(warning.name, formatDateShort(state.date))}
            </AvisoAmbar>
          ))}
        </div>
        <div className="cobro__bloque" inert={saving}>
          <DateShippingNoteRow
            draft={draft}
            repriceNote={view.note === null ? null : SALES_TEXT.repriceNote(formatDateShort(view.note.date))}
            noteHold={{ sentence: SALES_TEXT.repriceNote(formatDateShort(state.date)), openingDate: snapshot.date }}
            shippingRefusal={shippingRefusal}
            dateAsRow
          />
          {/* A tap on a field whose list failed reads the list again; the Selector shows its own failure line. */}
          <div onClickCapture={methodOptions.failure === null ? undefined : methodOptions.reload}>
            <Selector
              {...methodOptions.selector}
              required
              listClass="selector-lista--cobro"
              options={payView.options}
              placeholder={SALES_TEXT.chooseMethod}
              label={SALES_TEXT.howTheyPay}
              value={payView.value}
              selected={payView.selected}
              onChange={(value) => {
                draft.setChoice(choiceOfValue(value))
                setRefusal(null)
                setFailure(null)
                if (methodGone !== null && value !== String(methodGone.id)) setMethodGone(null)
              }}
              fieldRef={fieldRef}
              describedBy={lines.length === 0 ? undefined : lines.map((line) => line.id).join(' ')}
            />
          </div>
          {lines.map((line) => (
            <Fragment key={line.id}>{line.node}</Fragment>
          ))}
          {!owing && (
            <>
              <div className="campo">
                <label htmlFor={receivedId} className="campo__rotulo">
                  {SALES_TEXT.receivedLabel}
                </label>
                <MoneyInput
                  id={receivedId}
                  className="campo__input"
                  autoComplete="off"
                  aria-describedby={receivedHelpId}
                  value={received}
                  onChange={setReceived}
                />
                <span id={receivedHelpId} className="campo__ayuda">
                  {SALES_TEXT.receivedHelp}
                </span>
              </div>
              <div role="status" className={holdsChange ? 'cobro__vuelto cobro__vuelto--held' : 'cobro__vuelto'}>
                {change !== null && (
                  <>
                    <span>{SALES_TEXT.changeLabel}</span> <span className="cifra-n cobro__importe">{money.money(change)}</span>
                  </>
                )}
              </div>
            </>
          )}
        </div>
        {!computer && failure === 'offline' && <SinConexion />}
        {!computer && failure === 'notSaved' && <FieldRefusal id={notSavedId}>{SALES_TEXT.saleNotSaved}</FieldRefusal>}
        {!computer && failure === 'alreadySaved' && (
          <FieldRefusal id={notSavedId}>{SALES_TEXT.saleKeyAlreadyUsed}</FieldRefusal>
        )}
        <SheetActions>
          {computer && <SaveFailureSlot messages={saveFailures} current={failure} />}
          <Boton
            textOnly="submit"
            type="submit"
            disabled={methodOptions.selector.loading && online && total !== null && total > 0}
            ariaBusy={saving || waiting}
            ariaDisabled={!saving && collectState.kind !== 'ready' ? true : undefined}
            ariaLabel={saving ? undefined : label}
          >
            {saving ? (
              SALES_TEXT.saving
            ) : (
              <span className="cobro__etiqueta" ref={labelRef}>
                <span className={showShort ? 'cobro__etiqueta-completa cobro__etiqueta-completa--oculta' : 'cobro__etiqueta-completa'} aria-hidden={showShort ? true : undefined}>
                  {label}
                </span>
                {showShort && <span className="cobro__etiqueta-corta">{SALES_TEXT.collectShort}</span>}
              </span>
            )}
          </Boton>
        </SheetActions>
      </form>
    </Sheet>
  )
}
