/**
 * The tap of "Publish catalog" on Products: what it reads, what it decides and the one line
 * the seller sees under it. The POST, its failure mapping and the text of the "Catalog
 * published" toast live only in `usePublishCatalog`, which returns how the publish ended; this
 * hook decides *whether* to call it and draws that result.
 *
 * A tap reads the readiness (`can_publish`, `publish_blocked_by` of `GET /pinned-catalog`) and
 * the first-run checklist at once, and branches only on what those reads returned:
 *   - readiness fails: `offline` or `failed`, no POST, no navigation;
 *   - `can_publish` is false: go to Integrations, no POST (the Test send is never skipped);
 *   - the checklist says nothing qualifies: `nothingToOffer`, no POST;
 *   - otherwise publish.
 * The readiness read does not pause offline: it is attempted and fails. A tap drops any earlier
 * read and starts its own, so it never decides on one that began before it. A reconnect may
 * re-read the readiness, but only a tap publishes. Not covered: a tap's own read that starts
 * online, hangs across a disconnect and answers late still publishes.
 * `/first-run` is read through `readFirstRun`, which the screen hands in: `api/firstRun` has two
 * named readers (`homeFirstRun.ts`) and this module is not one of them. It never stops a tap: a rejection, an answer held past `FIRST_RUN_WAIT_MS` or an
 * answer that is not the checklist counts as "something qualifies".
 *
 * The button is never disabled: a tap while one is in flight returns the same promise.
 *
 * `settled` tells Products when to stop holding the content area for the readiness read, so the
 * not-ready line and the rows arrive together. It is true once the read succeeded or failed, or once
 * `READINESS_WAIT_MS` has passed since mount, and it is a latch: nothing sets it back while the hook
 * is mounted (a refetch, even a failed one, never makes the rows busy again). It starts true when the
 * query cache already holds a success or an error. Past the wait the rows show with no line, and a
 * later not-ready line may push them down: PM accepted that only for a read that hangs.
 */

import { useEffect, useRef, useState } from 'react'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { NetworkError } from '../../api/client'
import { keys } from '../../api/keys'
import { readPinnedCatalog } from '../../api/pinnedCatalog'
import type { PinnedCatalog, PublishBlockedBy } from '../../api/pinnedCatalog'
import type { SuccessToast } from '../../components/AvisoExito'
import { reportUnexpected } from '../../errorReports/report'
import { SETTINGS_INTEGRATIONS } from '../../routes'
import { usePublishCatalog } from '../usePublishCatalog'
import type { PublishResult } from '../usePublishCatalog'

/** How long a tap waits for `/first-run` once the readiness has answered. */
export const FIRST_RUN_WAIT_MS = 2000

/** The longest Products holds its content area for the readiness read, counted from mount. */
export const READINESS_WAIT_MS = 2000

export type NotReadyKey = 'products:publish.notReady.noBot' | 'products:publish.notReady.noChannel'

export type Line =
  | { kind: 'notReady'; reason: NotReadyKey }
  | { kind: 'nothingToOffer' }
  | { kind: 'refused'; text: string }
  | { kind: 'offline' }
  | { kind: 'failed'; text: string }

/** The part of the first-run answer a tap reads: the screen's `firstRunQuery` read satisfies it. */
export interface FirstRunRead {
  kind: string
  nothing_qualifies: boolean
}

/** What the last tap ended in; `idle` before any tap and while one is running. */
export type TapOutcome =
  | { kind: 'idle' }
  | Exclude<PublishResult, { kind: 'published' }>
  | { kind: 'nothingToOffer' }

const NOT_READY_KEY: Record<PublishBlockedBy, NotReadyKey> = {
  not_tested: 'products:publish.notReady.noBot',
  channel_missing: 'products:publish.notReady.noChannel',
}

