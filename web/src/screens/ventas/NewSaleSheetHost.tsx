/**
 * `NewSaleSheetHost`: the container of the New sale Sheet, and the screen `sale-new` mounts in `router.tsx`
 * (the Sheet below computer width, the register at it). `NuevaVenta.tsx` stays in the repo, unreachable.
 *
 * - One leave guard. The Sale in progress is unsaved work exactly when `isDirty(draft.state)` says so, the
 *   same function the Sheet's own `touched` uses; the host adds no field to `SaleDraftApi`.
 * - Two exits, each a single history traversal: `close()` (the Sheet's Close and Escape at the floor) and
 *   `leave()` (after a save, or what "Yes, discard it" amounts to). The blocker judges the traversal.
 *   On a typed address there is no entry behind the Sheet, so both replace with the parent instead.
 * - The stacked Sheets (customer search with Create customer, Collect) are mounted only while `over` names
 *   them and the router's entry for them exists. Closing one never asks and never touches the lines.
 * - Create customer is the second entry over the sale, over the customer search. The host owns the form's
 *   state (`useCustomerFormState`, called always) and the one guard reads its `dirty` from there: while
 *   `creating` the guard's floor is 2 and `sheetDirty` is the form's, so going back from a typed form asks
 *   "Discard the customer?" once (`onTop: 'customer'`) and an untyped one closes at once. The sale's own
 *   question, about the sale, stays the one for leaving the screen. A save that lands while the form is open
 *   chooses the new Customer and closes both Sheets with no question and no toast; one that lands after the
 *   form was left (a stale opening `token`, or level 2 closed) is ignored.
 * - Width: `NewSaleRegister` at computer width, `NuevaVentaSheet` below it; both get the same shared props.
 *   One effect reads the viewport, only to call `closeStacked()` once per real crossing (a `lastViewport`
 *   latch): every stacked form closes back to the sale, with no question and no notice, and what was typed in
 *   it and not confirmed is dropped. Collect holds the crossing while it saves. The crossing relaxes the leave
 *   guard for exactly one pop (`crossing` feeds `sheetDirty`) and never writes `over` or the draft: `over` is
 *   cleared by the level-1 closing edge as for any close. An open entry's rules otherwise come from
 *   `createEntryOf(over)`, never from the width.
 *   Create customer on the computer is the first Sheet over the register (`over.kind === 'create'`, floor 1,
 *   closing one step); the phone's stays at level 2 and closes both. A save counts only for the current
 *   `token` with the history at or above that entry's floor. While anything is over the register, or the
 *   leave question shows, the register is `inert` (set only here, through its Sheet).
 * - The register's focus requests are made in the level-1 closing render edge of a create entry, and not in a
 *   crossing: the Products search after a save, the Customer typeahead after a plain close. A save that ends
 *   the trip's choosing asks for no focus: Collect reopens instead. The one other request is the trip's own,
 *   for the Customer typeahead. The typeahead's text is host state, cleared by every `onChosen`; only a
 *   counted Create save remounts it (`queryEpoch`).
 * - Escape is one bubble-phase listener on `document`; it yields to anything that already handled the key.
 *   It pops one entry while any Sheet is open, closes the sale at the floor, and does nothing while the
 *   question is showing or a save (Collect's or the form's) is in flight. Close is never blocked by the host; back is
 *   held, with no question, only while Collect's save is in flight (`hold`, read from `collectSavingRef`).
 * - On its default exit a saved Sale is announced ("Sale to {name} saved · Undo") just before `leave()`, so the
 *   toast waits for the destination; a Sale with a Customer also leaves the note of its new Account row
 *   (`justRecorded.ts`) for that card to reveal. A caller that passes `onSaved` owns its exit and gets neither
 *   Undo nor note.
 * - The re-pricing note's latch is host state (`useState`), so it ends with this route entry and no level-1
 *   Sheet closing resets it. A real Customer change is detected only in `onChosen`, from `committedRef` (the
 *   last committed render's Customer id and price), never from a closure; the latch steps as a render edge,
 *   with `setLatch` only when `repricingLatchStep` returns another value, and no effect.
 * - The Customer's id lives only in `draft.state.customerId`; the host keeps just the chosen record's display
 *   fields, and they count only while their id is the draft's.
 * - The entry may open with a Customer: `openingCustomerIdOf(location.state)` is read once (a `useState`
 *   initialiser, so later state never changes it) and is the draft's first `customerId`; `committedRef` starts
 *   at it, so opening is no change and shows no note, and a Sale with that Customer and no lines is not dirty.
 *   Its name is read with `customerQueryOptions`, judged by `openingReadOf`; `known` (the chosen record while its
 *   id is the draft's, else the opening record) feeds the view, the types read and the retry in `onChosen`.
 *   Only a 404 clears the opening Customer; a network or server failure leaves it pending (`nameFailed`), the
 *   lines untouched, and cached data wins over a non-404 failure.
 * - The trip from Collect to choose a Customer and back (`docs/product/owes-it.md`), for both widths: one
 *   `CollectReturn` state, stepped in render by `collectReturnStep`, which alone says when Collect reopens
 *   and when the reopening is dropped. "Choose a customer" closes Collect; then, from an effect that runs
 *   with the history back at the sale, the phone opens the Customer search and the computer focuses the
 *   register's Customer field. Collect reopens through `onCollect`, from the same effect; on the phone, when the
 *   shipping or a line keeps the total missing (`sellerMustFix` or any line problem), it reopens with no total and keeps the
 *   date and total it was open with before the trip. What ends the
 *   choosing is never the shared `onChosen` (the 404 clear calls it): on the phone it is the search's
 *   level-1 closing edge, however the search ends; on the computer it is the typeahead's own `onChosen`
 *   prop (a Customer ends it, "No customer" drops the trip) or the closing edge of a saved Create customer.
 *   Leaving the Customer field, opening a line, the Customer search or Collect by hand, Create customer
 *   opened after a Customer was picked, and closing New sale, drop the trip.
 * - The 404 clear is the one write the reads make, and it keeps four rules:
 *   1. its effect is declared AFTER the `committedRef` update effect, so `onChosen` judges the change against
 *      the render that was committed, not the one the 404 produced;
 *   2. it runs in a commit, never in render, once per opening id (`clearedFor`), and only through
 *      `onChosenRef.current` (never `draft.removeCustomer`), so the Re-pricing note's rules apply as for any
 *      removal;
 *   3. it passes `keepQuery`, so a 404 never changes the text the seller typed in the typeahead;
 *   4. it waits while something covers the sale (`covered`) and runs when it clears, so a Collect that is open
 *      is never repriced under the seller's hands.
 */

