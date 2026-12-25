/**
 * The read before the Void question (`sale-detail.md`, "La lectura antes de la pregunta"): every
 * accepted tap GETs the Sale again, and the question is that answer. Whatever drops an attempt
 * (`cancel`, unmount, another history entry) leaves it silent however its read ends.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError } from '../api/client'
import { keys } from '../api/keys'
import { isGone } from '../api/refusals'
import { getSale, type SaleDetail } from '../api/sales'
import { useRouterHandle } from '../components/useSheetStack'

interface VoidCallbacks {
  /** The Sale is gone, or its id now carries another Sale number. */
  onGone: () => void
  onOffline: () => void
  onFailed: () => void
}

export function useVoidSale(
  saleId: string,
  saleNumber: number | undefined,
  { onGone, onOffline, onFailed }: VoidCallbacks,
) {
  const queryClient = useQueryClient()
  const router = useRouterHandle()
  const [busy, setBusy] = useState(false)
  const [question, setQuestion] = useState<SaleDetail | null>(null)
  // A read is pending or a question is open. A ref, so two taps in one tick send one GET.
  const held = useRef(false)
  const attempt = useRef(0)
  const entry = useRef('')

  const close = useCallback(() => {
    held.current = false
    setQuestion(null)
  }, [])

  const cancel = useCallback(() => {
    attempt.current += 1
    const filter = { queryKey: keys.voidRead(saleId), exact: true }
    void queryClient.cancelQueries(filter)
    queryClient.removeQueries(filter)
    setBusy(false)
    close()
  }, [queryClient, saleId, close])

  useEffect(() => cancel, [cancel])

  useEffect(
    () =>
      router.subscribe(({ location }) => {
        if (held.current && location.key !== entry.current) cancel()
      }),
    [router, cancel],
  )

  async function read(token: number): Promise<void> {
    // A read can settle just before it is cancelled, so both are compared after the await.
    const dropped = () => token !== attempt.current || router.state.location.key !== entry.current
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
      setBusy(false)
      if (sale.number === saleNumber) {
        setQuestion(sale)
      } else {
        close()
        onGone()
      }
    } catch (caught) {
      if (dropped()) return
      setBusy(false)
      close()
      if (caught instanceof NetworkError) onOffline()
      else if (caught instanceof ApiError && isGone(caught.code)) onGone()
      // A 401 is the session boundary's (`queryClient.ts`).
      else if (!(caught instanceof ApiError && caught.status === 401)) onFailed()
    }
  }

  /** Whether the tap was accepted. */
  function ask(): boolean {
    if (held.current) return false
    held.current = true
    entry.current = router.state.location.key
    attempt.current += 1
    setBusy(true)
    void read(attempt.current)
    return true
  }

  return { ask, cancel, busy, question, close }
}