export function lineFor({
  readiness,
  tapOutcome,
}: {
  readiness: PinnedCatalog | undefined
  tapOutcome: TapOutcome
}): Line | null {
  if (readiness !== undefined && !readiness.can_publish && readiness.publish_blocked_by !== null) {
    return { kind: 'notReady', reason: NOT_READY_KEY[readiness.publish_blocked_by] }
  }
  switch (tapOutcome.kind) {
    case 'nothingToOffer':
      return { kind: 'nothingToOffer' }
    case 'refused':
      return { kind: 'refused', text: tapOutcome.text }
    case 'offline':
      return { kind: 'offline' }
    case 'failed':
      return { kind: 'failed', text: tapOutcome.text }
    case 'idle':
      return null
  }
}

const readinessQuery = queryOptions({
  queryKey: keys.pinnedCatalogReadiness(),
  queryFn: readPinnedCatalog,
  // Attempted offline, so it fails at once: a paused read would resume later and publish.
  networkMode: 'always',
  // `always` turns this off by default. A reconnect refreshes the line; it never publishes.
  refetchOnReconnect: true,
})

/** The first-run answer, or `undefined` when the read failed or is still held after the wait. */
function firstRunWithinWait(read: Promise<FirstRunRead | undefined>): Promise<FirstRunRead | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const held = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), FIRST_RUN_WAIT_MS)
  })
  return Promise.race([read, held]).finally(() => clearTimeout(timer))
}

export interface PublishFromProducts {
  tap: () => Promise<void>
  pending: boolean
  line: Line | null
  toast: SuccessToast | null
  /** The readiness read answered (or failed), or `READINESS_WAIT_MS` passed: never goes back to false. */
  settled: boolean
}

export function usePublishFromProducts(readFirstRun: () => Promise<FirstRunRead>): PublishFromProducts {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { publish } = usePublishCatalog()
  const readiness = useQuery(readinessQuery)
  const inFlight = useRef<Promise<void> | null>(null)
  const mounted = useRef(false)
  const [pending, setPending] = useState(false)
  const [tapOutcome, setTapOutcome] = useState<TapOutcome>({ kind: 'idle' })
  const [toast, setToast] = useState<SuccessToast | null>(null)
  const [settled, setSettled] = useState(() => {
    const state = queryClient.getQueryState(keys.pinnedCatalogReadiness())
    return state !== undefined && (state.status === 'success' || state.status === 'error')
  })
  if (!settled && (readiness.isSuccess || readiness.isError)) setSettled(true)

  // The wait counts from mount; setting an already-settled latch is a no-op.
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), READINESS_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (toast === null) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function run(): Promise<void> {
    const firstRun = readFirstRun().then(
      (answer) => answer,
      () => undefined,
    )
    let read: PinnedCatalog
    try {
      // `fetchQuery` would join a read already in flight: the tap decides on one of its own.
      await queryClient.cancelQueries({ queryKey: keys.pinnedCatalogReadiness(), exact: true })
      read = await queryClient.fetchQuery({ ...readinessQuery, staleTime: 0 })
    } catch (caught) {
      reportUnexpected(caught)
      if (!mounted.current) return
      setTapOutcome(
        caught instanceof NetworkError
          ? { kind: 'offline' }
          : { kind: 'failed', text: t('refusals:generic') },
      )
      return
    }
    if (!mounted.current) return
    if (!read.can_publish) {
      void navigate(SETTINGS_INTEGRATIONS)
      return
    }
    const answer = await firstRunWithinWait(firstRun)
    if (!mounted.current) return
    if (answer?.kind === 'checklist' && answer.nothing_qualifies) {
      setTapOutcome({ kind: 'nothingToOffer' })
      return
    }
    const result = await publish()
    if (!mounted.current) return
    if (result.kind === 'published') setToast(result.text)
    else setTapOutcome(result)
  }

  function tap(): Promise<void> {
    if (inFlight.current !== null) return inFlight.current
    setTapOutcome({ kind: 'idle' })
    setPending(true)
    const running = run().finally(() => {
      inFlight.current = null
      if (mounted.current) setPending(false)
    })
    inFlight.current = running
    return running
  }

  return { tap, pending, line: lineFor({ readiness: readiness.data, tapOutcome }), toast, settled }
}
