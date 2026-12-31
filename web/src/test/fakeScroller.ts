/**
 * A `Scroller` whose frames, timers, events and smooth moves a test drives by hand (ADR-0069).
 */

import { revealOffset } from '../shell/revealPlan'
import type { Scroller } from '../shell/scroller'

export const VIEWPORT_HEIGHT = 800

/** A scroller whose frames, timers and events are stepped by the test. */
export function fakeScroller(initialHeight = 2000) {
  const state = { y: 0, height: initialHeight }
  const scrollListeners = new Set<() => void>()
  const inputListeners = new Set<() => void>()
  const touchListeners = new Set<(active: number) => void>()
  let frames: (() => void)[] = []
  const timers = new Map<number, { at: number; run: () => void }>()
  let clock = 0
  let nextTimer = 0
  const scrolls: number[] = []
  const smoothMoves: number[] = []
  /** Where the smooth move under way is going; `null` when there is none. */
  let heading: number | null = null
  let reduced = false
  const maxY = () => Math.max(0, state.height - VIEWPORT_HEIGHT)

  const scroller: Scroller = {
    y: () => state.y,
    maxY,
    height: () => state.height,
    setY: (top) => {
      scrolls.push(top)
      heading = null
      state.y = Math.min(Math.max(0, top), maxY())
      scrollListeners.forEach((listener) => listener())
    },
    smoothTo: (top) => {
      smoothMoves.push(top)
      heading = top
    },
    reducedMotion: () => reduced,
    reveal: (row, band) => {
      const top = revealOffset({ row, band, y: state.y, maxY: maxY() })
      if (top !== 'stay') scroller.setY(top)
    },
    onScroll: (listener) => {
      scrollListeners.add(listener)
      return () => scrollListeners.delete(listener)
    },
    onTouches: (listener) => {
      touchListeners.add(listener)
      return () => touchListeners.delete(listener)
    },
    onInput: (listener) => {
      inputListeners.add(listener)
      return () => inputListeners.delete(listener)
    },
    frame: (callback) => {
      frames.push(callback)
      return () => {
        frames = frames.filter((queued) => queued !== callback)
      }
    },
    after: (ms, callback) => {
      const id = nextTimer++
      timers.set(id, { at: clock + ms, run: callback })
      return () => timers.delete(id)
    },
  }

  return {
    scroller,
    scrolls,
    smoothMoves,
    /** The browser draws a frame of the smooth move under way: the page reaches `y`, or the
     * target. Nothing happens once the move is over or was stopped. */
    stepSmooth(y?: number) {
      if (heading === null) return
      state.y = y ?? heading
      if (state.y === heading) heading = null
      scrollListeners.forEach((listener) => listener())
    },
    /** `active` fingers are on the screen. */
    fingers(active: number) {
      touchListeners.forEach((listener) => listener(active))
    },
    preferReducedMotion() {
      reduced = true
    },
    /** The seller scrolls the page to `y`. */
    userScroll(y: number) {
      state.y = y
      scrollListeners.forEach((listener) => listener())
    },
    /** The document becomes `height` tall; the browser clamps the offset and says so. */
    setHeight(height: number) {
      state.height = height
      if (state.y > maxY()) {
        state.y = maxY()
        scrollListeners.forEach((listener) => listener())
      }
    },
    touch() {
      inputListeners.forEach((listener) => listener())
    },
    runFrames(count: number) {
      for (let index = 0; index < count; index += 1) {
        const queued = frames
        frames = []
        queued.forEach((callback) => callback())
      }
    },
    elapse(ms: number) {
      clock += ms
      for (const [id, timer] of [...timers]) {
        if (timer.at <= clock) {
          timers.delete(id)
          timer.run()
        }
      }
    },
    get y() {
      return state.y
    },
    get listeners() {
      return scrollListeners.size + inputListeners.size + touchListeners.size
    },
    get pendingTimers() {
      return timers.size
    },
    get pendingFrames() {
      return frames.length
    },
  }
}

export type Fake = ReturnType<typeof fakeScroller>