import { useQuery } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { type Customer, customerQueryOptions } from '../../api/customers'
import { NetworkError } from '../../api/client'
import { customerTypesQueryOptions } from '../../api/customerTypes'
import type { Me } from '../../api/me'
import { openingCustomerIdOf } from '../../components/feedback'
import LeaveConfirm from '../../components/LeaveConfirm'
import { isInApp } from '../../components/useBackOr'
import { onlySheetChanges, useLeaveGuard } from '../../components/useLeaveGuard'
import { SheetLevel, SheetStackProvider, useSheet, useSheetDepthReader } from '../../components/useSheetStack'
import { type CollectReturn, collectReturnKey, collectReturnStep, NO_COLLECT_RETURN } from '../../sales/collectReturn'
import { type CustomerPrefill, prefillOf } from '../../sales/customerSearch'
import {
  type ChosenCustomer,
  type CustomerView,
  customerViewOf,
  isRealCustomerChange,
  openingReadOf,
  pricingKeyOf,
  type RepricingLatch,
  repricingLatchStep,
  saleBarState,
  type TypesRead,
  typesReadNeedsRetry,
} from '../../sales/newSaleView'
import { type CompleteSale, sellerMustFix } from '../../sales/newSalePricing'
import type { PricedSale } from '../../sales/pricing'
import { isDirty } from '../../sales/saleDraft'
import { useNewSalePricing } from '../../sales/useNewSalePricing'
import { useSaleDraft } from '../../sales/useSaleDraft'
import { useUndoSale } from '../../sales/useUndoSale'
import { setJustRecorded } from '../../justRecorded'
import { parentOf } from '../../routes'
import { useViewport } from '../../shell/useViewport'
import CustomerFormCore from '../clientes/CustomerFormCore'
import { useCustomerFormState } from '../clientes/useCustomerFormState'
import CollectSheet from './CollectSheet'
import CustomerSearchSheet from './CustomerSearchSheet'
import LineDetailSheet from './LineDetailSheet'
import { useLeaveQuestion } from './leaveQuestion'
import NewSaleRegister, { type FocusRequest } from './NewSaleRegister'
import NuevaVentaSheet from './NuevaVentaSheet'

