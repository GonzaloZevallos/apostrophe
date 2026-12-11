/**
 * `NewSaleSheetHost`: the container of the New sale Sheet. Not routed: nothing mounts it until the New
 * sale flip, and `front-exclude.json` lists it until then (D-62e6dc23). The old guard in `NuevaVenta.tsx`
 * keeps serving the live screen.
 *
 * - One leave guard. The Sale in progress is unsaved work exactly when `isDirty(draft.state)` says so, the
 *   same function the Sheet's own `touched` uses; the host adds no field to `SaleDraftApi`.
 * - Two exits, each a single history traversal: `close()` (the Sheet's Close and Escape at the floor) and
 *   `leave()` (after a save, or what "Yes, discard it" amounts to). The blocker judges the traversal.
 *   On a typed address there is no entry behind the Sheet, so both replace with the parent instead.
 * - The stacked Sheets (customer search with Create customer, Collect) are mounted only while `over` names
 *   them and the router's entry for them exists. Closing one never asks and never touches the lines.
 * - Escape is one bubble-phase listener on `document`; it yields to anything that already handled the key.
 * - On its default exit a saved Sale is announced ("Sale to {name} saved · Undo") just before `leave()`, so the
 *   toast waits for the destination; a caller that passes `onSaved` owns its exit and gets no Undo.
 * - The Customer's id lives only in `draft.customerId`; the host keeps just the chosen record's display
 *   fields, and they count only while their id is the draft's.
 */

import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import type { Customer } from '../../api/customers'
import { NetworkError } from '../../api/client'
import { customerTypesQueryOptions } from '../../api/customerTypes'
import type { Me } from '../../api/me'
import LeaveConfirm from '../../components/LeaveConfirm'
import { isInApp } from '../../components/useBackOr'
import { useLeaveGuard } from '../../components/useLeaveGuard'
import { SheetLevel, SheetStackProvider, useSheet, useSheetDepthReader } from '../../components/useSheetStack'
import { type ChosenCustomer, customerViewOf, type TypesRead, typesReadNeedsRetry } from '../../sales/newSaleView'
import { isDirty } from '../../sales/saleDraft'
import { useNewSalePricing } from '../../sales/useNewSalePricing'
import { useSaleDraft } from '../../sales/useSaleDraft'
import { useUndoSale } from '../../sales/useUndoSale'
import { parentOf } from '../../routes'
import { useViewport } from '../../shell/useViewport'
import CollectSheet from './CollectSheet'
import LineDetailSheet from './LineDetailSheet'
import { useLeaveQuestion } from './leaveQuestion'
import NuevaVentaCliente from './NuevaVentaCliente'
import NuevaVentaSheet from './NuevaVentaSheet'

/**
 * The Sheet is its route's own entry (depth 0), so a path change is the only way out and this floor never
 * fires. It is passed, with `sheetDirty`, because the brief asks the guard for both.
 */
const SALE_SHEET_FLOOR = 0

type Over =
  | { kind: 'none' }
  | { kind: 'customer' }
  /** `opened.total` is the goods total (`sale.totals.goods`, no shipping) at the tap that opened Collect. */
  | { kind: 'collect'; opened: { date: string; total: number } }
  | { kind: 'line'; productId: number }

/** Why the types read failed, by the test `useNewSaleReads` uses: the network (a `NetworkError`, or a paused
 * fetch) or the server for any other error; `null` when it did not fail. */
