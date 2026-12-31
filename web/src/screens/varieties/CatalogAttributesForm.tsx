/**
 * `CatalogAttributesForm`: edits how one variety shows in the catalog (`PUT
 * /catalog/products/{product_id}`: shown or not, emoji, % índica, aroma/sabor and the Product
 * description), opened over its page. It is the only place these attributes are edited. Like `RenameForm` it knows
 * nothing of the router: its host supplies the exits and learns whether something was
 * typed. Each refusal shows under its own field (`fieldOfRefusal`) and keeps everything
 * typed. Only the shape of the % índica text is checked here (whole digits, so it can be
 * the integer the API takes); its 0 to 100 range, the emoji and the aroma length are the
 * domain's rules, answered by the server.
 */

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { CatalogVariety } from '../../api/catalog'
import { ApiError, NetworkError, UNKNOWN_CODE, put } from '../../api/client'
import { invalidateResource } from '../../api/keys'
import { isGone, kindOf } from '../../api/refusals'
import type { SuccessToast } from '../../components/AvisoExito'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import SinConexion from '../../components/SinConexion'
import { reportUnexpected } from '../../errorReports/report'
import { GENERIC_REFUSAL_MESSAGE } from '../Variedades'
import { INDICA_SHARE_INVALID_MESSAGE, fieldOfRefusal, type CatalogField } from './catalogFormErrors'
import Boton from '../../components/Boton'
import { SheetActions } from '../../components/Sheet'
import { useRevealRefusal } from '../../components/useRevealRefusal'
import { movePageTo } from '../../shell/pageScrollRequest'
import { currentViewport } from '../../shell/useViewport'
import { VARIETIES_TEXT } from '../../copy/varieties'
import { COMMON_TEXT } from '../../copy/common'
import { CATALOG_SAVED } from '../../copy/settings'

export const CATALOG_ATTRIBUTES_SAVED: SuccessToast = CATALOG_SAVED

export interface CatalogAttributesFormProps {
  row: Pick<CatalogVariety, 'product_id' | 'shown' | 'emoji' | 'indica_share' | 'aroma' | 'description'>
  onDone: (saved: SuccessToast) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onGone: () => void
}

interface Typed {
  shown: boolean
  emoji: string
  indica: string
  aroma: string
  description: string
}

function typedFrom(row: CatalogAttributesFormProps['row']): Typed {
  return {
    shown: row.shown,
    emoji: row.emoji ?? '',
    indica: row.indica_share === null ? '' : String(row.indica_share),
    aroma: row.aroma ?? '',
    description: row.description ?? '',
  }
}

function nullIfEmpty(text: string): string | null {
  return text.trim() === '' ? null : text
}

