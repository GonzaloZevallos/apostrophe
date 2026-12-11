/**
 * The pure judge of the `answer-covered` rule: nothing may be painted over a confirmation's
 * answers. The collector (which reads the page) hands it one fact per answer button: the
 * target and what sits at the centre of the button (`self` when the button or one of its
 * descendants, `other` when another element, `none` when nothing is there). Only `self` passes.
 *
 * Naming is `nameTargets`' alone: a repeated target takes its `[n]` ordinal there, and this
 * file counts nothing.
 *
 * A target is built only from the container's accessible name (or a fixed marker) and the
 * button's accessible name, never coordinates, sizes or DOM indexes. The marker the collector
 * picks, in this order:
 * 1. `[role=alertdialog][aria-modal=true]` gives `alertdialog`;
 * 2. a `.sheet` ancestor gives `sheet` (a Sheet sets `aria-modal`, so it is tested before `dialog`);
 * 3. a modal `dialog` gives `dialog`;
 * 4. a `[data-answer]` outside all of these gives `answers` (the `role="presentation"` panels
 *    in `Gastos` and `ExpenseCategoriesEditor`).
 */

import { nameTargets, shorten, type CellId, type Finding } from './targets.ts'
import type { Violation } from './violation.ts'

export type ContainerMarker = 'alertdialog' | 'dialog' | 'sheet' | 'answers'

export interface AnswerFact {
  target: string
  centreHit: 'self' | 'other' | 'none'
}

/** `container name › button name`; the marker stands in when the container has no accessible name. */
export function answerTarget(container: { name: string; marker: ContainerMarker }, button: string): string {
  return shorten(`${container.name.trim() || container.marker} › ${button.trim()}`)
}

export function judgeAnswers(facts: readonly AnswerFact[], cell: CellId): Violation[] {
  const findings: Finding[] = facts
    .filter((fact) => fact.centreHit !== 'self')
    .map((fact) => ({
      rule: 'answer-covered',
      raw: { testid: fact.target, role: '', label: '', identity: '' },
    }))
  return nameTargets(findings, cell)
}
