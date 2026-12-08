/**
 * `useSaleBillShare`: the tap logic of the sale bill's Share and Copy buttons (`sales.md`, "Sale
 * bill"), apart from what it draws. `onTap` shares when the device can and copies otherwise;
 * `onCopy` always copies, and a Copy supersedes a Share that is still pending. It renders the text
 * from the `bill` it is handed, synchronously on the tap, and never works settlement out. `loading`
 * is an explicit state, never a missing bill. The pending guard, the sequence number and the
 * release live in `useShareText`; nothing of the bill is stored, logged or written to the console.
 */

import type { SaleBill } from '../api/sales'
import { type ShareTextFailure, useShareText } from '../share/useShareText'
import { renderSaleBill } from './saleBill'

export type SaleBillButtonState = { kind: 'loading' } | { kind: 'ready'; bill: SaleBill | null }

export type SaleBillFailure = ShareTextFailure

export interface UseSaleBillShareInput {
  state: SaleBillButtonState
  /** True while the detail is being read again after a write that changes the bill. */
  refreshing: boolean
  /** The copy worked: the screen shows its toast. */
  onCopied: () => void
}

export interface SaleBillShare {
  /** Whether the tap shares (true) or copies (false). */
  sharing: boolean
  /** The bill is loading or being read again: the tap is not available. */
  busy: boolean
  /** The title-row tap: shares when the device can, otherwise copies. */
  onTap: () => void
  /** The block's tap: always copies, and supersedes a Share still pending. */
  onCopy: () => void
  failure: SaleBillFailure | null
}

export function useSaleBillShare({ state, refreshing, onCopied }: UseSaleBillShareInput): SaleBillShare {
  const { sharing, share, copy, failure } = useShareText({ onCopied })
  const busy = state.kind === 'loading' || refreshing

  function onTap() {
    if (state.kind !== 'ready' || state.bill === null) return
    share(renderSaleBill(state.bill))
  }

  function onCopy() {
    if (state.kind !== 'ready' || state.bill === null) return
    copy(renderSaleBill(state.bill))
  }

  return { sharing, busy, onTap, onCopy, failure }
}
