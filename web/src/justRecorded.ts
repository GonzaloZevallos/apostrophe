/**
 * Which Account row a save has just recorded (GH-1981): `CobroRoute` writes it when a Payment is
 * saved from the Customer's card, for that card to take once. It holds two ids and a kind, in
 * memory only: never in `history`, in browser storage or in a URL (§9). It is apart from
 * `paymentReturn.ts`, which only drives focus and is also written on Close.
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
