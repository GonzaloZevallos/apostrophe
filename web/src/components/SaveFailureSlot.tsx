/**
 * `SaveFailureSlot`: the place kept above a save button for the messages of a failed save, so the button
 * does not move when one appears or goes. Its one grid cell holds an invisible sizer for every message
 * it may show and, over them, the current one: the cell is as tall as the tallest, shown or not.
 *
 * It has no live region of its own: the message shown keeps its role. It stays mounted while empty.
 *
 * On a phone CSS also needs that height, for the sheet's scroll padding, and cannot read it back from
 * wrapped text: the slot measures itself and writes `--save-failure-height` on its sheet's body.
 */

import { useId, useLayoutEffect, useRef } from 'react'
import { useViewport } from '../shell/useViewport'
import FieldRefusal, { FieldRefusalSizer } from './FieldRefusal'
import SinConexion, { SinConexionSizer } from './SinConexion'

const HEIGHT_PROPERTY = '--save-failure-height'

export type SaveFailure = { key: string; kind: 'offline' } | { key: string; kind: 'refusal'; words: string }

export interface SaveFailureSlotProps {
  /** Every message the place may show: it is as tall as the tallest of them. */
  messages: readonly SaveFailure[]
  /** The key of the message to show; `null` shows none. */
  current: string | null
}

export default function SaveFailureSlot({ messages, current }: SaveFailureSlotProps) {
  const refusalId = useId()
  const slotRef = useRef<HTMLDivElement>(null)
  const viewport = useViewport()
  const shown = messages.find((message) => message.key === current)

  useLayoutEffect(() => {
    const slot = slotRef.current
    const body = slot?.closest<HTMLElement>('.sheet__body')
    if (viewport === 'computer' || !slot || !body) return undefined
    const measure = () => body.style.setProperty(HEIGHT_PROPERTY, `${Math.ceil(slot.getBoundingClientRect().height)}px`)
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(slot)
    return () => {
      observer?.disconnect()
      body.style.removeProperty(HEIGHT_PROPERTY)
    }
  }, [viewport])

  return (
    <div className="save-failure-slot" ref={slotRef}>
      {messages.map((message) =>
        message.kind === 'offline' ? (
          <SinConexionSizer key={message.key} />
        ) : (
          <FieldRefusalSizer key={message.key} words={message.words} />
        ),
      )}
      {shown !== undefined && (
        // Keyed by the message, so another failure mounts a new alert and is announced.
        <div
          key={`shown-${shown.key}`}
          className={
            shown.kind === 'refusal'
              ? 'save-failure-slot__message save-failure-slot__message--refusal'
              : 'save-failure-slot__message'
          }
        >
          {shown.kind === 'offline' ? <SinConexion /> : <FieldRefusal id={refusalId}>{shown.words}</FieldRefusal>}
        </div>
      )}
    </div>
  )
}
