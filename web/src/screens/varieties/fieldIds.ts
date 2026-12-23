/**
 * The ids a typed field's own spans carry, from one `useId`: its label span (the control's
 * `aria-labelledby`, so its name is that word alone and never the help or the error the wrapping
 * `<label>` also holds) and its help and error spans (the control's `aria-describedby`).
 */

/** What a typed control points at; empty for a host that keeps the wrapping label as the name. */
export interface FieldAria {
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

/** The ids of one field's label, help and error spans, from one `useId`. */
export function fieldIds(base: string): { label: string; help: string; error: string } {
  return { label: `${base}-rotulo`, help: `${base}-ayuda`, error: `${base}-error` }
}

/**
 * The aria props of one control: its own label span as the name and, as the description, its help
 * (`undefined` when no help line is drawn) and its error while one is shown; no description when
 * there is neither. Nothing at all when `own` is false.
 */
export function ariaOf(
  own: boolean,
  ids: { label: string; help: string | undefined; error: string },
  error: string | undefined,
): FieldAria {
  if (!own) return {}
  const described = [ids.help, error === undefined ? undefined : ids.error].filter((id) => id !== undefined)
  return {
    'aria-labelledby': ids.label,
    ...(described.length > 0 && { 'aria-describedby': described.join(' ') }),
  }
}
