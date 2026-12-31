/**
 * The Sale page's Void and Undo (`sale-detail.md`).
 *
 * The read before the Void question ("La lectura antes de la pregunta"): every accepted tap GETs
 * the Sale again, and the question is that answer. Whatever drops an attempt (`cancel`, unmount,
 * another history entry) leaves it silent however its read ends.
 *
 * The deletion ("El borrado compartido"): one keyed mutation, so it ends even if the seller
 * leaves, and every page of that Sale reads from the mutation cache whether it is running or done:
 * only a page that saw it running announces it, and only while its send record says nobody was
 * told. While it runs, the page holds back a gone answer of its own read.
 *
 * Once it succeeds, a page not opened from a Customer's Account leaves. One opened from an Account
 * ("Anular una Sale abierta desde la cuenta") is told to leave only if it sent the deletion and its
 * send record is still open. Any other Account page of that Sale ends on the gone screen, once its
 * own read is done.
 *
 * A deletion sent from an Account page that closed before the answer is told late ("Quien vende
 * se fue antes de la respuesta"): once per send record, by the answer or by the closing, whichever
 * comes second.
 *
 * Its options do cache work, send the deletion's unexpected error to the error records and call
 * the late function; anything else the screen hears goes through the page that is still there.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type FetchStatus,
  type Mutation,
  type QueryClient,
  useMutation,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query'
import { ApiError, NetworkError } from '../api/client'
import { keys, refreshAfterSaleDeletion, rereadFrozenReads } from '../api/keys'
import { isGone } from '../api/refusals'
import { type DeletedSale, deleteSale, getSale, type SaleDetail } from '../api/sales'
import { useRouterHandle } from '../components/useSheetStack'
import { reportUnexpected } from '../errorReports/report'

export type DeletionReason = 'void' | 'undo'
export type FailedStep = 'read' | 'deletion'

interface Deletion {
  saleId: string
  saleNumber: number
  customerId: number | null
  reason: DeletionReason
}

/** What a deletion was sent from, kept by its own `variables` object. */
interface Send {
  /** The instance that sent it. */
  page: object
  /** The history entry that instance was rendered for, which the router may already have left. */
  entry: string
  fromAccount: boolean
  /** The instance moved to another entry or unmounted. Never cleared. */
  closed: boolean
  /** How the deletion ended; `null` until it answers, and offline is `'failed'`. */
  result: 'deleted' | 'gone' | 'failed' | null
  /** Whether the seller was told how it ended, and by whom: one notice per deletion. */
  told: 'no' | 'page' | 'late'
  saleId: string
  queryClient: QueryClient
  /** Raises "Sale deleted" with no page of the Sale left to do it. */
  tellDeleted: () => void
}
const sends = new WeakMap<Deletion, Send>()

/** Tells an Account page's deletion once that page is closed and the answer is in. Called by both,
 * so the second one acts. */
function tellLate(send: Send): void {
  if (!send.fromAccount || !send.closed || send.result === null || send.told !== 'no') return
  send.told = 'late'
  switch (send.result) {
    case 'deleted':
      // The mutation's success has already run the refresh.
      rereadFrozenReads(send.queryClient)
      send.tellDeleted()
      return
    case 'gone':
      // In this order: a re-read joins a first load still running, and only the refresh cancels it.
      refreshAfterSaleDeletion(send.queryClient, send.saleId)
      rereadFrozenReads(send.queryClient)
      return
    case 'failed':
      return
  }
}

/** What the hook needs of the page: its cached Sale's Customer, how its own read stands, how to
 * read the Sale again and the history entry it was rendered for. The router's own state moves
 * ahead of the page inside a navigation's transition, so it cannot say which entry a render is of.
 * `fromAccount`: that entry was opened from a Customer's Account. */
interface SalePage {
  customerId: number | null
  readError: Error | null
  fetchStatus: FetchStatus
  entry: string
  refetch: () => unknown
  fromAccount: boolean
}

/** `'leaving'`: the page draws its wait. `'gone'`, on an Account page only: the Sale was deleted and
 * this page does not step back for it. */
export type VoidOutcome = 'leaving' | 'gone' | null