function typesCauseOf(error: Error | null, fetchStatus: 'fetching' | 'paused' | 'idle'): TypesRead['cause'] {
  if (error instanceof NetworkError || fetchStatus === 'paused') return 'network'
  return error === null ? null : 'server'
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

  const draft = useSaleDraft({ today: me.today })
  const { announceSaved } = useUndoSale()
  // There is no shipping field on the Sheet yet, and an empty one never prices to a complete sale: the Sale
  // opens with no shipping charged, as the live screen does ('0'), so Collect can be reached.
  const { setShipping } = draft
  useEffect(() => setShipping('0'), [setShipping])
  const dirty = isDirty(draft.state)
  const { blocker, disarm } = useLeaveGuard(dirty, { sheetFloor: SALE_SHEET_FLOOR, sheetDirty: dirty })
  const words = useLeaveQuestion(blocker, { touched: dirty, strip: false, onTop: 'expense' })

  // What is stacked over the Sheet, and the edge that clears it: only a true-to-false edge of level 1.
  const sheet = useSheet(1)
  const [over, setOver] = useState<Over>({ kind: 'none' })
  const [wasOpen, setWasOpen] = useState(sheet.isOpen)
  if (sheet.isOpen && !wasOpen) {
    setWasOpen(true)
  } else if (!sheet.isOpen && wasOpen) {
    setWasOpen(false)
    setOver({ kind: 'none' })
  }

  // The chosen record's display fields; the id that counts is `draft.state.customerId`.
  const [chosen, setChosen] = useState<ChosenCustomer | null>(null)
  const types = useQuery({ ...customerTypesQueryOptions(), enabled: chosen !== null && chosen.typeId !== null })
  const typesRead: TypesRead = {
    data: types.data,
    status: types.status,
    fetching: types.fetchStatus === 'fetching',
    cause: typesCauseOf(types.error, types.fetchStatus),
  }
  const view = customerViewOf(draft.state.customerId, chosen, typesRead)
  const { reads, customer, pricing, nameOf } = useNewSalePricing({ state: draft.state, customer: view })

  function onChosen(picked: Customer | null): void {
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
    const enabled = chosen !== null && chosen.typeId !== null
    if (enabled && reads.settings?.vip !== false && typesReadNeedsRetry(picked.customer_type_id, typesRead)) {
      void types.refetch({ cancelRefetch: false })
    }
  }

  // Written by Collect's `onSavingChange`; read by the Escape listener, so it is never state.
  const savingRef = useRef(false)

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
      if (over.kind === 'collect' && savingRef.current) return
      if (readDepth() > SALE_SHEET_FLOOR) sheet.close()
      else closeRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [blocker.state, over.kind, readDepth, sheet])

  function ask(next: Over): void {
    setOver(next)
    sheet.open()
  }

  // The detail shows only while it is the stacked Sheet and the draft still holds its line.
  const openLine =
    over.kind === 'line' && sheet.isOpen
      ? draft.state.lines.find((line) => line.productId === over.productId)
      : undefined

  const frame = { computer, computerClass: 'pantalla cobro-modal', computerDialog: true }
  return (
    <>
      <NuevaVentaSheet
        draft={draft}
        customer={customer}
        reads={reads}
        pricing={pricing}
        onClose={close}
        onChangeCustomer={() => ask({ kind: 'customer' })}
        onCollect={(sale) => ask({ kind: 'collect', opened: { date: draft.state.date, total: sale.totals.goods } })}
        onOpenLine={(productId) => ask({ kind: 'line', productId })}
        {...frame}
      />
      {openLine !== undefined && (
        // The line detail is the first Sheet over the form, like Collect: one history entry while it is open.
        <SheetLevel.Provider value={1}>
          <LineDetailSheet
            line={openLine}
            title={reads.products?.find((product) => product.id === openLine.productId)?.name ?? t('common:noLongerAvailable')}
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
      {over.kind === 'customer' && sheet.isOpen && <NuevaVentaCliente allowNone onChosen={onChosen} />}
      {over.kind === 'collect' && sheet.isOpen && (
        // Collect is the first Sheet over the form: its method Selector opens one entry over it.
        <SheetLevel.Provider value={1}>
        <CollectSheet
          draft={draft}
          pricing={pricing}
          nameOf={nameOf}
          opened={over.opened}
          customerName={customer.kind === 'known' ? customer.name : null}
          onClose={sheet.close}
          onSaved={(sale) => {
            const name = customer.kind === 'known' ? customer.name : null
            if (onSaved === undefined) {
              announceSaved({ saleId: sale.id, name })
              leave()
            } else onSaved(sale.id, name)
          }}
          onSavingChange={(saving) => {
            savingRef.current = saving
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
