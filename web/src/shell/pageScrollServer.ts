/**
 * Serves `pageScrollRequest.ts` over a `Scroller`: it says when the page is settled and runs the
 * move that was asked for. It never touches `window`; `ScrollSync` connects it (ADR-0069).
 */

import { servePageScroll } from './pageScrollRequest'
import { SETTLED_MS, type Scroller } from './scroller'

export interface PageScrollServer {
  disconnect(): void
  /** The history entry changed: no move crosses it. The callbacks are kept. */
  entryChanged(): void
  /** A wait has ended: the quiet period starts over. */
  lookAgain(): void
}

/** `isWaiting` is asked each time, never stored: a restore, keep or reveal is pending. It holds
 * the callbacks and drops any move asked for meanwhile. */
export function connectPageScroll(scroller: Scroller, isWaiting: () => boolean): PageScrollServer {
  let fingers = 0
  let connected = true
  let running = false
  let cancelTimer: (() => void) | null = null
  const { held, disconnect } = servePageScroll((kind) => {
    if (kind === 'move' && isWaiting()) held.move = null
    // A new move waits for the page to settle: the running one stops where it is.
    else if (kind === 'move' && running) stop()
    // While a move runs its own quiet period answers; a callback does not push it back.
    else if (!running) restart()
  })
  const offScroll = scroller.onScroll(restart)
  const offInput = scroller.onInput(() => {
    if (running) stop()
  })
  const offTouches = scroller.onTouches((active) => {
    fingers = active
    restart()
  })

  /** Starts the quiet period again; none runs under a finger or with nothing to answer. */
  function restart(): void {
    cancelTimer?.()
    cancelTimer = null
    if (!connected || fingers > 0) return
    if (held.settled.size === 0 && held.move === null && !running) return
    cancelTimer = scroller.after(SETTLED_MS, quiet)
  }

  function quiet(): void {
    cancelTimer = null
    // The end of the wait looks again.
    if (isWaiting()) return
    running = false
    if (held.move !== null) start(held.move.offset)
    else dispatch()
  }

  /** The queued move becomes the running one. */
  function start(offset: number): void {
    held.move = null
    running = true
    const top = Math.min(Math.max(0, offset), scroller.maxY())
    if (scroller.reducedMotion()) scroller.setY(top)
    else scroller.smoothTo(top)
    restart()
  }

  /** Leaves the page where the running move has taken it. */
  function stop(): void {
    running = false
    scroller.setY(scroller.y())
    restart()
  }

  /** Answers the callbacks registered by now, up to one that moves or navigates the page. */
  function dispatch(): void {
    try {
      for (const entry of [...held.settled]) {
        // Gone: an earlier callback cancelled it.
        if (!held.settled.delete(entry)) continue
        entry.callback()
        if (!connected || isWaiting()) return
        if (held.move !== null) return start(held.move.offset)
      }
    } finally {
      // Whatever is left, after a throw too, waits for the next settle.
      restart()
    }
  }

  // Whatever was asked before this connection.
  restart()

  return {
    entryChanged: () => {
      held.move = null
      if (running) stop()
    },
    lookAgain: restart,
    disconnect: () => {
      connected = false
      cancelTimer?.()
      offTouches()
      offScroll()
      offInput()
      disconnect()
    },
  }
}
