/**
 * The Stock entry's quantity state (GH-1647 part A): the text, whether it was left once, and the
 * server's refusal of the quantity. It computes neither the Unit nor the floor: both arrive from the
 * screen, which computes them once per render, and every derived value goes through the pure core
 * (`stockEntryQuantity.ts`).
 *
 * The server refusal is a record `{ code, text, key }`: the text and the key (the Unit string or none, and the floor)
 * of the render that raised it, never the `QuantityUnit` object, which is a new object every render.
 * It is dropped only by a `setText` with a different text, by a render that sees a different key
 * (state adjusted during render, never in an effect, so no frame shows a refusal for another Unit),
 * or by `clearServerRefusal`. A `setText` with the same text (a blur) keeps it. The shown refusal
 * also compares text and key during render, which covers the frame in which the key changes.
 */

import { useState } from 'react'
import { GENERIC_REFUSAL_MESSAGE as GENERIC_REFUSAL } from '../copy/settings'
import type { QuantityFloor } from '../domain/stepQuantity'
import type { QuantityUnit } from './stockEntryChoice'
import {
  costHundredths,
  isQuantityDirty,
  quantityServerRefusal,
  refusalBeforeSave,
  seedText,
  wireQuantity,
} from './stockEntryQuantity'

interface ServerRefusal {
  code: string
  text: string
  key: string
}

interface Params {
  quantityUnit: QuantityUnit
  floor: QuantityFloor
  initialQuantity?: number
}

export function useStockEntryQuantity({ quantityUnit, floor, initialQuantity }: Params) {
  const [seed] = useState(() => seedText(initialQuantity))
  const [text, setTextState] = useState(seed)
  const [checked, setChecked] = useState(false)
  const [record, setRecord] = useState<ServerRefusal | null>(null)

  const unit = quantityUnit.kind === 'ready' ? quantityUnit.unit : null
  const key = `${unit ?? 'none'}|${floor}`

  if (record !== null && record.key !== key) setRecord(null)

  let refusal: string | null = null
  if (checked && quantityUnit.kind !== 'ready') {
    refusal = GENERIC_REFUSAL
  } else if (record !== null && record.text === text && record.key === key) {
    refusal = quantityServerRefusal(record.code, unit, floor)
  }

  return {
    text,
    checked,
    refusal,
    refusalBeforeSave: refusalBeforeSave(text, unit, floor),
    wire: wireQuantity(text, unit, floor),
    costHundredths: costHundredths(text, unit),
    dirty: isQuantityDirty(text, seed),
    setText(next: string, nextChecked: boolean) {
      setTextState(next)
      setChecked(nextChecked)
      setRecord((current) => (current !== null && current.text !== next ? null : current))
    },
    markChecked() {
      setChecked(true)
    },
    setServerRefusal(code: string) {
      setRecord({ code, text, key })
    },
    clearServerRefusal() {
      setRecord(null)
    },
  }
}
