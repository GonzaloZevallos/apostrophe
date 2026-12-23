/**
 * What `Boton` and `BotonLink` both draw from one `BotonProps`: the class, the
 * `aria-label` (if any) and the content, the icon hidden next to a word. `ACTION_ICON` is
 * the closed map of the icon-only actions to their icons.
 */

import { Children, type ReactNode } from 'react'
import type { BotonProps, BotonVariant, IconOnlyAction } from './Boton'
import Icono, { type NombreIcono } from './Icono'

const ACTION_ICON: Record<IconOnlyAction, NombreIcono> = {
  delete: 'tacho',
  search: 'buscar',
  close: 'cerrar',
  edit: 'lapiz',
  share: 'compartir',
  add: 'agregar',
}

/** The one icon-only action drawn with a border (`--linea`) on `--superficie` and `--tinta` ink, the
 * neutral round "+" of Clientes.dc.html: `add`, in the phone Products and Customers title rows and
 * New sale's computer results table. Never green: in a phone header green is the Settings avatar's
 * and the labelled pill's alone, so two round buttons never look alike. Every other icon-only
 * action is the plain `boton-icono`. */
const OUTLINED_ICON_ONLY_CLASS = 'boton-icono boton-icono--contorno'

/** Placement classes of the fixed "Nueva venta" button (phone and computer), kept here so no
 * other file writes a `boton*` literal. */
export const NUEVA_VENTA_CLASS = 'boton-nueva-venta'
export const NUEVA_VENTA_ESCRITORIO_CLASS = 'boton-nueva-venta--escritorio'

/** A `Record` over every variant, so a variant added to `Boton` without a class fails `tsc`. */
const CLASS: Record<BotonVariant, string> = {
  primary: 'boton',
  secondary: 'boton boton--suave',
  destructive: 'boton boton--destructivo',
  critical: 'boton boton--critico',
  link: 'boton--enlace',
  undo: 'boton--enlace',
  back: 'boton--enlace',
  icon: 'boton-icono',
  row: 'boton--fila',
  notice: 'boton-aviso',
}

/** The class string of a variant, for a component that draws a choice (an option tab) over a
 * button look without writing a `boton*` literal itself. */
export function botonClass(variant: BotonVariant): string {
  return CLASS[variant]
}

export function botonVisual(props: BotonProps): {
  className: string
  ariaLabel: string | undefined
  content: ReactNode
} {
  const className = CLASS[props.variant ?? 'primary']
  if (props.variant === 'icon') {
    return {
      className: props.action === 'add' ? OUTLINED_ICON_ONLY_CLASS : className,
      ariaLabel: props.ariaLabel,
      content: <Icono nombre={ACTION_ICON[props.action]} />,
    }
  }
  return {
    className,
    ariaLabel: props.ariaLabel,
    content: props.icon === undefined ? props.children : iconContent(props.icon, props.children),
  }
}

/** An icon beside words is one flex item, so the icon flows with the first line: a label that
 * wraps stays centred with its icon, and the button's sides stay even. Alone, or beside an
 * element that lays itself out (a name cut with an ellipsis), the icon stays the button's own
 * flex item. */
function iconContent(icon: NombreIcono, children: ReactNode): ReactNode {
  const parts = Children.toArray(children)
  const words = parts.length > 0 && parts.every((part) => typeof part === 'string' || typeof part === 'number')
  if (!words) {
    return (
      <>
        <Icono nombre={icon} />
        {children}
      </>
    )
  }
  return (
    <span className="boton__contenido">
      <Icono nombre={icon} />
      <span className="boton__palabras">{children}</span>
    </span>
  )
}
