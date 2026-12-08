/** A second lazy chunk that shares `shared.tsx` with `screen.tsx`. Test-only. */

import { SPIKE_PADDING } from './shared.tsx'

export default function Sibling() {
  return <p style={{ margin: 0, padding: SPIKE_PADDING }}>{SPIKE_PADDING}</p>
}