/**
 * The Sheet is its route's own entry (depth 0), so a path change is the only way out and this floor never
 * fires. It is passed, with `sheetDirty`, because the brief asks the guard for both.
 */
const SALE_SHEET_FLOOR = 0

/** Why the types read failed, by the test `useNewSaleReads` uses: the network (a `NetworkError`, or a paused
 * fetch) or the server for any other error; `null` when it did not fail. */
function typesCauseOf(error: Error | null, fetchStatus: 'fetching' | 'paused' | 'idle'): TypesRead['cause'] {
  if (error instanceof NetworkError || fetchStatus === 'paused') return 'network'
  return error === null ? null : 'server'
}

/*
 * What New sale's host has stacked over the sale, and the one pure decision about Create customer's entry
 * (`createEntryOf`). The guard's floor, the stale-save token and the way the entry closes come only from
 * here, never from the viewport: a Create opened on the phone keeps its level-2 rules until it closes, and one
 * opened on the computer keeps its level-1 rules. A width crossing closes either one (`closeStacked`), so the
 * rules never meet the other layout.
 */

/** Create customer's own entry on the phone: a sheet-only back below it closes the form. */
const CREATE_CUSTOMER_FLOOR = 2

type Over =
  | { kind: 'none' }
  /** `creating`: the Create form is the sheet over the search; `token` names that opening; `saved`: it saved while open. */
  | { kind: 'customer'; creating: boolean; saved: boolean; token: number }
  /** The computer's Create customer: the first Sheet over the register; same `token` and `saved` meaning. */
  | { kind: 'create'; prefill: CustomerPrefill; token: number; saved: boolean }
  /** `opened.total` is the goods total (`sale.totals.goods`, no shipping) at the tap that opened Collect. */
  | { kind: 'collect'; opened: { date: string; total: number } }
  | { kind: 'line'; productId: number }

interface CreateEntry {
  /** The history depth of the Create form's own entry. */
  floor: number
  token: number
  saved: boolean
  /** `'one'`: `sheet.close()`; `'all'`: `closeAll()` (the phone's search and form together). */
  close: 'one' | 'all'
}

/** The Create customer entry `over` holds, or null when it holds none. */
function createEntryOf(over: Over): CreateEntry | null {
  if (over.kind === 'create') return { floor: 1, token: over.token, saved: over.saved, close: 'one' }
  if (over.kind === 'customer' && over.creating) {
    return { floor: CREATE_CUSTOMER_FLOOR, token: over.token, saved: over.saved, close: 'all' }
  }
  return null
}

export interface NewSaleSheetHostProps {
  /** Called when Collect's save succeeds; by default the host leaves. */
  onSaved?: (saleId: number, name: string | null) => void
}

export default function NewSaleSheetHost(props: NewSaleSheetHostProps) {
  return (
    <SheetStackProvider>
      <NewSaleSheetBody {...props} />
    </SheetStackProvider>
  )
}

