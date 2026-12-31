/**
 * `Boton`: the one button the app draws, and the closed lists of the icon and text rule
 * (`docs/product/icon-and-text-rule.md`, ADR-0037) written as a type. The union below
 * is the rule: what it forbids does not compile (`Boton.types.test.tsx`).
 *
 * - **Icon + text** (`variant` primary, secondary, destructive or critical, with an `icon`): an
 *   action. The icon is decorative (`aria-hidden`), so the accessible name is the word.
 *   `critical` is the destructive action's trigger ("Eliminar variedad"): an outline and text in
 *   `--critico`, never a fill. The filled `--critico` is only the answer of a confirmation
 *   (`AnswerButton`), which `findFilledCritical` keeps true.
 * - **Text only**, and only these kinds: `textOnly="submit"` with `type="submit"` (the
 *   submit of a form or sheet), `link` (enlace), `undo` (Deshacer) and `back`
 *   ("‹ <parent>"). They accept no `icon`. Back is never close.
 * - **Icon only** (`variant="icon"`): an obvious action from the closed `ACTION_ICON`
 *   map (`botonVisual.tsx`: delete, search, close, edit, share, add), with a required `ariaLabel`
 *   (the exact current word, never a new one) and a 44 px target (`.boton-icono`). `add` is the
 *   one round `.boton-icono` with a `--linea` border (`.boton-icono--contorno`), the neutral look
 *   of the phone title rows of Products and Customers and of New sale's computer results table;
 *   never green. Its optional `tone` only says `neutral`, the one tone there is.
 * - `row`: a full-width, left-aligned, stacked-content button for a tappable list row,
 *   reset only through its own `boton--fila` class.
 *
 * - `notice`: a tappable notice drawn as its designed card (`.boton-aviso`), named by its
 *   own visible text. It accepts no `icon`, no `ariaLabel` and no `textOnly`; a chevron
 *   inside its children is a decorative mark, not an icon of the control.
 *
 * No screen writes its own button base styles: every variant is one of `app.css`'s
 * `.boton*` classes, never an inline style or a one-off class. Variant names are
 * English (CODING_STANDARDS §10); only the rendered word is Spanish.
 * `ariaDescribedBy` is for a row whose own message sits just below it: the row names
 * the message, never the other way around.
 *
 * `BotonLink` draws the same union as an in-app link, from `botonVisual.tsx`.
 */

import type { MouseEvent, ReactNode } from 'react'
import { botonVisual } from './botonVisual'
import type { NombreIcono } from './Icono'
import { PROTECTED_ATTRIBUTE } from './protectedButton'

/** The actions that may be drawn with no visible word. Closed: adding one changes
 * the rule document first, never a single screen. */
export type IconOnlyAction = 'delete' | 'search' | 'close' | 'edit' | 'share' | 'add'

interface BotonCommon {
  /** Receives the click, so a link kind can `preventDefault` and go back by history. */
  onClick?: (event: MouseEvent<HTMLElement>) => void
  disabled?: boolean
  ariaDescribedBy?: string
  /** For a button that opens and closes what `ariaControls` names (the price form's date chip). */
  ariaExpanded?: boolean
  ariaControls?: string
  /** For a button whose action is waiting on data: it reads as busy to assistive technology. */
  ariaBusy?: boolean
  /** For a control that must stay in the tab order while it does nothing (a notice whose retry is in flight): never the native `disabled`. It looks as when disabled: a main button turns pale green and the other `.boton` variants fade; other kinds (such as `notice`) keep their look unless their own CSS says otherwise. */
  ariaDisabled?: boolean
}

interface BotonWithText extends BotonCommon {
  children: ReactNode
  /** Rarely needed: a name longer than the visible word (a row's "Línea 2: Rosa"). */
  ariaLabel?: string
  action?: undefined
}

export interface BotonIconText extends BotonWithText {
  variant?: 'primary' | 'secondary' | 'destructive' | 'critical'
  icon: NombreIcono
  textOnly?: undefined
  type?: 'button'
}

export interface BotonSubmit extends BotonWithText {
  variant?: 'primary' | 'secondary' | 'destructive'
  icon?: undefined
  textOnly: 'submit'
  type: 'submit'
}

export interface BotonTextKind extends BotonWithText {
  variant: 'link' | 'undo' | 'back'
  icon?: undefined
  textOnly?: undefined
  type?: 'button'
}

export interface BotonRow extends BotonWithText {
  variant: 'row'
  icon?: undefined
  textOnly?: undefined
  type?: 'button'
}

/** A tappable notice: a card that opens what it points to. Its sentence is its name. */
export interface BotonNotice extends BotonCommon {
  variant: 'notice'
  children: ReactNode
  icon?: undefined
  ariaLabel?: undefined
  textOnly?: undefined
  action?: undefined
  type?: 'button'
}

interface BotonIconOnlyCommon extends BotonCommon {
  variant: 'icon'
  /** The control's name: the exact current word of the action. */
  ariaLabel: string
  /** Placement and size of the slot it fills (the debtor row's Reminder), never a look of its own, with two
   * named exceptions: the bar's + (`.bar-inferior__mas`) and, second, the Sliding row's revealed action
   * (`.sliding-row__action`, its look in `SlidingRow.css`). */
  className?: string
  /** `-1` for a control that is a mouse convenience and never a Tab stop (a result row's Add). */
  tabIndex?: -1
  /** For a control that must never take the focus from the field beside it (`preventDefault`). */
  onMouseDown?: (event: MouseEvent<HTMLElement>) => void
  children?: undefined
  icon?: undefined
  textOnly?: undefined
  type?: 'button'
}

/** The round add: `tone` (only `neutral`, the default) exists only here, so no other icon-only action can be tinted. */
export interface BotonIconAdd extends BotonIconOnlyCommon {
  action: 'add'
  tone?: 'neutral'
}

export interface BotonIconOther extends BotonIconOnlyCommon {
  action: Exclude<IconOnlyAction, 'add'>
  tone?: never
}

export type BotonIconOnly = BotonIconAdd | BotonIconOther

/** Every shape but the submit, which a link cannot be. */
export type BotonVisualProps = BotonIconText | BotonTextKind | BotonRow | BotonNotice | BotonIconOnly

export type BotonProps = (BotonVisualProps | BotonSubmit) & {
  /** A floating result never covers this button. Only for a button that scrolls with the page,
   * never one in a fixed or sticky row. */
  neverCovered?: true
}

/** Every variant a `Boton` can be drawn as, `primary` being the default of an absent one. */
export type BotonVariant = NonNullable<BotonProps['variant']> | 'primary'

export default function Boton(props: BotonProps) {
  const { className, ariaLabel, content } = botonVisual(props)
  return (
    <button
      type={props.type ?? 'button'}
      className={props.variant === 'icon' && props.className !== undefined ? `${className} ${props.className}` : className}
      onClick={props.onClick}
      onMouseDown={props.variant === 'icon' ? props.onMouseDown : undefined}
      tabIndex={props.variant === 'icon' ? props.tabIndex : undefined}
      disabled={props.disabled ?? false}
      aria-label={ariaLabel}
      aria-describedby={props.ariaDescribedBy}
      aria-expanded={props.ariaExpanded}
      aria-controls={props.ariaControls}
      aria-busy={props.ariaBusy}
      aria-disabled={props.ariaDisabled}
      {...{ [PROTECTED_ATTRIBUTE]: props.neverCovered }}
    >
      {content}
    </button>
  )
}
