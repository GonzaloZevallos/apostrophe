/**
 * `FieldRefusal`: a field's own refusal, drawn right at the field with the Attention icon beside
 * the sentence (`docs/product/icon-and-text-rule.md`, "Notices"). The icon is decorative
 * (`aria-hidden`): the sentence is the name, and the field points at it through `aria-describedby`.
 * `.campo__error` itself does not change; every other field's error is still a plain one.
 *
 * `FieldRefusalSizer` is a refusal as an invisible measure of its own height, for a place that must be
 * as tall as the refusal before it appears: the same elements, its words drawn by CSS from `data-sizer`
 * in one empty leaf, so it has no text, role or id.
 */

import type { ReactNode } from 'react'
import { AvisoCuerpo } from './AvisoAmbar'

export interface FieldRefusalProps {
  /** The id the field's `aria-describedby` names. */
  id: string
  children: ReactNode
}

function refusal(children: ReactNode, id?: string, role?: 'alert') {
  return (
    <span id={id} className="campo__error" role={role}>
      <AvisoCuerpo attention>{children}</AvisoCuerpo>
    </span>
  )
}

export default function FieldRefusal({ id, children }: FieldRefusalProps) {
  return refusal(children, id, 'alert')
}

export function FieldRefusalSizer({ words }: { words: string }) {
  return (
    <div className="text-sizer" aria-hidden="true">
      {refusal(<span className="text-sizer" data-sizer={words} />)}
    </div>
  )
}
