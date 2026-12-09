/**
 * `useShareText`: the tap logic of a Share and a Copy button for a text the caller renders
 * (`sales.md`, "Sale bill"; `reminder.md`). `share(text)` shares when the device can and copies
 * otherwise; `copy(text)` always copies, and a Copy supersedes a Share that is still pending. It
 * holds no text of its own and renders no bill: the caller hands the text in on every tap.
 *
 * Each tap calls `shareText` or `copyText` synchronously, with nothing awaited first: over plain
 * http (ADR-0002) the `execCommand` fallback must run inside the gesture. One synchronous pending
 * ref guards both taps (a Copy may supersede a pending Share, never a pending Copy), and a
 * sequence number decides whose outcome counts: a tap whose answer arrives after a newer tap
 * changes nothing. A share sheet that never settles is released when the page is visible again.
 * Nothing of the text is stored, logged or written to the console. It reads no copy: the label,
 * the icon and the lines the failures show belong to the caller.
 */

import { useEffect, useRef, useState } from 'react'
import { copyText } from '../clipboard'
// '../share' is the file web/src/share.ts: a file wins over this folder, which has no index.
import { canShare, shareText } from '../share'

export type ShareTextFailure = { kind: 'share' } | { kind: 'copy'; text: string }

export interface UseShareTextInput {
  /** The copy worked: the screen shows its toast. */
  onCopied: () => void
}

export interface ShareText {
  /** Whether `share` shares (true) or copies (false). */
  sharing: boolean
  /** Shares the text when the device can and sharing has not failed, otherwise copies it. */
  share: (text: string) => void
  /** Always copies the text, and supersedes a Share still pending. */
  copy: (text: string) => void
  failure: ShareTextFailure | null
}

export function useShareText({ onCopied }: UseShareTextInput): ShareText {
  const [shareFailed, setShareFailed] = useState(false)
  const [failure, setFailure] = useState<ShareTextFailure | null>(null)
  const pending = useRef<'share' | 'copy' | null>(null)
  const sequence = useRef(0)
  const release = useRef<(() => void) | null>(null)

  useEffect(
    () => () => {
      sequence.current += 1
      release.current?.()
    },
    [],
  )

  const sharing = canShare() && !shareFailed

  /**
   * Starts a tap: claims the pending guard, bumps the sequence so any older answer is ignored, and
   * arms the visibility release. Returns what the tap needs to settle its own outcome.
   */
  function begin(kind: 'share' | 'copy') {
    sequence.current += 1
    const tap = sequence.current

    release.current?.()
    pending.current = kind
    const onVisible = () => {
      if (document.visibilityState === 'visible') release.current?.()
    }
    const clear = () => {
      pending.current = null
      document.removeEventListener('visibilitychange', onVisible)
      release.current = null
    }
    release.current = clear
    document.addEventListener('visibilitychange', onVisible)

    setFailure(null)
    return { tap, clear }
  }

  function copyWith(started: ReturnType<typeof begin>, text: string) {
    const { tap, clear } = started
    // No `await` before the call: the browser credits it to this click.
    void copyText(text).then((copied) => {
      if (sequence.current !== tap) return
      clear()
      if (copied) onCopied()
      else setFailure({ kind: 'copy', text })
    })
  }

  function share(text: string) {
    if (pending.current !== null) return
    const started = begin('share')
    if (!sharing) {
      copyWith(started, text)
      return
    }
    const { tap, clear } = started
    // No `await` before the call: the browser credits it to this click.
    void shareText(text).then((outcome) => {
      if (sequence.current !== tap) return
      clear()
      if (outcome === 'failed') {
        setShareFailed(true)
        setFailure({ kind: 'share' })
      }
    })
  }

  function copy(text: string) {
    // A Copy during a pending Copy is ignored; during a pending Share it supersedes it.
    if (pending.current === 'copy') return
    copyWith(begin('copy'), text)
  }

  return { sharing, share, copy, failure }
}