interface VoidCallbacks {
  /** The Sale is gone, or its id now carries another Sale number. */
  onGone: () => void
  onOffline: (step: FailedStep) => void
  onFailed: (step: FailedStep) => void
  /** A deletion of this Sale succeeded. `announce` when this page saw it running and the seller
   * has not been told yet. Only an Account page gets `outcome`: `'leaving'` for the one that sent
   * it, which steps back, and `'gone'` for any other, which stays. A page without it should leave,
   * and with `noticeFollows` a late notice is up that the redirect must not dismiss. */
  onDeleted: (deletion: {
    reason: DeletionReason
    announce: boolean
    outcome?: 'leaving' | 'gone'
    noticeFollows?: true
  }) => void
  /** A deletion sent from this Account page succeeded after the page closed. Taken at the send and
   * called after unmount, so it must not depend on the page. */
  onDeletedLate: () => void
}

/** A Sale id is reused after a delete, so a deletion is a Sale's only with its Sale number too. */
function isOfSale(variables: unknown, saleId: string, saleNumber: number | undefined): boolean {
  if (typeof variables !== 'object' || variables === null) return false
  if (!('saleId' in variables) || !('saleNumber' in variables)) return false
  return variables.saleId === saleId && variables.saleNumber === saleNumber
}

/** Every deletion of the Sale in the cache, read at the moment of asking. */
function deletionsOf(queryClient: QueryClient, saleId: string, saleNumber: number | undefined) {
  return queryClient
    .getMutationCache()
    .findAll({ mutationKey: keys.saleDeletion() })
    .filter((mutation) => isOfSale(mutation.state.variables, saleId, saleNumber))
}

/** For what happens outside a render, where the hook's `deleting` would be old. A failed
 * deletion counts as none. */
export function deletionOf(queryClient: QueryClient, saleId: string, saleNumber: number): 'success' | 'pending' | undefined {
  const statuses = deletionsOf(queryClient, saleId, saleNumber).map((mutation) => mutation.state.status)
  if (statuses.includes('success')) return 'success'
  return statuses.includes('pending') ? 'pending' : undefined
}

/** The answer of a request about a record that no longer exists. */
export function isGoneAnswer(error: unknown): boolean {
  return error instanceof ApiError && isGone(error.code)
}

