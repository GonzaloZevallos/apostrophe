/**
 * `Icono` (`componentes.ts`'s `NombreIcono`/`IconoProps`): the app's one source of
 * `<svg>` icons — no screen draws its own. Every icon is 22 px at stroke 1.6, set once
 * on the `<svg>` below: no caller passes a size or a stroke, and no glyph sets its own
 * stroke, fill or transform (`tests/test_design_icons.py` checks both).
 *
 * `ICON_NAMES` is the one list of what is drawn; `componentes.ts` names the same set
 * for the design and the same test fails when the two differ. `'agregar'`
 * and `'telegram'` are drawn here and named there too.
 *
 * Decorative (`aria-hidden`) unless a caller passes `label`, which makes it
 * `role="img"` with that `aria-label` instead; a caller that wants the icon
 * announced (say, inside an icon-only `Boton`) passes the label there, never on a
 * wrapping element that duplicates it.
 */

import type { ReactNode } from 'react'

export const ICON_NAMES = [
  'inicio',
  'ventas',
  'clientes',
  'variedades',
  'atras',
  'chevron',
  'abajo',
  'buscar',
  'telegram',
  'tacho',
  'cobro',
  'personaMas',
  'agregar',
  'lapiz',
  'cerrar',
  'info',
  'compartir',
  'candado',
  'salirSesion',
  'archivar',
  'restaurar',
  'recargar',
  'probar',
  'salidaStock',
  'atencion',
  'copiar',
  'publicar',
  'precio',
  'gastos',
  'analisis',
  'negocio',
  'usuarios',
  'integraciones',
  'mensaje',
  'categorias',
  'apariencia',
  'cuenta',
  'hecho',
  'calendario',
  'circulo',
  'estrella',
  'corazon',
  'rombo',
  'bandera',
  'etiqueta',
  'corona',
  'campana',
  'billete',
  'monedas',
  'tarjeta',
  'banco',
  'telefono',
  'billetera',
  'codigoQr',
  'otro',
  'ajustes',
] as const

export type NombreIcono = (typeof ICON_NAMES)[number]

export interface IconoProps {
  nombre: NombreIcono
  /** When given, the icon itself carries the accessible name (`role="img"`).
   * Omitted, it is purely decorative. */
  label?: string
}

