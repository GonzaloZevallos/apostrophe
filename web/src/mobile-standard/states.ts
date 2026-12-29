/**
 * What a walked state is (a form, sheet, confirmation or shared `Estados` state the phone
 * walk visits beside the registry's routes) and the one guard that keeps the walked states
 * and `STATE_NAMES` from drifting apart. Browserless: the Playwright spec imports it,
 * vitest tests it.
 */

import type { RegistryStep } from './registry.ts'

/**
 * Clicks a control by its text or accessible name (`aria-label`) without a pointer: for
 * one with no visible text on the phone (an icon link) or one another element covers there
 * today (a list row or a button under the bar at 320 and 246). The cover itself is for the
 * geometry checkers to report, not for the walk to trip on.
 */
export interface ActivateStep {
  activate: string
}
export type WalkStep = RegistryStep | ActivateStep

/** A write answered with a fixed status; every other write is aborted (invariant 6). */
export interface WriteStub {
  method: string
  /** Matched against the request's path. */
  path: RegExp
  status: number
  body?: unknown
}

/** A GET answered with a fixed status instead of the backend's own (a state the real server never shows). */
export interface ReadStub {
  /** Matched against the request's path. */
  path: RegExp
  /** Matched against the request's query string (`?archived=true`) when given; any query matches when absent. */
  query?: RegExp
  status: number
  body?: unknown
  /** The request fails as a dropped connection does (the app sees a network error); `status` is then ignored. */
  offline?: true
}

export interface WalkState {
  /** Unique, and in `STATE_NAMES`: the name a `Violation.screen` carries. */
  screen: string
  /** Where the walk starts; `{name}` placeholders come from the seeded facts. */
  route: string
  steps: readonly WalkStep[]
  /** The text that must be on screen once the steps ran. */
  visible: string
  /** Walked without a session (a getting-in screen); signed in when absent. */
  signedOut?: boolean
  /** The writes the state answers with a stub, instead of aborting them. */
  writes?: readonly WriteStub[]
  /** The GETs the state answers with a fixed status. */
  reads?: readonly ReadStub[]
  /** A GET path held while the state first draws (its loading is read), then let through before the steps run. */
  holds?: RegExp
  /**
   * A later GET held across these steps after the state's own steps were checked loaded. The form stays
   * drawn and section 10 point 7 is about a held first load, so only the release is judged unless
   * `heldVisible` is set: then that text must be on screen while the GET is held, and the held screen is
   * also judged by the `loaded` collectors.
   */
  refetch?: { holds: RegExp; steps: readonly WalkStep[]; heldVisible?: string }
  /**
   * The registry row whose page this state ends on, when the steps bring the walk back to it: the
   * state's cells are listed and diffed as that row's, so the row's own offenders are neither
   * listed a second time under the state's name nor passed over. Anything the state draws that
   * the row does not is still unlisted, and fails.
   */
  offendersAs?: string
  /**
   * The state shows a confirmation's answers (`[data-answer]` buttons): the `answer-covered` rule
   * judges that nothing is painted over them. A flagged state must have at least two such buttons
   * judged (enforced where the collector reads the page, part 2).
   */
  answers?: true
}

/** What is wrong between the states that borrow a row's offenders and the rows they name. */
export function offendersAsProblems(states: readonly WalkState[], rows: readonly string[]): string[] {
  return states.flatMap((state) =>
    state.offendersAs === undefined || rows.includes(state.offendersAs)
      ? []
      : [`${state.screen} lists its offenders as ${state.offendersAs}, which is not a walked registry row`],
  )
}

/** What is wrong between the walked states and the names `Violation.screen` may carry. */
export function stateNameProblems(states: readonly WalkState[], names: readonly string[]): string[] {
  const walked = states.map((state) => state.screen)
  return [
    ...walked.filter((name) => !names.includes(name)).map((name) => `${name} is walked but not in STATE_NAMES`),
    ...names.filter((name) => !walked.includes(name)).map((name) => `${name} is in STATE_NAMES but never walked`),
    ...walked.filter((name, index) => walked.indexOf(name) !== index).map((name) => `${name} is walked twice`),
  ]
}
