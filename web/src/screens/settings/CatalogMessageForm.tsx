/**
 * The catalog message form (`ConfiguracionMensaje.dc.html`,
 * `ConfiguracionMensajeCompu.dc.html`; `catalog.md`): the Catalog language choice
 * (`catalog-language.md`) and two multi-line fields, header and footer, up to 500
 * characters each (the backend counts; the inputs carry no `maxLength`), blank allowed. It is
 * the body of the "Mensaje del catálogo" group and of the Onboarding's catalog step; its host
 * draws the frame and the leave guard, and says with `showsLanguage` whether the choice is
 * drawn. A host that hides it sends no language, so the stored one stays as it was.
 *
 * Success shows the fixed toast "Catalog saved" and calls `onSaved`. A refusal shows
 * inline under its field and keeps what was typed; a dropped network shows "Sin conexión",
 * never the generic retry.
 *
 * The host chooses `actions`: `pinned` puts the submit, the generic error and "Sin conexión" in
 * the row fixed to the bottom of a phone (`PinnedActions`); `inline` leaves them in the flow.
 *
 * `onDirtyChange` reports the language and both fields against `accepted`: what the server last accepted,
 * taken once from the first read and reset from the PUT answer. It is never compared with the
 * query cache, which a save rewrites and a partner's edit can move under the form.
 *
 * The read shares the catalog screen's frozen query (`gcTime: 0`, `staleTime: Infinity`), so a
 * save's own answer replaces that key's data and nothing refetches behind the seller's back.
 */

