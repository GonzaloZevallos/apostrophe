/**
 * The fixed frame a chart sits in: the same box is the loading skeleton, the Suspense fallback and
 * the frame for the chart and its sentence, so nothing moves when the chart arrives. It holds no
 * string of its own. At computer width there is no chart, so there is no box.
 */

import type { ReactNode } from 'react'
import { useViewport } from '../../shell/useViewport'

/** The closed set of boxes; each one's height is a design token, never a length passed in. */
export type ChartKind = 'bar' | 'line' | 'strip'

const KIND_HEIGHT: Record<ChartKind, string> = {
  bar: 'var(--alto-grafico-barra)',
  line: 'var(--alto-grafico-linea)',
  strip: 'var(--alto-grafico-tira)',
}

interface ChartBoxProps {
  /** Loading: marks the box busy and shows no children. */
  readonly busy?: boolean
  /** Which chart the box holds; sets its height, busy or not. */
  readonly kind?: ChartKind
  readonly children?: ReactNode
}

export default function ChartBox({ busy = false, kind = 'bar', children }: ChartBoxProps) {
  if (useViewport() === 'computer') return null
  return (
    <div
      aria-busy={busy ? 'true' : undefined}
      style={{ blockSize: KIND_HEIGHT[kind], background: 'var(--fondo-grafico)' }}
    >
      {busy ? null : children}
    </div>
  )
}
