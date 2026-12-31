/**
 * Runs the floating result's reader and planner and writes the placement on its layer. The page is
 * only asked to move, through `pageScrollRequest.ts` (ADR-0069).
 */

import { useLayoutEffect, useRef } from 'react'
import { floatingPlacement, type Edge, type FloatingPlacement } from './floatingPlan'
import { floatingTarget } from './floatingTarget'
import { whenPageSettled } from './pageScrollRequest'

function watch(layer: HTMLElement, content: HTMLElement): () => void {
  let edge: Edge | null = null
  let cancelSettled: (() => void) | null = null

  const measure = (): FloatingPlacement => {
    const height = content.getBoundingClientRect().height
    return floatingPlacement({ ...floatingTarget(layer, 0), height, usualEdge: 'bottom', edge })
  }
  function apply(placement: FloatingPlacement): void {
    edge = placement.edge
    layer.style.top = edge === 'top' ? `${placement.distance}px` : 'auto'
    layer.style.bottom = edge === 'bottom' ? `${placement.distance}px` : 'auto'
  }
  /** Every trigger: one plan, the next time the page is settled. */
  function requestPlan(): void {
    cancelSettled ??= whenPageSettled(() => {
      cancelSettled = null
      apply(measure())
    })
  }

  const others = () => Array.from(document.querySelectorAll('.aviso-flotante')).filter((notice) => !layer.contains(notice))
  let watched = others()
  const mutations = new MutationObserver(() => {
    const now = others()
    if (now.length === watched.length && now.every((notice) => watched.includes(notice))) return
    watched = now
    requestPlan()
  })
  mutations.observe(document.body, { childList: true, subtree: true })

  apply(measure())
  requestPlan()

  return () => {
    mutations.disconnect()
    cancelSettled?.()
  }
}

/** `id` is the result drawn, or null. The two refs go on its layer and on the wrapper it never caps. */
export function useFloatingPlacement(id: number | null) {
  const layerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const shown = id !== null

  useLayoutEffect(() => {
    if (!shown || !layerRef.current || !contentRef.current) return
    return watch(layerRef.current, contentRef.current)
  }, [shown])

  return { layerRef, contentRef }
}
