/**
 * Runs the floating result's reader and planner, writes the placement on its layer and owns the
 * room at the end of the page and everything that watches it. The page is only asked to move,
 * through `pageScrollRequest.ts` (ADR-0069).
 */

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { subscribeKeyboard, type KeyboardState } from '../components/keyboard'
import type { Viewport } from '../routes'
import { floatingPlacement, type Edge, type FloatingPlacement } from './floatingPlan'
import { floatingTarget } from './floatingTarget'
import { movePageTo, whenPageSettled } from './pageScrollRequest'
import { useViewport } from './useViewport'

/** The spacer at the end of the page and the height applied to it. It never shrinks. */
interface Room {
  element: HTMLDivElement | null
  height: number
}

/** Appended to the body, outside React: the page must have it before it is asked to move. */
function grow(room: Room, height: number): void {
  if (height <= room.height) return
  if (room.element === null) {
    room.element = document.createElement('div')
    room.element.setAttribute('aria-hidden', 'true')
    document.body.append(room.element)
  }
  room.element.style.height = `${height}px`
  room.height = height
}

interface Page {
  layer: HTMLElement
  /** The wrapper that is never capped: its height is the notice's natural one. */
  content: HTMLElement
  room: Room
  viewport: RefObject<Viewport>
}

/** Places the result that has just appeared and follows the page until `stop`. */
function watch({ layer, content, room, viewport }: Page) {
  let edge: Edge | null = null
  let keyboard: KeyboardState | null = null
  let cancelSettled: (() => void) | null = null
  let cancelMove: (() => void) | null = null

  function measure(): FloatingPlacement {
    const open = keyboard?.open ?? false
    return floatingPlacement({
      ...floatingTarget(layer, room.height, open ? (keyboard?.viewport ?? null) : null),
      height: content.getBoundingClientRect().height,
      usualEdge: open || viewport.current === 'computer' ? 'top' : 'bottom',
      edge,
    })
  }
  function applyCap(cap: number | null): void {
    layer.style.maxHeight = cap === null ? '' : `${cap}px`
    layer.toggleAttribute('data-capped', cap !== null)
  }
  function apply(placement: FloatingPlacement): void {
    edge = placement.edge
    layer.style.top = edge === 'top' ? `${placement.distance}px` : 'auto'
    layer.style.bottom = edge === 'bottom' ? `${placement.distance}px` : 'auto'
    applyCap(placement.cap)
  }
  function plan(): void {
    cancelSettled = null
    const placement = measure()
    grow(room, placement.room)
    apply(placement)
    if (placement.offset !== 'stay') cancelMove = movePageTo(placement.offset)
  }
  /** Every trigger: one plan, the next time the page is settled. */
  function requestPlan(): void {
    cancelSettled ??= whenPageSettled(plan)
  }

  // The store tells its state on subscribing: that first call is no change.
  const unsubscribeKeyboard = subscribeKeyboard((state) => {
    const changed = keyboard !== null
    keyboard = state
    if (changed) requestPlan()
  })

  const others = () => Array.from(document.querySelectorAll('.aviso-flotante')).filter((notice) => !layer.contains(notice))
  let watched = others()
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(requestPlan)
  function watchSizes(): void {
    sizes?.disconnect()
    for (const element of [document.body, content, ...watched]) sizes?.observe(element)
  }
  const mutations = new MutationObserver(() => {
    const now = others()
    if (now.length === watched.length && now.every((notice) => watched.includes(notice))) return
    watched = now
    watchSizes()
    requestPlan()
  })

  // At once, on the best edge: the offset and the room wait for the settled plan.
  apply(measure())
  requestPlan()

  watchSizes()
  mutations.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('scroll', requestPlan, { passive: true })
  window.addEventListener('resize', requestPlan)

  return {
    /** A newer result in the same layer: it stays where it is until the page is settled. */
    replaced(): void {
      applyCap(measure().cap)
      requestPlan()
    },
    stop(): void {
      window.removeEventListener('scroll', requestPlan)
      window.removeEventListener('resize', requestPlan)
      mutations.disconnect()
      sizes?.disconnect()
      unsubscribeKeyboard()
      cancelSettled?.()
      cancelMove?.()
    },
  }
}

/** `id` is the result drawn, or null. The two refs go on its layer and on the wrapper it never caps. */
export function useFloatingPlacement(id: number | null) {
  const layerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const room = useRef<Room>({ element: null, height: 0 })
  const session = useRef<ReturnType<typeof watch> | null>(null)
  const previous = useRef<number | null>(null)
  const viewport = useViewport()
  const viewportNow = useRef(viewport)
  const shown = id !== null

  useLayoutEffect(() => {
    viewportNow.current = viewport
  }, [viewport])

  useLayoutEffect(() => {
    if (!shown || !layerRef.current || !contentRef.current) return
    const started = watch({ layer: layerRef.current, content: contentRef.current, room: room.current, viewport: viewportNow })
    session.current = started
    return () => {
      started.stop()
      session.current = null
    }
  }, [shown])

  useLayoutEffect(() => {
    if (previous.current !== null && id !== null && previous.current !== id) session.current?.replaced()
    previous.current = id
  }, [id])

  // The room stays until the screen is left.
  useLayoutEffect(() => {
    const added = room.current
    return () => {
      added.element?.remove()
      added.element = null
      added.height = 0
    }
  }, [])

  return { layerRef, contentRef }
}
