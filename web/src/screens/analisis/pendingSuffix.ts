import { formatGrams } from '../../format/money'
import { formatQuantity, formatQuantityByUnit } from '../../format/quantity'
import { hundredthsOfWire } from '../../domain/stockUnit'
import type { Unit } from '../../domain/units'
import { ANALYSIS_TEXT } from '../../copy/analysis'

/** " and N g without cost" (PM, round 1): never shown for a figure with nothing pending. */
export function pendingSuffix(grams: number): string {
  return grams > 0 ? ANALYSIS_TEXT.pendingSuffix(formatGrams(grams)) : ''
}

interface PendingEntry {
  readonly unit: Unit
  readonly quantity: number
}

const UNREADABLE = 'pending quantity is not a readable quantity'

/** A readable quantity as grams text, the way today's screen writes it (plain space, no thousands dot).
 * `formatGrams` rounds, so the wire number is checked by `hundredthsOfWire` first. */
function gramsText(quantity: number): string {
  if (hundredthsOfWire(quantity) === null) throw new Error(UNREADABLE)
  return formatGrams(quantity)
}

/** The list as text, `''` when there is nothing to show. A list of grams only keeps today's gram
 * text; any other Unit goes through `formatQuantityByUnit`. Never summed; a quantity that cannot be
 * read throws instead of being shown as nothing. */
function listText(list: readonly PendingEntry[]): string {
  const shown = list.filter((entry) => entry.quantity !== 0)
  if (shown.every((entry) => entry.unit === 'gram')) {
    return shown.map((entry) => gramsText(entry.quantity)).join(' · ')
  }
  const text = formatQuantityByUnit(shown)
  if (text === null) throw new Error(UNREADABLE)
  return text
}

/** " and 1,5 kg · 3 u without cost", or `''` when no Unit has anything pending. */
export function pendingMark(list: readonly PendingEntry[]): string {
  const text = listText(list)
  return text === '' ? '' : ANALYSIS_TEXT.pendingSuffix(text)
}

/** "1,5 kg · 3 u without cost" for a line whose whole figure is pending. An empty list has nothing to
 * say, and the line must not be drawn as if it did, so it throws. */
export function noCostMark(list: readonly PendingEntry[]): string {
  const text = listText(list)
  if (text === '') throw new Error('no pending quantity to show')
  return ANALYSIS_TEXT.noCostAlone(text)
}

/** A Product's own mark: one quantity in the Product's Unit, `''` for 0. */
export function productPendingMark(figure: PendingEntry): string {
  if (figure.quantity === 0) return ''
  const hundredths = hundredthsOfWire(figure.quantity)
  if (hundredths === null) throw new Error(UNREADABLE)
  const text = figure.unit === 'gram' ? formatGrams(figure.quantity) : formatQuantity(hundredths, figure.unit)
  return ANALYSIS_TEXT.pendingSuffix(text)
}
