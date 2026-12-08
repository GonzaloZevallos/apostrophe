import { useTranslation } from 'react-i18next'
import { useLoading } from './useLoading'
/**
 * The "Cargando" state of `Estados`: the design's three skeleton shapes — a short
 * bar, a wider bar and two cards side by side — in the surface color, standing
 * where a screen's content will be. It takes no props and shows no text: a figure,
 * a placeholder amount or any word could be read as data (accounts.md, criterion 7).
 * Its name is for a screen reader only. Never `role="status"`: that role belongs to
 * toasts and notices.
 *
 * `compacto` is the opt-in marker for one figure that is waiting (a line's price, the
 * footer's total during a date change): only the short bar, `aria-hidden`, no role and
 * no text, so it never adds a second progressbar. `LoadingAnuncio` is the one visually
 * hidden progressbar a screen announces itself with while those markers are on.
 *
 * The full shape and `LoadingAnuncio` also mark the nearest content area busy while they are drawn
 * (`useLoading`); `compacto` stands for one figure, not for the area, so it does not. A
 * `LoadingAnuncio refresco` announces a refresh of content already shown and does not mark it.
 *
 * `LoadingLista` is a second full-area state of the same family, next to `Loading` and
 * `LoadingAnuncio`, not a variant of `Loading`: three card-shaped rows where a list of cards will
 * stand, named by the caller (`label`), with the same shapes-only rule and the same busy marking.
 */

/** The marker both components below render while something is loading: the one selector the
 * scroll owner (`shell/ScrollSync.tsx`) waits on before it puts a page back at its offset. */
export const LOADING_MARKER = '[role="progressbar"][aria-busy="true"]'

export interface LoadingProps {
  compacto?: boolean
}

export interface LoadingAnuncioProps {
  /** Announce only: do not mark the content area busy. For a refresh over content already shown
   * (a date change that re-fetches prices under `keepPreviousData`), which never marks the area. */
  refresco?: boolean
}

export function LoadingAnuncio({ refresco = false }: LoadingAnuncioProps = {}) {
  const { t } = useTranslation()
  useLoading(!refresco)
  return <div className="cargando__anuncio" role="progressbar" aria-label={t('common:loading')} aria-busy="true" />
}

/**
 * Marks the nearest content area busy while `active`, drawing nothing. For a screen that renders
 * its own `ContentArea`: a hook in the screen would read the owner above it, so the screen puts
 * this inside its area, on its own pending flag.
 */
export function LoadingWhile({ active }: { active: boolean }) {
  useLoading(active)
  return null
}

/**
 * The list-shaped loading state: three card-shaped rows, a progressbar named by `label`, busy, with
 * no value and no text. It marks the nearest content area busy while drawn, like `Loading`, and its
 * element matches `LOADING_MARKER`, so the scroll owner waits on it.
 */
export function LoadingLista({ label }: { label: string }) {
  useLoading(true)
  return (
    <div className="cargando cargando--lista" role="progressbar" aria-label={label} aria-busy="true">
      <span className="cargando__fila" />
      <span className="cargando__fila" />
      <span className="cargando__fila" />
    </div>
  )
}

export default function Loading({ compacto = false }: LoadingProps) {
  const { t } = useTranslation()
  useLoading(!compacto)
  if (compacto) {
    return (
      <span className="cargando cargando--compacto" aria-hidden="true">
        <span className="cargando__barra cargando__barra--corta" />
      </span>
    )
  }
  return (
    <div className="cargando" role="progressbar" aria-label={t('common:loading')} aria-busy="true">
      <span className="cargando__barra cargando__barra--corta" />
      <span className="cargando__barra cargando__barra--ancha" />
      <div className="cargando__tarjetas">
        <span className="cargando__tarjeta" />
        <span className="cargando__tarjeta" />
      </div>
    </div>
  )
}
