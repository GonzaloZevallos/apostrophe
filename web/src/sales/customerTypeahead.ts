/**
 * The keyboard rules of the New sale register's Customer typeahead, as pure functions with no React,
 * DOM or query library: which options the list holds and how the highlight moves among them. The
 * component that wires them is #1421; until then only tests import this module.
 *
 * The highlight marks the active option and never a choice. It is held by option identity, not by
 * index, so it survives the rows changing under it.
 */

/** One option of the list: a Customer, the Create exit or the No customer exit. */
export type TypeaheadOption<C> = { kind: 'customer'; customer: C } | { kind: 'create' } | { kind: 'none' }

/** Which option is highlighted, by identity; `null` is no highlight. */
export type HighlightKey = { kind: 'customer'; id: number } | { kind: 'create' } | { kind: 'none' } | null

/** The options in keyboard order: the Customers as given, `create` when the trimmed query is not empty,
 * then `none`, which is always there. */
export function typeaheadOptions<C extends { id: number }>(
  rows: readonly C[],
  trimmedQuery: string,
): TypeaheadOption<C>[] {
  const options: TypeaheadOption<C>[] = rows.map((customer) => ({ kind: 'customer', customer }))
  if (trimmedQuery.trim() !== '') options.push({ kind: 'create' })
  options.push({ kind: 'none' })
  return options
}

function matches<C extends { id: number }>(option: TypeaheadOption<C>, key: NonNullable<HighlightKey>): boolean {
  if (option.kind === 'customer') return key.kind === 'customer' && key.id === option.customer.id
  return option.kind === key.kind
}

/** The index of the highlighted option, or `null` when there is no key or its option is gone. */
export function resolveHighlight<C extends { id: number }>(
  options: readonly TypeaheadOption<C>[],
  key: HighlightKey,
): number | null {
  if (key === null) return null
  const index = options.findIndex((option) => matches(option, key))
  return index === -1 ? null : index
}

/** The identity of an option, as the highlight holds it. */
export function keyOf<C extends { id: number }>(option: TypeaheadOption<C>): NonNullable<HighlightKey> {
  return option.kind === 'customer' ? { kind: 'customer', id: option.customer.id } : { kind: option.kind }
}

/** The DOM id of an option under the listbox `listId`: `-c-<id>` for a Customer, `-create`, `-none`. */
export function optionId(listId: string, key: NonNullable<HighlightKey>): string {
  if (key.kind === 'customer') return `${listId}-c-${key.id}`
  return `${listId}-${key.kind}`
}

/** The key after an arrow. It starts from the resolved position (an unresolved key is no highlight),
 * stops at both ends and never wraps: ArrowDown from no highlight goes to the first option, ArrowUp from
 * no highlight stays at none. With no options it returns `null`. */
export function moveHighlight<C extends { id: number }>(
  options: readonly TypeaheadOption<C>[],
  key: HighlightKey,
  arrow: 'ArrowDown' | 'ArrowUp',
): HighlightKey {
  const first = options[0]
  if (first === undefined) return null
  const at = resolveHighlight(options, key)
  if (at === null) return arrow === 'ArrowDown' ? keyOf(first) : null
  const next = arrow === 'ArrowDown' ? Math.min(at + 1, options.length - 1) : Math.max(at - 1, 0)
  const option = options[next]
  return option === undefined ? null : keyOf(option)
}

/** Whether the field stays armed after a blur: a blur toward an element (`hasDestination`) or one that
 * leaves the focus in the page (`pageFocused`) stays armed; only a blur with no destination while the
 * page has lost the focus (leaving the window or app) disarms. */
export function armedAfterBlur({
  hasDestination,
  pageFocused,
}: {
  hasDestination: boolean
  pageFocused: boolean
}): boolean {
  return hasDestination || pageFocused
}

/** Whether a focus gain on the field reads the Customers: never when the focus came from inside the
 * component, and otherwise when it came from an element (`hasOrigin`) or the field was armed. No origin
 * while disarmed is the window return, and so reads nothing. */
export function focusReads({
  wasArmed,
  fromInside,
  hasOrigin,
}: {
  wasArmed: boolean
  fromInside: boolean
  hasOrigin: boolean
}): boolean {
  return !fromInside && (hasOrigin || wasArmed)
}
