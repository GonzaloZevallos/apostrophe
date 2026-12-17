/** The Sold value of a period: what was sold per Unit, in the order the server sends it, beside the
 * Units the Business's Products are measured in (which decide the zero of an empty period). */

import type { Hundredths } from './stockUnit'
import type { Unit } from './units'

export interface SoldEntry {
  readonly unit: Unit
  readonly quantity: Hundredths
}

export interface Sold {
  readonly byUnit: readonly SoldEntry[]
  readonly productUnits: readonly Unit[]
}