const TRAZOS: Record<NombreIcono, ReactNode> = {
  inicio: (
    <>
      <path d="M3 10.6 12 3.4l9 7.2" />
      <path d="M5.4 9.6V20h13.2V9.6" />
    </>
  ),
  ventas: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9.5 8.5h5" />
      <path d="M9.5 12.5h5" />
    </>
  ),
  clientes: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19.5c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2" />
      <path d="M16 6.4a3 3 0 0 1 0 5.4" />
    </>
  ),
  variedades: <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5z" />,
  atras: <path d="m15 5-7 7 7 7" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  abajo: <path d="m5 9 7 7 7-7" />,
  buscar: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </>
  ),
  telegram: <path d="M21 4.5 3.8 11.2l5 1.7 1.7 5.6 3-3.6 4.6 3.2z" />,
  tacho: (
    <>
      <path d="M5 7h14" />
      <path d="M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2" />
      <path d="M7 7l1 13h8l1-13" />
    </>
  ),
  cobro: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="2.5" />
      <circle cx="12" cy="12" r="2.4" />
    </>
  ),
  personaMas: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19.5c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2" />
      <path d="M18 8v4" />
      <path d="M16 10h4" />
    </>
  ),
  agregar: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  lapiz: (
    <><path d="M4 20l1.2-4.4L16.2 4.6a2.1 2.1 0 0 1 3 3L8.4 18.8z" /><path d="M14 7l3 3" /></>
  ),
  cerrar: (
    <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>
  ),
  info: (
    <><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 8h.01" /></>
  ),
  compartir: (
    <><circle cx="6" cy="12" r="2.5" /><circle cx="17" cy="6" r="2.5" /><circle cx="17" cy="18" r="2.5" /><path d="M8.2 10.8 14.8 7.2" /><path d="M8.2 13.2l6.6 3.6" /></>
  ),
  candado: (
    <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>
  ),
  salirSesion: (
    <><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" /><path d="m15 8 4 4-4 4" /><path d="M19 12H9" /></>
  ),
  archivar: (
    <><rect x="3.5" y="4" width="17" height="4.5" rx="1" /><path d="M5 8.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5" /><path d="M10 12.5h4" /></>
  ),
  restaurar: (
    <><path d="M4 12a8 8 0 1 0 2.3-5.6" /><path d="M4 4v4.5h4.5" /></>
  ),
  recargar: (
    <><path d="M5 10a7.5 7.5 0 0 1 13.2-2.6" /><path d="M18.5 3.5v4.2h-4.2" /><path d="M19 14a7.5 7.5 0 0 1-13.2 2.6" /><path d="M5.5 20.5v-4.2h4.2" /></>
  ),
  probar: (
    <><path d="M9.5 3.5h5" /><path d="M10.5 3.5v5.2L5 18.5A1.6 1.6 0 0 0 6.4 21h11.2a1.6 1.6 0 0 0 1.4-2.5l-5.5-9.8V3.5" /></>
  ),
  salidaStock: (
    <><path d="M4 13v6h16v-6" /><path d="M12 16V4" /><path d="m8 8 4-4 4 4" /></>
  ),
  atencion: (
    <><path d="M12 3.5 21.5 20h-19z" /><path d="M12 10v4.5" /><path d="M12 17.5h.01" /></>
  ),
  copiar: (
    <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" /></>
  ),
  publicar: (
    <><path d="M4 10h3l7-4v12l-7-4H4z" /><path d="M17.5 9a4 4 0 0 1 0 6" /></>
  ),
  precio: (
    <><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1 1 0 0 1 0 1.4l-7.4 7.4a1 1 0 0 1-1.4 0z" /><circle cx="8" cy="8" r="1" /></>
  ),
  gastos: (
    <><rect x="3.5" y="7" width="17" height="12.5" rx="2.5" /><path d="M20.5 11.5h-4a1.8 1.8 0 0 0 0 3.6h4" /><path d="M6 7l9.5-3 1 3" /></>
  ),
  analisis: (
    <><path d="M5 20v-8" /><path d="M12 20V5" /><path d="M19 20v-9" /></>
  ),
  negocio: (
    <><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.5V20h13v-7.5" /><path d="M10 20v-4.5h4V20" /></>
  ),
  usuarios: (
    <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19.5c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2" /><path d="m16.5 15 1.5 1.5 3-3" /></>
  ),
  integraciones: (
    <><path d="M9 3v5" /><path d="M15 3v5" /><path d="M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0z" /><path d="M12 17v4" /></>
  ),
  mensaje: (
    <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 4V16H5.5A1.5 1.5 0 0 1 4 14.5z" /><path d="M8 9h8" /><path d="M8 12h5" /></>
  ),
  categorias: (
    <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>
  ),
  apariencia: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  cuenta: (
    <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.2 18.2c1.2-2.3 3.2-3.4 5.8-3.4s4.6 1.1 5.8 3.4" /></>
  ),
  hecho: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  calendario: (
    <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M8 3v4" /><path d="M16 3v4" /><path d="M3.5 10h17" /></>
  ),
  circulo: <circle cx="12" cy="12" r="8" />,
  estrella: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" />,
  corazon: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" />,
  rombo: <path d="m12 3.5 8.5 8.5-8.5 8.5L3.5 12z" />,
  bandera: <><path d="M6 21V4" /><path d="M6 5h12l-2.5 4 2.5 4H6" /></>,
  etiqueta: <><path d="M4 4h8l8 8-8 8-8-8z" /><circle cx="8.5" cy="8.5" r="1" /></>,
  corona: <path d="M4 18 3.5 8l5 4 3.5-6 3.5 6 5-4L20 18z" />,
  campana: <><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z" /><path d="M10 21h4" /></>,
  billete: (
    <><rect x="3" y="6.5" width="18" height="11" rx="1.5" /><circle cx="12" cy="12" r="2.3" /><path d="M6.5 12h.01" /><path d="M17.5 12h.01" /></>
  ),
  monedas: (
    <><ellipse cx="9.5" cy="8" rx="5.5" ry="2.5" /><path d="M4 8v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V8" /><path d="M15 12.4c.6.1 1.2.1 1.5.1 3 0 4.5-1.1 4.5-2.5V6" /><path d="M4 12v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4" /></>
  ),
  tarjeta: (
    <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18" /><path d="M7 15h4" /></>
  ),
  banco: (
    <><path d="M3.5 9.5 12 4l8.5 5.5z" /><path d="M6 12v5" /><path d="M10 12v5" /><path d="M14 12v5" /><path d="M18 12v5" /><path d="M3.5 20h17" /></>
  ),
  telefono: (
    <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>
  ),
  billetera: (
    <><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6H18a2 2 0 0 1 2 2v1.5" /><path d="M4 7.5v10A2 2 0 0 0 6 19.5h12a2 2 0 0 0 2-2v-8H6a2 2 0 0 1-2-2" /><path d="M16 14.5h.01" /></>
  ),
  codigoQr: (
    <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2.5v2.5H14z" /><path d="M20 14v.01" /><path d="M17 20h3v-3" /></>
  ),
  otro: (
    <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 12h.01" /><path d="M12 12h.01" /><path d="M15.5 12h.01" /></>
  ),
  ajustes: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
}

export default function Icono({ nombre, label }: IconoProps) {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label !== undefined ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
    >
      {TRAZOS[nombre]}
    </svg>
  )
}