export default function CatalogAttributesForm({ row, onDone, onCancel, onDirtyChange, onGone }: CatalogAttributesFormProps) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const saved = typedFrom(row)
  const [typed, setTyped] = useState<Typed>(saved)
  const [fieldError, setFieldError] = useState<{ field: CatalogField; message: string } | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)
  // Only the description's: it is the last field, where the pinned button can cover its refusal.
  const descriptionRefusal = fieldError?.field === 'description' ? fieldError : null
  const refusalRef = useRevealRefusal<HTMLSpanElement>(descriptionRefusal)

  // On a computer the form is drawn near the top of the page, away from the icon that opens it:
  // it is brought into view, and closing it gives the seller their place back.
  const panel = useRef<HTMLDivElement>(null)
  // Read while rendering: once the form is in the document the browser has already shifted the page.
  const [placeBefore] = useState(() => window.scrollY)
  // Not a layout effect: the return is asked for after `ScrollSync` has seen the history change,
  // which drops whatever was asked for before it.
  useEffect(() => {
    const form = panel.current
    if (form === null || currentViewport() !== 'computer') return
    const { pathname } = window.location
    form.scrollIntoView?.({ block: 'nearest' })
    return () => {
      // Still in the document is React's development re-run of the effect, not a close. On another
      // screen the scroll is `ScrollSync`'s alone.
      if (!form.isConnected && window.location.pathname === pathname) movePageTo(placeBefore)
    }
  }, [placeBefore])

  const dirty =
    typed.shown !== saved.shown ||
    typed.emoji !== saved.emoji ||
    typed.indica !== saved.indica ||
    typed.aroma !== saved.aroma ||
    typed.description !== saved.description
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  function errorUnder(field: CatalogField) {
    return fieldError !== null && fieldError.field === field ? (
      <span className="campo__error" role="alert">
        {fieldError.message}
      </span>
    ) : null
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setFieldError(null)
    setGeneralError(null)
    setOffline(false)
    const indica = typed.indica.trim()
    if (indica !== '' && !/^\d+$/.test(indica)) {
      setFieldError({ field: 'indica_share', message: INDICA_SHARE_INVALID_MESSAGE })
      return
    }
    setSending(true)
    try {
      await put(`/catalog/products/${row.product_id}`, {
        shown: typed.shown,
        emoji: nullIfEmpty(typed.emoji)?.trim() ?? null,
        indica_share: indica === '' ? null : Number(indica),
        aroma: nullIfEmpty(typed.aroma),
        // As typed: the server alone normalizes it, judges its length and reads blank as none.
        description: typed.description,
      })
      invalidateResource(queryClient, 'catalog')
      onDone(CATALOG_ATTRIBUTES_SAVED)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && isGone(caught.code)) {
        invalidateResource(queryClient, 'catalog')
        onGone()
      } else if (caught instanceof ApiError) {
        const field = fieldOfRefusal(caught.code)
        if (field !== null) setFieldError(field)
        else if (caught.code !== UNKNOWN_CODE && kindOf(caught.code) === 'refusal') setGeneralError(GENERIC_REFUSAL_MESSAGE)
        else setGeneralError(ERROR_GENERICO_MENSAJE)
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setGeneralError(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="gasto-form" ref={panel}>
      <div className="gasto-form__cabecera">
        <span className="gasto-form__titulo">{VARIETIES_TEXT.enElCatalogo}</span>
        <span className="gasto-form__cerrar">
          <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={onCancel} />
        </span>
      </div>
      <form className="formulario atributos-catalogo__formulario" onSubmit={onSubmit}>
        <div className="seccion-variedad__fila">
          <span className="campo__rotulo">{VARIETIES_TEXT.mostrarEnElCatalogo}</span>
          <button
            type="button"
            role="switch"
            aria-checked={typed.shown}
            aria-label={VARIETIES_TEXT.mostrarEnElCatalogo}
            className="interruptor"
            onClick={() => setTyped({ ...typed, shown: !typed.shown })}
          >
            <span className="interruptor__perilla" aria-hidden="true" />
          </button>
        </div>
        <label className="campo">
          <span className="campo__rotulo">{VARIETIES_TEXT.emoji}</span>
          <input
            className="campo__input"
            type="text"
            value={typed.emoji}
            onChange={(event) => setTyped({ ...typed, emoji: event.target.value })}
          />
          {errorUnder('emoji')}
        </label>
        <label className="campo">
          <span className="campo__rotulo">{VARIETIES_TEXT.indica}</span>
          <input
            className="campo__input"
            type="text"
            inputMode="numeric"
            value={typed.indica}
            onChange={(event) => setTyped({ ...typed, indica: event.target.value })}
          />
          {errorUnder('indica_share')}
        </label>
        <label className="campo">
          <span className="campo__rotulo">{VARIETIES_TEXT.aromaSabor}</span>
          <input
            className="campo__input"
            type="text"
            value={typed.aroma}
            onChange={(event) => setTyped({ ...typed, aroma: event.target.value })}
          />
          {errorUnder('aroma')}
        </label>
        <div className="campo">
          <label className="campo__rotulo" htmlFor="catalog-description">
            {t('products:catalog.description')}
          </label>
          <textarea
            id="catalog-description"
            className="campo__input"
            autoComplete="off"
            aria-describedby={descriptionRefusal !== null ? 'catalog-description-error' : undefined}
            value={typed.description}
            onChange={(event) => {
              setTyped({ ...typed, description: event.target.value })
              setFieldError((current) => (current?.field === 'description' ? null : current))
            }}
          />
          {descriptionRefusal !== null && (
            <span
              ref={refusalRef}
              id="catalog-description-error"
              className="campo__error campo__error--above-actions"
              role="alert"
            >
              {descriptionRefusal.message}
            </span>
          )}
        </div>
        <SheetActions>
          {generalError !== null && (
            <span className="campo__error" role="alert">
              {generalError}
            </span>
          )}
          {offline && <SinConexion />}
          <Boton textOnly="submit" type="submit" disabled={sending}>
            {VARIETIES_TEXT.guardaElCatalogo}
          </Boton>
        </SheetActions>
      </form>
    </div>
  )
}