export function useVoidSale(
  saleId: string,
  saleNumber: number | undefined,
  { customerId, readError, fetchStatus, entry, refetch, fromAccount }: SalePage,
  { onGone, onOffline, onFailed, onDeleted, onDeletedLate }: VoidCallbacks,
) {
  const queryClient = useQueryClient()
  const router = useRouterHandle()
  const [reading, setReading] = useState(false)
  const [question, setQuestion] = useState<SaleDetail | null>(null)
  // A read is pending or a question is open. A ref, so two taps in one tick send one GET.
  const held = useRef(false)
  const attempt = useRef(0)
  // The history entry the Void read was asked from.
  const readEntry = useRef('')
  // The entry this instance last sent a deletion from, and whether the seller has since left it:
  // what a page not opened from the Account goes by.
  const sentFrom = useRef<{ entry: string; left: boolean } | null>(null)
  // Tells this instance's sends from those of another page of the Sale.
  const [page] = useState(() => ({}))
  const lastSend = useRef<Send | null>(null)
  // The record this instance saw running, with the entry it saw it on, and what it last left for.
  const [seen, setSeen] = useState<{ record: object; entry: string } | null>(null)
  const leftFor = useRef<{ record: object; entry: string } | null>(null)
  // The record whose gone answer this instance acted on itself. State: rendering reads it.
  const [handled, setHandled] = useState<object | null>(null)
  // The record this instance has already read the Sale again for.
  const rereadFor = useRef<object | null>(null)

  // No callback here may touch the screen through this render or read its Sale: they run after
  // unmount, and the late function reads only the send record. Nothing is returned either, so no
  // refetch delays `success`. Running after unmount is also why the deletion's error is reported
  // here and not in the `onError` passed to `mutate`.
  function answered(deletion: Deletion, result: NonNullable<Send['result']>): void {
    const send = sends.get(deletion)
    if (send === undefined) return
    send.result = result
    tellLate(send)
  }
  const { mutate } = useMutation({
    mutationKey: keys.saleDeletion(),
    mutationFn: (deletion: Deletion) => deleteSale(deletion.saleId),
    networkMode: 'always',
    gcTime: Infinity,
    onSuccess: (_answer, deletion) => {
      refreshAfterSaleDeletion(queryClient, deletion.saleId)
      answered(deletion, 'deleted')
    },
    onError: (error, deletion) => {
      reportUnexpected(error)
      void queryClient.invalidateQueries({ queryKey: keys.sale(deletion.saleId), exact: true, refetchType: 'none' })
      answered(deletion, isGoneAnswer(error) ? 'gone' : 'failed')
    },
  })

  const records = useMutationState({
    filters: { mutationKey: keys.saleDeletion() },
    select: (mutation: Mutation<DeletedSale, Error, Deletion>) => ({
      mutation,
      status: mutation.state.status,
      error: mutation.state.error,
      variables: mutation.state.variables,
    }),
  })
  const mine = records.filter((record) => isOfSale(record.variables, saleId, saleNumber))
  const running = mine.find((record) => record.status === 'pending')
  if (running !== undefined && (seen?.record !== running.mutation || seen.entry !== entry)) {
    setSeen({ record: running.mutation, entry })
  } else if (seen !== null && !mine.some((record) => record.mutation === seen.record)) {
    setSeen(null)
  }
  const done = mine.find((record) => record.status === 'success')
  const readGone = isGoneAnswer(readError)
  // A read that failed for another reason keeps the page on its error.
  const readBroke = readError !== null && !readGone
  const variables = done?.mutation.state.variables
  const doneSend = variables === undefined ? undefined : sends.get(variables)
  // This Account page sent the deletion that succeeded and is still on the entry it sent it from.
  const stepsBack = fromAccount && doneSend?.page === page && !doneSend.closed && doneSend.entry === entry
  function outcomeNow(): VoidOutcome {
    if (done === undefined) return null
    if (stepsBack) return 'leaving'
    if (readBroke) return null
    return fromAccount && fetchStatus !== 'fetching' ? 'gone' : 'leaving'
  }
  const outcome = outcomeNow()
  // While it holds, a gone answer of the page's read is this seller's own deletion, or may be.
  const holding = running !== undefined || done !== undefined || mine.some((record) => record.mutation === handled)

  // Closes this instance's send when the page moves to another entry or unmounts. Nothing but
  // `entry` may re-run it: a send closed while its page is open would be told late.
  useEffect(
    () => () => {
      // Read now, not at setup, when nothing had been sent yet.
      const send = lastSend.current
      if (send === null) return
      send.closed = true
      tellLate(send)
    },
    [entry],
  )

  useEffect(() => {
    if (outcome === null || done?.variables === undefined) return
    // An Account page that does not step back hears nothing until it is gone. The others wait for
    // their own read to end.
    if (fromAccount ? outcome === 'leaving' && !stepsBack : fetchStatus === 'fetching') return
    if (router.state.location.key !== entry) return
    if (leftFor.current?.record === done.mutation && leftFor.current.entry === entry) return
    leftFor.current = { record: done.mutation, entry }
    // Asked now, not taken from the render: a late notice may have been raised since.
    const send = sends.get(done.variables)
    // A deletion with no send record announces nothing.
    const announce = seen?.record === done.mutation && seen.entry === entry && send?.told === 'no'
    // Before the page hears of it, so no late notice follows the one it raises on leaving.
    if (send !== undefined && (announce || (fromAccount && outcome === 'leaving'))) send.told = 'page'
    const { reason } = done.variables
    if (fromAccount) onDeleted({ reason, announce, outcome })
    else onDeleted(send?.told === 'late' ? { reason, announce, noticeFollows: true } : { reason, announce })
  })

  // A deletion seen running that found the Sale already gone, and that this instance did not act
  // on: someone else deleted it first, so the page reads it again to find out.
  useEffect(() => {
    const ended = mine.find((record) => record.mutation === seen?.record)
    if (ended === undefined || !isGoneAnswer(ended.error)) return
    if (ended.mutation === handled || readGone) return
    if (router.state.location.key !== entry) return
    if (rereadFor.current === ended.mutation) return
    rereadFor.current = ended.mutation
    void refetch()
  })

  /** Asked of the cache at tap time, so two taps in one tick send one DELETE. */
  function findRunning(): object | undefined {
    return deletionsOf(queryClient, saleId, saleNumber).find((mutation) => mutation.state.status === 'pending')
  }

  const close = useCallback(() => {
    held.current = false
    setQuestion(null)
  }, [])

  const cancel = useCallback(() => {
    attempt.current += 1
    const filter = { queryKey: keys.voidRead(saleId), exact: true }
    void queryClient.cancelQueries(filter)
    queryClient.removeQueries(filter)
    setReading(false)
    close()
  }, [queryClient, saleId, close])

  useEffect(() => cancel, [cancel])

  useEffect(
    () =>
      router.subscribe(({ location }) => {
        if (held.current && location.key !== readEntry.current) cancel()
        // Left for good: going back to the entry does not revive the deletion's notice.
        const sent = sentFrom.current
        if (sent !== null && location.key !== sent.entry) sent.left = true
      }),
    [router, cancel],
  )

  /** Whether the Account page that sent `send` is still open on the entry it sent it from. */
  function mayAct(send: Send): boolean {
    return !send.closed && router.state.location.key === send.entry
  }

  function report(caught: unknown, step: FailedStep): void {
    if (caught instanceof NetworkError) onOffline(step)
    else if (isGoneAnswer(caught)) onGone()
    // A 401 is the session boundary's (`queryClient.ts`).
    else if (!(caught instanceof ApiError && caught.status === 401)) onFailed(step)
  }

  /** The Void read found the Sale gone, or its id under another number. An Account page acts only
   * if the router is still on the entry it was asked from; if not, it reads the Sale again. */
  function readFoundGone(): void {
    if (fromAccount && router.state.location.key !== entry) void refetch()
    else onGone()
  }

  async function read(token: number): Promise<void> {
    // A read can settle just before it is cancelled, so both are compared after the await.
    const dropped = () => token !== attempt.current || router.state.location.key !== readEntry.current
    try {
      const sale = await queryClient.fetchQuery({
        queryKey: keys.voidRead(saleId),
        queryFn: () => getSale(saleId),
        staleTime: 0,
        gcTime: 0,
        retry: false,
        networkMode: 'always',
      })
      if (dropped()) return
      setReading(false)
      if (sale.number === saleNumber) {
        setQuestion(sale)
      } else {
        close()
        readFoundGone()
      }
    } catch (caught) {
      reportUnexpected(caught)
      if (dropped()) return
      setReading(false)
      close()
      if (isGoneAnswer(caught)) readFoundGone()
      else report(caught, 'read')
    }
  }

  /** Whether the tap was accepted. */
  function ask(): boolean {
    if (held.current || findRunning() !== undefined) return false
    held.current = true
    readEntry.current = router.state.location.key
    attempt.current += 1
    setReading(true)
    void read(attempt.current)
    return true
  }

  function send(reason: DeletionReason): void {
    if (saleNumber === undefined || findRunning() !== undefined) return
    const sent: { entry: string; left: boolean; record?: object } = { entry: router.state.location.key, left: false }
    sentFrom.current = sent
    const variables: Deletion = { saleId, saleNumber, customerId, reason }
    const ownSend: Send = {
      page,
      entry,
      fromAccount,
      closed: false,
      result: null,
      told: 'no',
      saleId,
      queryClient,
      tellDeleted: onDeletedLate,
    }
    sends.set(variables, ownSend)
    lastSend.current = ownSend
    // Per-call callbacks run only while this instance is mounted.
    mutate(
      variables,
      {
        onError: (caught) => {
          if (ownSend.fromAccount ? !mayAct(ownSend) : sent.left) return
          // Heard in time: before the page reports or navigates, so nothing is told late.
          if (ownSend.fromAccount) ownSend.told = 'page'
          // Before `onGone`, so no render sees the record failed and not handled.
          if (isGoneAnswer(caught) && sent.record !== undefined) setHandled(sent.record)
          report(caught, 'deletion')
        },
      },
    )
    // The page that sent it has seen it, even if the answer beats the next render.
    const record = findRunning()
    sent.record = record
    if (record !== undefined) setSeen({ record, entry })
  }

  /** "Yes, void". */
  function confirmVoid(): void {
    close()
    send('void')
  }

  /** "Undo": no question, so it drops a pending read or an open one. */
  function undo(): void {
    cancel()
    send('undo')
  }

  const deleting = running !== undefined
  const deleted = done !== undefined
  return { ask, cancel, confirmVoid, undo, busy: reading || deleting, deleting, deleted, outcome, holding, question, close }
}
