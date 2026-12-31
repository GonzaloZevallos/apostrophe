/**
 * The one owner of the page's scroll on a change of screen (navigation.md, "Scroll al cambiar
 * de pantalla", criteria 21-23; ADR-0069). Mounted once in `Root`, above the public and the gated
 * trees. Nothing else in `web/src` scrolls the page: `architecture/navigationScroll.test.ts`
 * keeps it so.
 *
 *   - Offsets live in memory only, under the history entry's own key (ADR-0026): never in
 *     browser storage, in history state or through react-router's `ScrollRestoration`. At most
 *     100 are kept.
 *   - A passive `scroll` listener writes the offset under the current entry. While a restore or
 *     keep is pending for that entry it writes nothing: the clamp events of a page that is
 *     still short would overwrite the offset it is waiting to come back to.
 *   - On an entry change the target's offset is read first and the current entry switched after
 *     it; `decideScroll` (`scrollPlan.ts`) then says `top`, `restore`, `keep` or `none`.
 *   - A restore or keep waits until no Loading marker is on the page and the document height
 *     has held for two frames, then sets `min(offset, maximum scroll)` once. A touch, a wheel,
 *     a key or a new navigation ends the wait. The 5 s ceiling is only a net.
 *   - The one exception (Payment reveal, docs/product/payment-reveal.md): the first change of
 *     path after a save left a note (a Payment or a Sale, `justRecorded.ts`) takes that note.
 *     If it leads to that Customer's card, nothing is decided by `decideScroll`: the page goes to the top,
 *     the same wait holds until the settled card shows the row, and the row is revealed in the
 *     clear band (`revealPlan.ts`), unless the page has left the top by then. When the wait ends
 *     on that card (reveal, input or ceiling) the offset remembered is where the page is.
 *   - The other: what `pageScrollRequest.ts` asks for, served by `pageScrollServer.ts`: a call
 *     back when the page is settled and one move, smooth unless less motion is asked for. A
 *     change of entry or a pending wait wins over it.
 * The scroller (the window by default) is injected so a test drives frames by hand.
 */

import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { LOADING_MARKER } from '../components/Loading'
import { takeJustRecorded } from '../justRecorded'
import { CUSTOMER, pathTo } from '../routes'
import { connectPageScroll, type PageScrollServer } from './pageScrollServer'
import { revealOffset } from './revealPlan'
import { revealTarget } from './revealTarget'
import { decideScroll, type PlaceInHistory } from './scrollPlan'
import { CEILING_MS, MAX_REMEMBERED, SETTLE_FRAMES, type Scroller } from './scroller'
import { useViewport } from './useViewport'

/** The seller's own inputs: any of them ends a pending wait. */
const INPUT_EVENTS = ['touchstart', 'wheel', 'keydown'] as const
const LIFT_EVENTS = ['touchend', 'touchcancel'] as const
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** Tells `listener` how many fingers are on the screen: always the browser's own list, never a
 * running total. */
function onTouches(listener: (active: number) => void): () => void {
  // A node removed mid-touch hears its lift, the window no longer does: each target is heard too.
  const targets = new Set<EventTarget>()
  const forget = (target: EventTarget) => {
    for (const type of LIFT_EVENTS) target.removeEventListener(type, hear)
    targets.delete(target)
  }
  function hear(event: Event): void {
    const { type, target, touches, targetTouches } = event as TouchEvent
    if (target !== null) {
      if (type === 'touchstart') {
        for (const lift of LIFT_EVENTS) target.addEventListener(lift, hear, { passive: true })
        targets.add(target)
      } else if (targetTouches.length === 0) forget(target)
    }
    listener(touches.length)
  }
  const heard = ['touchstart', ...LIFT_EVENTS]
  for (const type of heard) window.addEventListener(type, hear, { capture: true, passive: true })
  return () => {
    for (const type of heard) window.removeEventListener(type, hear, { capture: true })
    targets.forEach(forget)
  }
}

/** The window as a scroller: the only place the page is actually scrolled. */
const windowScroller: Scroller = {
  y: () => window.scrollY,
  maxY: () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
  height: () => document.documentElement.scrollHeight,
  setY: (top) => window.scrollTo({ top, left: 0, behavior: 'instant' }),
  smoothTo: (top) => window.scrollTo({ top, left: 0, behavior: 'smooth' }),
  reducedMotion: () => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches,
  onTouches,
  reveal: (row, band) => {
    const top = revealOffset({ row, band, y: windowScroller.y(), maxY: windowScroller.maxY() })
    if (top !== 'stay') windowScroller.setY(top)
  },
  onScroll: (listener) => {
    window.addEventListener('scroll', listener, { passive: true })
    return () => window.removeEventListener('scroll', listener)
  },
  onInput: (listener) => {
    for (const type of INPUT_EVENTS) window.addEventListener(type, listener, { passive: true })
    return () => {
      for (const type of INPUT_EVENTS) window.removeEventListener(type, listener)
    }
  },
  frame: (callback) => {
    const id = window.requestAnimationFrame(callback)
    return () => window.cancelAnimationFrame(id)
  },
  after: (ms, callback) => {
    const id = window.setTimeout(callback, ms)
    return () => window.clearTimeout(id)
  },
}

function remember(offsets: Map<string, number>, entry: string, offset: number): void {
  offsets.delete(entry)
  offsets.set(entry, offset)
  for (const oldest of offsets.keys()) {
    if (offsets.size <= MAX_REMEMBERED) break
    offsets.delete(oldest)
  }
}

type WaitEnd = 'applied' | 'input' | 'ceiling'

interface Wait {
  /** Asked every frame: while it is false the page is not settled. */
  ready: () => boolean
  /** Runs once, only when the wait ends as applied. */
  apply: () => void
}

