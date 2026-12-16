/**
 * Withdrawals in more than one Unit, as the server sends them, for the withdrawal detail's tests and
 * the Mobile check's states. Literals only, with a type import: no figure is computed or sorted here.
 * Each `total_quantity_by_unit` is written out in the server's enum order (unit, gram, kilogram...),
 * and `total_quantity` is the server's sum of the lines, which no screen reads.
 */

import type { Withdrawal } from '../api/stock.ts'

/** The product name a phone cannot fit: 60 characters with no space to break at. */
export const LONG_PRODUCT_NAME = 'Supercalifragilisticexpialidocious-Haze-Reserva-Especial-No1'

/** Kilogram 2 and unit 3: the total reads "3 u · 2 kg", unit first as the server orders it. */
export const WITHDRAWAL_MIXED: Withdrawal = {
  id: 1,
  reason_id: 1,
  reason_name: 'Marketing',
  date: '2026-10-02',
  note: null,
  total_quantity: 5,
  total_quantity_by_unit: [
    { unit: 'unit', quantity: 3 },
    { unit: 'kilogram', quantity: 2 },
  ],
  lines: [
    { product_id: 1, product_name: 'Zkittlez', unit: 'kilogram', quantity: 2 },
    { product_id: 2, product_name: 'Gelato', unit: 'unit', quantity: 3 },
  ],
}

/** A 60-character name with no space on a line, and a three-Unit total of nine-digit quantities. */
export const WITHDRAWAL_LONG: Withdrawal = {
  id: 1,
  reason_id: 1,
  reason_name: 'Marketing',
  date: '2026-10-02',
  note: null,
  total_quantity: 999999999.99,
  total_quantity_by_unit: [
    { unit: 'unit', quantity: 123456789 },
    { unit: 'gram', quantity: 234567890.12 },
    { unit: 'kilogram', quantity: 345678901.23 },
  ],
  lines: [
    { product_id: 1, product_name: LONG_PRODUCT_NAME, unit: 'kilogram', quantity: 345678901.23 },
    { product_id: 2, product_name: 'Gelato', unit: 'gram', quantity: 234567890.12 },
    { product_id: 3, product_name: 'Zkittlez', unit: 'unit', quantity: 123456789 },
  ],
}

/** The wire body of a withdrawal whose line and total entry carry a Unit the front cannot read. */
export const WITHDRAWAL_UNREADABLE = {
  id: 1,
  reason_id: 1,
  reason_name: 'Marketing',
  date: '2026-10-02',
  note: null,
  total_quantity: 5,
  total_quantity_by_unit: [{ unit: 'stone', quantity: 5 }],
  lines: [
    { product_id: 1, product_name: LONG_PRODUCT_NAME, unit: 'stone', quantity: 5 },
    { product_id: 2, product_name: 'Gelato', unit: 'unit', quantity: 3 },
  ],
}
