/**
 * What the shell draws around a screen, decided in one place and from the registry alone:
 * the chrome comes only from the screen's kind (`kindOf`; a root shows the bar and the rail's "+ Nueva venta", a
 * card those two and a "‹ parent" arrow, a form neither), plus the registry's explicit
 * `modalOnComputer`, which is the only thing that hides the side rail. Nothing is inferred
 * from a screen's `pane` or from its id, so `Shell` compares no screen id and a new modal
 * route says so in its own registry entry (ADR-0045).
 */

import { kindOf, type Screen, type Viewport } from '../routes'

export interface Chrome {
  /** Whether the side rail is in the markup (CSS shows it on a computer only). */
  rail: boolean
  /** "+ Nueva venta" at the top of the rail. */
  railNuevaVenta: boolean
  /** The bottom bar, with its + (a tab root, Analysis, Expenses, a card or a detail; never a form). */
  bar: boolean
  /** The "‹ parent" arrow at the top of the main column. */
  backArrow: boolean
}

export function chromeOf(screen: Screen, viewport: Viewport): Chrome {
  return {
    rail: !(viewport === 'computer' && screen.modalOnComputer === true),
    // The rail and the bar are both in the markup and CSS picks one, so each reads the kind of
    // the viewport it is drawn on; the arrow is drawn on both, so it reads the real viewport.
    // A card that draws its own back in its title row (`backInTitleRow`) gets none from the shell.
    railNuevaVenta: kindOf(screen, 'computer') !== 'form',
    bar: kindOf(screen, 'phone') !== 'form',
    backArrow: kindOf(screen, viewport) === 'card' && screen.backInTitleRow !== true,
  }
}
