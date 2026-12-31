/**
 * The result of a tap, floating over the page (docs/product/floating-result.md): it takes no space
 * and has no timer, close button or queue. The screen mounts it for its whole life and passes one
 * result or null; `useFloatingPlacement` puts it where it covers no protected button.
 */

import { useState } from 'react'
import { useFloatingPlacement } from '../shell/useFloatingPlacement'
import { useOnline } from '../useOnline'
import AvisoAmbar from './AvisoAmbar'
import AvisoExito, { type SuccessToast } from './AvisoExito'
import SinConexion from './SinConexion'

/** `id` is the tap that produced the result: a repeated text is a new result. */
export type FloatingResultValue =
  | { id: number; kind: 'success'; text: SuccessToast }
  | { id: number; kind: 'attention'; text: string }
  | { id: number; kind: 'offline' }

export interface FloatingResultProps {
  result: FloatingResultValue | null
  /** The screen's own network-failure notice is showing. */
  screenOffline: boolean
}

function Result({ result }: { result: FloatingResultValue }) {
  if (result.kind === 'success') return <AvisoExito texto={result.text} />
  if (result.kind === 'offline') return <SinConexion />
  return (
    <AvisoAmbar attention role="alert">
      {result.text}
    </AvisoAmbar>
  )
}

export default function FloatingResult({ result, screenOffline }: FloatingResultProps) {
  const online = useOnline()
  // The offline result that met another offline notice: it never shows again.
  const [spent, setSpent] = useState<number | null>(null)
  const offline = result?.kind === 'offline' ? result : null
  const suppressed = offline !== null && (!online || screenOffline)
  if (suppressed && spent !== offline.id) setSpent(offline.id)
  const drawn = suppressed || (offline !== null && offline.id === spent) ? null : result
  const { layerRef, contentRef } = useFloatingPlacement(drawn?.id ?? null)
  if (drawn === null) return null
  return (
    <div ref={layerRef} className="aviso-flotante resultado-flotante">
      <div ref={contentRef}>
        <Result key={drawn.id} result={drawn} />
      </div>
    </div>
  )
}
