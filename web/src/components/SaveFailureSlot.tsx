/**
 * `SaveFailureSlot`: the place kept above a save button for the messages of a failed save, so the button
 * does not move when one appears or goes. Its one grid cell holds an invisible sizer for every message
 * it may show and, over them, the current one: the cell is as tall as the tallest, shown or not.
 *
 * It has no live region of its own: the message shown keeps its role. It stays mounted while empty.
 */

import { useId } from 'react'
import FieldRefusal, { FieldRefusalSizer } from './FieldRefusal'
import SinConexion, { SinConexionSizer } from './SinConexion'

export type SaveFailure = { key: string; kind: 'offline' } | { key: string; kind: 'refusal'; words: string }

export interface SaveFailureSlotProps {
  /** Every message the place may show: it is as tall as the tallest of them. */
  messages: readonly SaveFailure[]
  /** The key of the message to show; `null` shows none. */
  current: string | null
}

export default function SaveFailureSlot({ messages, current }: SaveFailureSlotProps) {
  const refusalId = useId()
  const shown = messages.find((message) => message.key === current)
  return (
    <div className="save-failure-slot">
      {messages.map((message) =>
        message.kind === 'offline' ? (
          <SinConexionSizer key={message.key} />
        ) : (
          <FieldRefusalSizer key={message.key} words={message.words} />
        ),
      )}
      {shown !== undefined && (
        // Keyed by the message, so another failure mounts a new alert and is announced.
        <div key={`shown-${shown.key}`}>
          {shown.kind === 'offline' ? <SinConexion /> : <FieldRefusal id={refusalId}>{shown.words}</FieldRefusal>}
        </div>
      )}
    </div>
  )
}
