/**
 * A card's back word that only a loaded record knows: a variety's page says "‹ Variedades" or
 * "‹ Archivadas", its prices and entries say "‹ <the variety's name>", and a Sale opened from a
 * Customer's Account says "‹ <the Customer's name>". The screen declares it here and `BackArrow`
 * draws it. Until then a record-labelled leaf (`routes.ts`, `backLabel: 'record'`) shows no back
 * at all, and a Sale shows its registry parent.
 *
 * Shell owns one slot (`BackParentContext`). The hook writes `{ screen, param, override }` into
 * it in a layout effect, never during render, and its cleanup clears the slot only when the
 * slot is still its own, so a late cleanup never wipes the next record's label. `BackArrow`
 * uses an override only when its screen and param are the current leaf's.
 *
 * An `undefined` override declares nothing (the record has not loaded, or is gone).
 *
 * `screen` is typed `BackTitledScreen`: a call from any other screen does not compile
 * (`useBackParent.types.test.ts`), so no runtime check stands in for it.
 */

import { createContext, useContext, useLayoutEffect } from 'react'
import { useParams } from 'react-router'
import type { RecordLabelledScreen } from '../routes'

/** The archived variety's parent is another screen; any other record shows its name. */
export type BackOverride = { parent: 'varieties-archived' } | { title: string }

/** The screens that may declare a back word: the record-labelled ones, and a Sale. */
export type BackTitledScreen = RecordLabelledScreen | 'sale'

export interface BackParentSlot {
  screen: BackTitledScreen
  /** The route's `:id` the override was declared for. */
  param: string | undefined
  override: BackOverride
}

export interface BackParentStore {
  slot: BackParentSlot | undefined
  write: (next: BackParentSlot) => void
  /** Clears the slot only if it still holds this screen and param. */
  clearIf: (own: Pick<BackParentSlot, 'screen' | 'param'>) => void
}

export const BackParentContext = createContext<BackParentStore | undefined>(undefined)

export function useBackParent(screen: BackTitledScreen, override: BackOverride | undefined): void {
  const store = useContext(BackParentContext)
  const param = useParams<{ id: string }>().id
  // The effect depends on the override's primitives, so a fresh object each render re-writes nothing.
  const declares = override !== undefined
  const parent = override !== undefined && 'parent' in override ? override.parent : undefined
  const title = override !== undefined && 'title' in override ? override.title : undefined
  const write = store?.write
  const clearIf = store?.clearIf
  useLayoutEffect(() => {
    if (write === undefined || clearIf === undefined || !declares) return undefined
    write({ screen, param, override: parent === undefined ? { title: title ?? '' } : { parent } })
    return () => clearIf({ screen, param })
  }, [write, clearIf, declares, screen, param, parent, title])
}