import { type FormEvent, useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  catalogQueryOptions,
  writeCatalog,
  type Catalog,
  type CatalogLanguageChoice,
} from '../../api/catalog'
import { ApiError, NetworkError, UNKNOWN_CODE, put } from '../../api/client'
import { kindOf, resolveOverride, type RefusalCode } from '../../api/refusals'
import AvisoExito from '../../components/AvisoExito'
import Boton from '../../components/Boton'
import { CATALOG_LANGUAGES } from '../../components/fixedSets'
import PinnedActions from '../../components/PinnedActions'
import SegmentedChoice from '../../components/SegmentedChoice'
import ErrorGenerico, { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import SinConexion from '../../components/SinConexion'
import { useRevealRefusal } from '../../components/useRevealRefusal'
import Loading from '../../components/Loading'
import { reportUnexpected } from '../../errorReports/report'
import {
  CATALOG_SAVED,
  FOOTER_TOO_LONG_MESSAGE,
  GENERIC_REFUSAL_MESSAGE,
  HEADER_TOO_LONG_MESSAGE, SETTINGS_TEXT,
} from '../../copy/settings'

const SUBMIT_LABEL = SETTINGS_TEXT.saveTheMessage

interface MessageValues {
  header: string
  footer: string
  language: CatalogLanguageChoice
}

function valuesOf(view: Catalog): MessageValues {
  return { header: view.header, footer: view.footer, language: view.catalog_language }
}

type Field = 'header' | 'footer'

const OVERRIDES: Record<Field, Partial<Record<RefusalCode, string>>> = {
  header: { 'catalog.header_too_long': HEADER_TOO_LONG_MESSAGE },
  footer: { 'catalog.footer_too_long': FOOTER_TOO_LONG_MESSAGE },
}

export interface CatalogMessageFormProps {
  onSaved?: () => void
  onDirtyChange: (dirty: boolean) => void
  /** The submit's word; the Onboarding's step 3 says "Guardar". */
  submitLabel?: string
  /** Settings pins the submit's row on a phone; the Onboarding's step keeps it in the flow. */
  actions: 'pinned' | 'inline'
  /** Settings draws the Catalog language choice; the Onboarding's step neither draws nor sends it. */
  showsLanguage: boolean
}

export default function CatalogMessageForm({
  onSaved,
  onDirtyChange,
  submitLabel,
  actions,
  showsLanguage,
}: CatalogMessageFormProps) {
  const { data, isPending, isError, error } = useQuery(catalogQueryOptions())

  if (isPending) return <Loading />
  if (isError) return error instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />
  return (
    <MessageForm
      initial={valuesOf(data)}
      onSaved={onSaved}
      onDirtyChange={onDirtyChange}
      submitLabel={submitLabel}
      actions={actions}
      showsLanguage={showsLanguage}
    />
  )
}

interface MessageFormProps extends CatalogMessageFormProps {
  initial: MessageValues
}

function MessageForm({
  initial,
  onSaved,
  onDirtyChange,
  submitLabel = SUBMIT_LABEL,
  actions,
  showsLanguage,
}: MessageFormProps) {
  const queryClient = useQueryClient()
  const [accepted, setAccepted] = useState(initial)
  const [header, setHeader] = useState(initial.header)
  const [footer, setFooter] = useState(initial.footer)
  const [language, setLanguage] = useState(initial.language)
  const [fieldError, setFieldError] = useState<{ field: Field; message: string } | null>(null)
  const [genericError, setGenericError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  // The object, not its message: a footer refusal after a header one is a new one.
  const refusalRef = useRevealRefusal<HTMLSpanElement>(fieldError, actions === 'pinned')

  const dirty =
    header !== accepted.header || footer !== accepted.footer || language !== accepted.language
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  function clearFeedback(): void {
    setFieldError(null)
    setGenericError(null)
    setOffline(false)
    setSaved(false)
  }

  function refuse(code: string): void {
    for (const field of ['header', 'footer'] as const) {
      const message = resolveOverride(OVERRIDES[field], code)
      if (message !== undefined) {
        setFieldError({ field, message })
        return
      }
    }
    setGenericError(
      code !== UNKNOWN_CODE && kindOf(code) === 'refusal'
        ? GENERIC_REFUSAL_MESSAGE
        : ERROR_GENERICO_MENSAJE,
    )
  }

  async function onSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    clearFeedback()
    setSaving(true)
    try {
      const body = showsLanguage ? { header, footer, catalog_language: language } : { header, footer }
      const view = await put<Catalog>('/catalog/header-footer', body)
      writeCatalog(queryClient, view)
      const answered = valuesOf(view)
      setAccepted(answered)
      setHeader(answered.header)
      setFooter(answered.footer)
      setLanguage(answered.language)
      setSaved(true)
      onSaved?.()
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof NetworkError) setOffline(true)
      else if (caught instanceof ApiError) refuse(caught.code)
      else setGenericError(ERROR_GENERICO_MENSAJE)
    } finally {
      setSaving(false)
    }
  }

  const row = (
    <>
      {genericError !== null && (
        <span className="campo__error" role="alert">
          {genericError}
        </span>
      )}
      {offline && <SinConexion />}
      <Boton textOnly="submit" type="submit" disabled={saving}>
        {submitLabel}
      </Boton>
    </>
  )

  return (
    <>
      {saved && (
        <div className="aviso-flotante">
          <AvisoExito texto={CATALOG_SAVED} />
        </div>
      )}
      <form className="formulario" onSubmit={onSave}>
        {showsLanguage && (
          <div className="campo campo--segmented">
            <span className="campo__rotulo">{SETTINGS_TEXT.catalogLanguage}</span>
            <SegmentedChoice
              options={CATALOG_LANGUAGES}
              value={language}
              ariaLabel={SETTINGS_TEXT.catalogLanguage}
              onChange={(value) => {
                setLanguage(value)
                clearFeedback()
              }}
            />
          </div>
        )}
        <div className="campo">
          <label className="campo__rotulo" htmlFor="catalog-header">
            {SETTINGS_TEXT.header}
          </label>
          <textarea
            id="catalog-header"
            className="campo__input"
            autoComplete="off"
            aria-describedby={fieldError?.field === 'header' ? 'catalog-header-error' : undefined}
            value={header}
            onChange={(event) => {
              setHeader(event.target.value)
              clearFeedback()
            }}
          />
          {fieldError?.field === 'header' && (
            <span ref={refusalRef} id="catalog-header-error" className="campo__error" role="alert">
              {fieldError.message}
            </span>
          )}
        </div>
        <div className="campo">
          <label className="campo__rotulo" htmlFor="catalog-footer">
            {SETTINGS_TEXT.footer}
          </label>
          <textarea
            id="catalog-footer"
            className="campo__input"
            autoComplete="off"
            aria-describedby={fieldError?.field === 'footer' ? 'catalog-footer-error' : undefined}
            value={footer}
            onChange={(event) => {
              setFooter(event.target.value)
              clearFeedback()
            }}
          />
          {fieldError?.field === 'footer' && (
            <span ref={refusalRef} id="catalog-footer-error" className="campo__error" role="alert">
              {fieldError.message}
            </span>
          )}
        </div>
        {actions === 'pinned' ? <PinnedActions>{row}</PinnedActions> : row}
      </form>
    </>
  )
}
