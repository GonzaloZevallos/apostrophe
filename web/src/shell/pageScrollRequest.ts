/**
 * What a screen may ask of the page's scroll, which it never touches itself: `ScrollSync` is its
 * one owner and serves these requests (ADR-0069). Held in memory only.
 *
 * Settled means no finger on the screen and no `scroll` event for `SETTLED_MS`. A caller that
 * computes its offset from the current layout asks for the move INSIDE its `whenPageSettled`
 * callback: a move asked for outside runs when the page settles, wherever the page is by then. Any
 * extra room at the end of the page must be in the DOM before `movePageTo`, because the offset is
 * clamped when the move starts.
 */

export interface HeldRequests {
  /** One object per registration: the same function registered twice counts as two. */
  settled: Set<{ callback: () => void }>
  /** The move not yet started. */
  move: { offset: number } | null
}

type RequestKind = 'settled' | 'move'

const held: HeldRequests = { settled: new Set(), move: null }
let server: ((kind: RequestKind) => void) | null = null

/** Calls `callback` once, the next time the page is settled. The returned function cancels it. */
export function whenPageSettled(callback: () => void): () => void {
  const entry = { callback }
  held.settled.add(entry)
  server?.('settled')
  return () => void held.settled.delete(entry)
}

/** Moves the page to `offset` once it is settled; the last request wins. The returned function
 * withdraws the move only while it is still queued. A pending restore, keep or reveal, or a change
 * of history entry, drops it. */
export function movePageTo(offset: number): () => void {
  const move = { offset }
  held.move = move
  server?.('move')
  return () => {
    if (held.move === move) held.move = null
  }
}

/** For `ScrollSync` alone: connects it as the server. It takes what it serves out of `held`,
 * which keeps everything asked while no server is connected. */
export function servePageScroll(onRequest: (kind: RequestKind) => void): { held: HeldRequests; disconnect: () => void } {
  server = onRequest
  return {
    held,
    disconnect: () => {
      if (server === onRequest) server = null
    },
  }
}