/** The one wait for the page to settle: then `apply`, then `onEnd`. Input or the ceiling run only
 * `onEnd`. The returned function stops the wait without calling either. */
function waitThenScroll(scroller: Scroller, { ready, apply }: Wait, onEnd: (how: WaitEnd) => void): () => void {
  let stable = 0
  let lastHeight = scroller.height()
  let stopped = false
  let cancelFrame: (() => void) | null = null
  const observer = new MutationObserver(() => {
    stable = 0
  })
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy'] })
  const loading = () => document.querySelector(LOADING_MARKER) !== null

  const offInput = scroller.onInput(() => end('input'))
  const cancelCeiling = scroller.after(CEILING_MS, () => end('ceiling'))

  function stop(): void {
    if (stopped) return
    stopped = true
    observer.disconnect()
    cancelFrame?.()
    cancelCeiling()
    offInput()
  }
  function end(how: WaitEnd): void {
    if (stopped) return
    stop()
    // Before `onEnd`, which lets the scroll listener write again: it must see the offset applied.
    if (how === 'applied') apply()
    onEnd(how)
  }
  function step(): void {
    cancelFrame = null
    const height = scroller.height()
    if (loading() || !ready() || height !== lastHeight) stable = 0
    else stable += 1
    lastHeight = height
    if (stable >= SETTLE_FRAMES) end('applied')
    else cancelFrame = scroller.frame(step)
  }
  cancelFrame = scroller.frame(step)
  return stop
}

interface Sync {
  /** The history entry the page is on. */
  entry: string
  place: PlaceInHistory
  offsets: Map<string, number>
  /** A restore, keep or reveal is waiting for this entry: its offset is not written meanwhile. */
  pending: boolean
  cancelWait: (() => void) | null
}

export default function ScrollSync({ scroller = windowScroller }: { scroller?: Scroller }) {
  const location = useLocation()
  const action = useNavigationType()
  const viewport = useViewport()
  const sync = useRef<Sync | null>(null)
  // The viewport is read when the entry changes; a resize alone must not re-run that effect, or
  // it would cancel a wait that is pending.
  const viewportNow = useRef(viewport)
  useLayoutEffect(() => {
    viewportNow.current = viewport
  }, [viewport])

  useEffect(() => {
    history.scrollRestoration = 'manual'
    return scroller.onScroll(() => {
      const current = sync.current
      if (current === null || current.pending) return
      remember(current.offsets, current.entry, scroller.y())
    })
  }, [scroller])

  // Before the entry effect: the server is there for the first entry change, and on unmount it is
  // disconnected before `stopWaiting` runs.
  const server = useRef<PageScrollServer | null>(null)
  useLayoutEffect(() => {
    const connection = connectPageScroll(scroller, () => sync.current?.pending ?? false)
    server.current = connection
    return connection.disconnect
  }, [scroller])

  useLayoutEffect(() => {
    const place: PlaceInHistory = { pathname: location.pathname, state: location.state }
    const entry = location.key
    const current = sync.current
    const stopWaiting = () => {
      const now = sync.current
      if (now === null) return
      now.cancelWait?.()
      now.cancelWait = null
      if (!now.pending) return
      now.pending = false
      server.current?.lookAgain()
    }
    if (current === null) {
      sync.current = { entry, place, offsets: new Map(), pending: false, cancelWait: null }
      return stopWaiting
    }
    if (current.entry === entry) return stopWaiting
    // Before any offset is read: a requested move never crosses a change of entry.
    server.current?.entryChanged()

    // Taken on the first change of screen after the save, whatever it leads to.
    const recorded = current.place.pathname === place.pathname ? null : takeJustRecorded()
    if (recorded !== null && place.pathname === pathTo(CUSTOMER, { id: recorded.customerId })) {
      current.entry = entry
      current.place = place
      current.pending = true
      scroller.setY(0)
      remember(current.offsets, entry, 0)
      const reveal: Wait = {
        ready: () => revealTarget(recorded) !== null,
        apply: () => {
          // A page away from the top was moved by the seller: it stays theirs.
          if (scroller.y() > 0) return
          const target = revealTarget(recorded)
          if (target !== null) scroller.reveal(target.row, target.band)
        },
      }
      current.cancelWait = waitThenScroll(scroller, reveal, () => {
        current.cancelWait = null
        current.pending = false
        remember(current.offsets, entry, scroller.y())
        server.current?.lookAgain()
      })
      return stopWaiting
    }

    const decision = decideScroll(current.place, place, action, viewportNow.current)
    const previous = current.offsets.get(current.entry)
    // The target's offset is read before the entry switches.
    const stored = current.offsets.get(entry)
    current.entry = entry
    current.place = place

    if (decision === 'none') {
      if (previous !== undefined) remember(current.offsets, entry, previous)
      return stopWaiting
    }
    if (decision === 'top') {
      scroller.setY(0)
      remember(current.offsets, entry, 0)
      return stopWaiting
    }
    const target = decision === 'restore' ? (stored ?? 0) : (previous ?? scroller.y())
    remember(current.offsets, entry, target)
    if (target <= 0) {
      scroller.setY(0)
      return stopWaiting
    }
    current.pending = true
    const wait: Wait = { ready: () => true, apply: () => scroller.setY(Math.min(target, scroller.maxY())) }
    current.cancelWait = waitThenScroll(scroller, wait, (how) => {
      current.cancelWait = null
      current.pending = false
      if (how === 'input') remember(current.offsets, entry, scroller.y())
      server.current?.lookAgain()
    })
    return stopWaiting
  }, [location, action, scroller])

  return null
}