function NewSaleSheetBody({ onSaved }: NewSaleSheetHostProps) {
  const { t } = useTranslation()
  const me = useOutletContext<Me>()
  const navigate = useNavigate()
  const location = useLocation()
  const viewport = useViewport()
  const computer = viewport === 'computer'
  const readDepth = useSheetDepthReader()
  const inApp = isInApp(location.state)

  // The opening Customer, read once: later entry state never changes it. Only the seller's choice does.
  const [openingId] = useState(() => openingCustomerIdOf(location.state))
  const draft = useSaleDraft({ today: me.today, customerId: openingId })
  const { announceSaved } = useUndoSale()
  const saleDirty = isDirty(draft.state)

  // What is stacked over the Sheet, and the edge that clears it: only a true-to-false edge of level 1.
  const sheet = useSheet(1)
  const formSheet = useSheet(2)
  const [over, setOver] = useState<Over>({ kind: 'none' })
  // The id of the crossing whose one pop is pending, or null: it relaxes the guard for that pop only.
  const [crossing, setCrossing] = useState<number | null>(null)
  const crossingCountRef = useRef(0)
  // True only while Collect is mounted and saving: written by Collect's `onSavingChange` and by `onCollect` (a new
  // Collect starts false), read by the guard's `hold`. Create customer's save does not write it.
  const collectSavingRef = useRef(false)

  // Create customer: its state lives here so the one guard reads `dirty` from it, derived against the prefill.
  const form = useCustomerFormState({ name: '', phone: '', typeId: '' })
  const entry = createEntryOf(over)
  const { blocker, disarm } = useLeaveGuard(saleDirty || (entry !== null && form.dirty), {
    sheetFloor: entry?.floor ?? SALE_SHEET_FLOOR,
    sheetDirty: entry !== null && form.dirty && !entry.saved && crossing === null,
    hold: () => collectSavingRef.current,
  })
  const words = useLeaveQuestion(blocker, { touched: saleDirty, strip: false, onTop: 'customer' })
  const [wasOpen, setWasOpen] = useState(sheet.isOpen)
  // The register's one-shot focus ask, made only here: a closing level 1 that held a create entry.
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null)
  // The trip's one state (`collectReturn.ts`), for both widths.
  const [trip, setTrip] = useState<CollectReturn>(NO_COLLECT_RETURN)
  // Read before the closing edge below clears `over`: this render saw the Sheet that ends the choosing go,
  // the Customer search (with its Create form) or the computer's saved Create customer.
  const choiceEnded =
    !sheet.isOpen && wasOpen && (over.kind === 'customer' || (over.kind === 'create' && over.saved))
  if (sheet.isOpen && !wasOpen) {
    setWasOpen(true)
  } else if (!sheet.isOpen && wasOpen) {
    setWasOpen(false)
    if (crossing !== null) setCrossing(null)
    if (over.kind === 'create' && crossing === null && !(over.saved && trip.kind === 'choosing')) {
      setFocusRequest({ target: over.saved ? 'search' : 'customer', n: (focusRequest?.n ?? 0) + 1 })
    }
    setOver({ kind: 'none' })
  }
  // The form's own edge: only a true-to-false edge of level 2 ends `creating` (the push is not open yet).
  const [formWasOpen, setFormWasOpen] = useState(formSheet.isOpen)
  if (formSheet.isOpen && !formWasOpen) {
    setFormWasOpen(true)
  } else if (!formSheet.isOpen && formWasOpen) {
    setFormWasOpen(false)
    if (over.kind === 'customer' && over.creating) setOver({ ...over, creating: false })
  }

  // The chosen record's display fields; the id that counts is `draft.state.customerId`.
  const [chosen, setChosen] = useState<ChosenCustomer | null>(null)
  const chosenHeld = chosen !== null && chosen.id === draft.state.customerId ? chosen : null
  const openingQuery = useQuery({
    ...customerQueryOptions(String(openingId)),
    enabled: openingId !== null && draft.state.customerId === openingId && chosenHeld?.id !== openingId,
  })
  const opening = openingReadOf({
    openingId,
    draftId: draft.state.customerId,
    data: openingQuery.data,
    error: openingQuery.error,
    fetchStatus: openingQuery.fetchStatus,
  })
  // A cached record stays the Customer's while its refetch says 404 (`gone`), so the commit that sees the 404
  // still prices like the one before it and `onChosen` judges the clear against that price.
  const openingData = openingQuery.data
  const openingRecord: ChosenCustomer | null =
    (opening.kind === 'known' || opening.kind === 'gone') && openingData !== undefined && openingData.id === openingId
      ? { id: openingData.id, name: openingData.name, typeId: openingData.customer_type_id }
      : null
  const known = chosenHeld ?? openingRecord
  const types = useQuery({ ...customerTypesQueryOptions(), enabled: known !== null && known.typeId !== null })
  const typesRead: TypesRead = {
    data: types.data,
    status: types.status,
    fetching: types.fetchStatus === 'fetching',
    cause: typesCauseOf(types.error, types.fetchStatus),
  }
  const view: CustomerView =
    opening.kind === 'failed' && chosenHeld === null
      ? { kind: 'nameFailed', cause: opening.cause }
      : customerViewOf(draft.state.customerId, known, typesRead)
  const { reads, customer, pricing, lineRead, lineProblems, nameOf } = useNewSalePricing({ state: draft.state, customer: view })

  // What the lines are priced from this render (a refused line is not in it; no lines read yet is none).
  const linesKey = pricingKeyOf({ date: draft.state.date, lines: lineRead === null ? [] : lineRead.priced })
  // The last committed render's Customer, price and lines' key: what a Customer change is judged against.
  const committedRef = useRef<{ customerId: number | null; before: PricedSale | null; key: string }>({
    customerId: draft.state.customerId,
    before: null,
    key: linesKey,
  })
  useEffect(() => {
    committedRef.current = {
      customerId: draft.state.customerId,
      before: pricing.kind === 'priced' ? pricing.sale : null,
      key: linesKey,
    }
  })
  const [latch, setLatch] = useState<RepricingLatch>({ kind: 'idle' })
  const nextLatch = repricingLatchStep(latch, {
    key: linesKey,
    customer,
    pricing,
    customerTypesOn: reads.settings === null ? null : reads.settings.vip,
  })
  if (nextLatch !== latch) setLatch(nextLatch)

  const nextTrip = collectReturnStep(choiceEnded ? collectReturnStep(trip, { type: 'chose' }) : trip, {
    type: 'seen',
    key: collectReturnKey(draft.state),
    computer,
    // "Discard the customer?" only closes the form, so it keeps the trip, whatever the answer.
    leaving: blocker.state === 'blocked' && !onlySheetChanges(location, blocker.location),
    atRest: !sheet.isOpen,
    bar: saleBarState({ status: reads.status, customer, pricing, lineCount: draft.state.lines.length }),
    // A line problem counts too: it is known before the date's other reads are, as Collect's `fix` is.
    sellerMustFix: sellerMustFix({ pricing, shipping: draft.state.shipping, format: me.money }) || lineProblems.length > 0,
  })
  if (nextTrip !== trip) setTrip(nextTrip)
  function dropTrip(): void {
    setTrip((current) => collectReturnStep(current, { type: 'abandoned' }))
  }
  // The computer's choice in the register's typeahead, never `onChosen` itself: the 404 clear calls that one.
  function onTypeaheadChosen(picked: Customer | null): void {
    onChosen(picked)
    if (picked === null) dropTrip()
    else setTrip((current) => collectReturnStep(current, { type: 'chose' }))
  }

  // The typeahead's text is the host's, so a width flip never empties it; every choice clears it.
  const [customerQuery, setCustomerQuery] = useState('')
  // Bumped only by a counted Create save: the typeahead remounts empty (and takes no focus).
  const [queryEpoch, setQueryEpoch] = useState(0)

  function onChosen(picked: Customer | null, { keepQuery = false }: { keepQuery?: boolean } = {}): void {
    if (!keepQuery) setCustomerQuery('')
    const committed = committedRef.current
    if (isRealCustomerChange(committed.customerId, picked === null ? null : picked.id)) {
      setLatch({ kind: 'waiting', before: committed.before, key: committed.key })
    }
    if (picked === null) {
      draft.removeCustomer()
      setChosen(null)
      return
    }
    draft.chooseCustomer(picked.id)
    setChosen({ id: picked.id, name: picked.name, typeId: picked.customer_type_id })
    // Choosing the Customer again retries a read that failed or settled without its type, even when the id
    // is already the draft's. Only a query that is already enabled is called: a first typed pick is left to
    // the observer, and with the Customer types switch off nothing is read. Never an effect, and never
    // while a read is on its way (`typesReadNeedsRetry`), so no request is sent twice.
    const enabled = known !== null && known.typeId !== null
    if (enabled && reads.settings?.vip !== false && typesReadNeedsRetry(picked.customer_type_id, typesRead)) {
      void types.refetch({ cancelRefetch: false })
    }
  }

  const onChosenRef = useRef(onChosen)
  useLayoutEffect(() => {
    onChosenRef.current = onChosen
  })

  // The opening of Create customer: bumped by each Create, so a save from an earlier opening is stale.
  const tokenRef = useRef(0)
  // Written by Collect's and the form's `onSavingChange`; read by Escape and the crossing, so never state.
  // A new opening starts it false; a form writes it only for its own opening (`savingOf`).
  const savingRef = useRef(false)
  function savingOf(token: number): (saving: boolean) => void {
    return (saving) => {
      if (token === tokenRef.current) savingRef.current = saving
    }
  }
  function onCreate(query: string): void {
    tokenRef.current += 1
    savingRef.current = false
    form.reset({ ...prefillOf(query), typeId: '' })
    setOver({ kind: 'customer', creating: true, saved: false, token: tokenRef.current })
    formSheet.open()
  }
  function onCreatePrefilled(prefill: CustomerPrefill): void {
    tokenRef.current += 1
    savingRef.current = false
    form.reset({ ...prefill, typeId: '' })
    setTrip((current) => collectReturnStep(current, { type: 'creating' }))
    ask({ kind: 'create', prefill, token: tokenRef.current, saved: false })
  }

  // Chooses the saved Customer only if the form that saved is still the one on screen: the opening is the
  // current one and the entry's own level is open now (read from the router, since a late save runs from an
  // old render). The floor comes from this render's entry, whose `over` is the one the form was drawn for.
  function onFormSaved(customer: Customer): void {
    if (entry === null || entry.token !== tokenRef.current || readDepth() < entry.floor) return
    const { token } = entry
    onChosen(customer)
    setQueryEpoch((epoch) => epoch + 1)
    setOver((current) => {
      if (current.kind === 'customer' && current.token === token) return { ...current, saved: true }
      if (current.kind === 'create' && current.token === token) return { ...current, saved: true }
      return current
    })
  }
  // After the render where `sheetDirty` is already false, the entry closes in one traversal.
  const { closeAll } = sheet
  const closedFor = useRef<number | null>(null)
  const closeToken = entry !== null && entry.saved ? entry.token : null
  const closeKind = entry === null ? null : entry.close
  useEffect(() => {
    if (closeToken === null || closeKind === null || closedFor.current === closeToken) return
    closedFor.current = closeToken
    if (closeKind === 'one') sheet.close()
    else closeAll()
  }, [closeToken, closeKind, closeAll, sheet])

  // Each exit takes effect once per location key it starts from.
  const keyRef = useRef(location.key)
  const exitingFrom = useRef<string | null>(null)
  const previousBlocker = useRef(blocker.state)
  useEffect(() => {
    keyRef.current = location.key
    if (previousBlocker.current === 'blocked' && blocker.state === 'unblocked' && exitingFrom.current === location.key) {
      exitingFrom.current = null
    }
    previousBlocker.current = blocker.state
  }, [blocker.state, location.key])

  function traverse(): void {
    if (exitingFrom.current === keyRef.current) return
    exitingFrom.current = keyRef.current
    if (inApp) {
      void navigate(-(readDepth() - SALE_SHEET_FLOOR + 1))
      return
    }
    const parent = parentOf('sale-new', viewport)
    if (parent === undefined) throw new Error('New sale has no parent screen')
    void navigate(parent.path, { replace: true })
  }

  function close(): void {
    dropTrip()
    traverse()
  }

  function leave(): void {
    disarm()
    traverse()
  }

  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      if (event.defaultPrevented || event.isComposing) return
      if (blocker.state === 'blocked') return
      if (savingRef.current) return
      if (readDepth() > SALE_SHEET_FLOOR) sheet.close()
      else closeRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [blocker.state, readDepth, sheet])

  function ask(next: Over): void {
    setOver(next)
    sheet.open()
  }

  function askSearch(): void {
    ask({ kind: 'customer', creating: false, saved: false, token: tokenRef.current })
  }

  function openCollect(opened: { date: string; total: number }): void {
    dropTrip()
    savingRef.current = false
    collectSavingRef.current = false
    ask({ kind: 'collect', opened })
  }

  function onCollect(sale: CompleteSale): void {
    openCollect({ date: draft.state.date, total: sale.totals.goods })
  }

  // Collect's way out of owing with no Customer: it only closes Collect. What follows is the effect's.
  function chooseCustomerFromCollect(): void {
    if (trip.kind !== 'idle' || over.kind !== 'collect') return
    const key = collectReturnKey(draft.state)
    setTrip(collectReturnStep(trip, { type: 'tapped', key, computer, opened: over.opened }))
    closeAll()
  }

  // What the trip asks of the screen, once per state, with the history back at the sale. One task after the
  // commit: the sheet stack's own effect, later in the commit that sees the pop, clears an `open()` made in it.
  const actedFor = useRef<CollectReturn>(NO_COLLECT_RETURN)
  useEffect(() => {
    if (trip.kind !== 'choosing' && (trip.kind !== 'returning' || (trip.sale === null && !trip.withoutTotal))) {
      return undefined
    }
    const task = setTimeout(() => {
      if (actedFor.current === trip || readDepth() !== SALE_SHEET_FLOOR) return
      actedFor.current = trip
      if (trip.kind !== 'choosing') {
        // With no total there is none to compare with yet: the figures from before the trip stay.
        if (trip.sale === null) openCollect(trip.opened)
        else onCollect(trip.sale)
      } else if (trip.computer) {
        setFocusRequest((current) => ({ target: 'customer', n: (current?.n ?? 0) + 1 }))
      } else askSearch()
    })
    return () => clearTimeout(task)
  })

  // Closes whatever is stacked over the sale, once per real crossing. Collect holds it while it saves, and
  // at depth 0 there is nothing to close: no state and no navigation. A held "Discard the customer?" (a
  // sheet-only pop) is reset first so no question is left over the sale; a held path change is never touched.
  function closeStacked(): void {
    if (over.kind === 'collect' && savingRef.current) return
    if (readDepth() === SALE_SHEET_FLOOR) return
    if (blocker.state === 'blocked' && onlySheetChanges(location, blocker.location)) blocker.reset()
    crossingCountRef.current += 1
    setCrossing(crossingCountRef.current)
  }
  const closeStackedRef = useRef(closeStacked)
  useLayoutEffect(() => {
    closeStackedRef.current = closeStacked
  })
  // The one effect that reads the width: it fires once per real crossing, also under Strict Mode.
  const lastViewport = useRef(viewport)
  useEffect(() => {
    if (lastViewport.current === viewport) return
    lastViewport.current = viewport
    closeStackedRef.current()
  }, [viewport])

  // The pop of a crossing, in the commit after `crossing` relaxed the guard. Collect may have started saving
  // meanwhile, or the sheet may already be closed: then the crossing ends here.
  const poppedFor = useRef<number | null>(null)
  const collectOver = over.kind === 'collect'
  useEffect(() => {
    if (crossing === null || poppedFor.current === crossing) return
    poppedFor.current = crossing
    if ((collectOver && savingRef.current) || readDepth() === SALE_SHEET_FLOOR) setCrossing(null)
    else closeAll()
  }, [crossing, collectOver, closeAll, readDepth])

  // The detail shows only while it is the stacked Sheet and the draft still holds its line.
  const openLine =
    over.kind === 'line' && sheet.isOpen
      ? draft.state.lines.find((line) => line.productId === over.productId)
      : undefined

  // Something is over the register, or the leave question is showing: the register is inert.
  const covered = (over.kind !== 'none' && sheet.isOpen) || words !== null

  // The opening Customer's 404 (deleted, or another Business's: both the same): nobody is chosen. Declared after
  // the `committedRef` effect above (rule 1), in a commit, once per opening id, through `onChosenRef`, with
  // `keepQuery`, and not while something covers the sale (the header comment's four rules).
  const clearedFor = useRef<number | null>(null)
  const openingKind = opening.kind
  useEffect(() => {
    if (openingKind !== 'gone' || covered || clearedFor.current === openingId) return
    clearedFor.current = openingId
    onChosenRef.current(null, { keepQuery: true })
  }, [openingKind, openingId, covered])

  const frame = { computer, computerClass: 'pantalla cobro-modal', computerDialog: true }
  const shared = {
    draft,
    customer,
    reads,
    pricing,
    repricingNote: latch.kind === 'shown' ? latch.note : undefined,
    lineRead,
    nameOf,
    onOpenLine: (productId: number) => {
      dropTrip()
      ask({ kind: 'line', productId })
    },
    onCollect,
    onClose: close,
  }
  return (
    <>
      {computer ? (
        <NewSaleRegister
          {...shared}
          recentCustomerIds={reads.recentCustomerIds ?? []}
          onChosen={onTypeaheadChosen}
          onCustomerFieldLeft={dropTrip}
          onCreate={onCreatePrefilled}
          inert={covered}
          focusRequest={focusRequest}
          customerQuery={customerQuery}
          onCustomerQueryChange={setCustomerQuery}
          queryEpoch={queryEpoch}
        />
      ) : (
        <NuevaVentaSheet
          {...shared}
          onChangeCustomer={() => {
            dropTrip()
            askSearch()
          }}
          {...frame}
        />
      )}
      {openLine !== undefined && (
        // The line detail is the first Sheet over the form, like Collect: one history entry while it is open.
        <SheetLevel.Provider value={1}>
          <LineDetailSheet
            line={openLine}
            title={reads.products?.find((product) => product.id === openLine.productId)?.name ?? t('common:noLongerAvailable')}
            unit={reads.products?.find((product) => product.id === openLine.productId)?.unit ?? null}
            format={me.money}
            onDone={(edit) => {
              if (edit !== null) draft.editLine(openLine.productId, edit)
              sheet.close()
            }}
            onRemove={() => {
              draft.removeLine(openLine.productId)
              sheet.close()
            }}
            onClose={sheet.close}
            {...frame}
          />
        </SheetLevel.Provider>
      )}
      {over.kind === 'customer' && sheet.isOpen && (
        <CustomerSearchSheet
          recent={{ status: reads.recentCustomerIds === null ? 'loading' : 'ready', ids: reads.recentCustomerIds ?? [] }}
          onChoose={(picked) => {
            onChosen(picked)
            sheet.close()
          }}
          onContinueWithout={() => {
            onChosen(null)
            sheet.close()
          }}
          onCreate={onCreate}
        />
      )}
      {over.kind === 'create' && sheet.isOpen && (
        // The computer's Create customer is the first Sheet over the register, with the same frame.
        <SheetLevel.Provider value={1}>
          <CustomerFormCore
            mode="nuevo"
            customerId=""
            state={form}
            onSaved={onFormSaved}
            onGone={() => undefined}
            onClose={sheet.close}
            onSavingChange={savingOf(over.token)}
            {...frame}
          />
        </SheetLevel.Provider>
      )}
      {over.kind === 'customer' && over.creating && formSheet.isOpen && (
        // Create customer is the second Sheet over the form: the search stays mounted beneath it.
        <SheetLevel.Provider value={2}>
          <CustomerFormCore
            mode="nuevo"
            customerId=""
            state={form}
            onSaved={onFormSaved}
            onGone={() => undefined}
            onClose={formSheet.close}
            onSavingChange={savingOf(over.token)}
            {...frame}
          />
        </SheetLevel.Provider>
      )}
      {over.kind === 'collect' && sheet.isOpen && (
        // Collect is the first Sheet over the form: its method Selector opens one entry over it.
        <SheetLevel.Provider value={1}>
        <CollectSheet
          draft={draft}
          pricing={pricing}
          lineProblems={lineProblems}
          nameOf={nameOf}
          opened={over.opened}
          // A failed or pending type read still knows the name.
          customerName={'name' in customer ? customer.name : null}
          onClose={sheet.close}
          onChooseCustomer={chooseCustomerFromCollect}
          onSaved={(sale) => {
            const name = customer.kind === 'known' ? customer.name : null
            if (onSaved === undefined) {
              announceSaved({ saleId: sale.id, name })
              // For the Customer's card to reveal the row; `ScrollSync` drops it anywhere else.
              if (draft.state.customerId !== null) {
                setJustRecorded({ customerId: draft.state.customerId, kind: 'sale', id: sale.id })
              }
              leave()
            } else onSaved(sale.id, name)
          }}
          onSavingChange={(saving) => {
            savingRef.current = saving
            collectSavingRef.current = saving
          }}
          {...frame}
        />
        </SheetLevel.Provider>
      )}
      {words !== null && (
        <LeaveConfirm
          blocker={blocker}
          question={words.question}
          detail={words.detail}
          keepLabel={t('common:noKeepEntering')}
          discardLabel={t('common:yesDiscard')}
        />
      )}
    </>
  )
}
