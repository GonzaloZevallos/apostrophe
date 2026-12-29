/**
 * The shared phone list row that slides left to reveal its actions (`docs/product/sliding-row.md`),
 * holding a strip for the phone's Back gesture, the content and the actions group, in that order.
 * The movement is the browser's own scroll, laid out by `SlidingRow.css`, so the row has no event
 * handler. It is neutral about what it holds and has no text of its own. It never asks for the
 * viewport: a caller that mounts it does so in its phone branch.
 */

import type { ReactElement, ReactNode } from 'react'
import './SlidingRow.css'

/** The class every action wears. */
export const SLIDING_ROW_ACTION_CLASS = 'sliding-row__action'

/** The marker of a list row: this row always carries it, and a row that does not slide may too. */
export const LIST_ROW_ATTRIBUTE = 'data-list-row'

interface SlidingRowProps {
  /** The row's content, which holds its own link. */
  children: ReactNode
  /** In order, the last at the right end. The caller gives each one a stable `key` and the class
   * `SLIDING_ROW_ACTION_CLASS`: the row draws them as they are. */
  actions: readonly [ReactElement, ...ReactElement[]]
}

export default function SlidingRow({ children, actions }: SlidingRowProps) {
  return (
    <div className="sliding-row" {...{ [LIST_ROW_ATTRIBUTE]: '' }}>
      <div className="sliding-row__strip" />
      <div className="sliding-row__content">{children}</div>
      <div className="sliding-row__actions">{actions}</div>
    </div>
  )
}
