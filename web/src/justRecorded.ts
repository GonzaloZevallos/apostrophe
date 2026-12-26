/**
 * Which Account row a save has just recorded (GH-1981), for a Customer's card to take once.
 * `CobroRoute` writes it when a Payment is saved from that card; `NewSaleSheetHost` when a Sale with
 * a Customer is saved on its default exit, wherever it was opened from (`ScrollSync` drops the note
 * that does not lead to that card). It holds two ids and a kind, in memory only: never in `history`,
 * in browser storage or in a URL (§9). It is apart from `paymentReturn.ts`, which only drives focus
 * and is also written on Close.
 */

export interface JustRecorded {
  customerId: number
  kind: 'sale' | 'payment'
  id: number
}

let pending: JustRecorded | null = null

/** Leaves the entry, replacing any earlier one. */
export function setJustRecorded(entry: JustRecorded): void {
  pending = { ...entry }
}

/** Takes the entry: the next read finds nothing. */
export function takeJustRecorded(): JustRecorded | null {
  const taken = pending
  pending = null
  return taken
}
