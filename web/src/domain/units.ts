/**
 * The Unit a Product is measured in and how many decimals a quantity in it may carry. The list is
 * the `UNITS` Fixed set; the decimals are written by hand from `app/shared/unit.py`, and this
 * file's test pins all seven.
 */

import type { FixedValue, UNITS } from '../components/fixedSets'

export type Unit = FixedValue<typeof UNITS>

export const UNIT_DECIMALS = {
  unit: 0,
  gram: 2,
  kilogram: 2,
  liter: 2,
  milliliter: 0,
  meter: 2,
  centimeter: 0,
} as const satisfies Record<Unit, 0 | 2>
