/**
 * The "Negocio" group of Configuración (`ConfiguracionNegocio.dc.html`; `accounts.md`):
 * renaming the business and, with two or more selectable languages, the language.
 *
 * The business comes only from the session: `GET`/`PATCH /business` never take an id
 * (CODING_STANDARDS §9). Saving shows the fixed toast "Saved" (a constant,
 * never built from the response). A rejected name (`account.business_name_invalid`) shows
 * inline and keeps what was typed, dispatched through `refusals.ts`. A dropped network shows
 * "Sin conexión", never the generic retry, which would wrongly blame the server.
 *
 * On a phone Save is pinned (`PinnedActions`), with the errors that belong to no field and the
 * offline notice above it; on a computer they stay where the form draws them.
 *
 * `dirty` is the typed name against `accepted`, taken once from the first answer and reset from
 * the save's answer. It is never compared with the query cache, which the save refetches and a
 * partner's change can move under the form. The Phone country is chosen per number in the
 * customer form (docs/adr/20261111-phone-country-per-number), so there is no setting for it here.
 */

import { type FormEvent, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError, UNKNOWN_CODE, get, patch, put } from '../../api/client'
import { invalidateResource, keys } from '../../api/keys'
import { type LanguageTag, type StoredLanguage, sameLanguage } from '../../api/language'
import { LANGUAGE_NOT_SELECTABLE_MESSAGE, kindOf, resolveOverride, type RefusalCode } from '../../api/refusals'
import AvisoExito from '../../components/AvisoExito'
import Boton from '../../components/Boton'
import PinnedActions from '../../components/PinnedActions'
import { useRevealRefusal } from '../../components/useRevealRefusal'
import { useViewport } from '../../shell/useViewport'
import ErrorGenerico, { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { LANGUAGES } from '../../components/fixedSets'
import SinConexion from '../../components/SinConexion'
import Loading from '../../components/Loading'
import { reportUnexpected } from '../../errorReports/report'
import {
  BUSINESS_NAME_INVALID_MESSAGE,
  GENERIC_REFUSAL_MESSAGE,
  RENAME_SUCCESS,
  SETTINGS_TEXT,
} from '../../copy/settings'
import SettingsGroup from './SettingsGroup'
import { COMMON_TEXT } from '../../copy/common'
import { useTranslation } from 'react-i18next'
import { refusalText, type Refusal } from '../../i18n/refusalKeys'

interface Business {
  name: string
  /** The stored language (never the shown one): what this control marks as current. */
  language: StoredLanguage
  selectable_languages: readonly LanguageTag[]
}

/** What `PUT /business/language` answers. */
interface BusinessLanguage {
  language: StoredLanguage
  selectable_languages: readonly LanguageTag[]
}

const LEAVE = {
  question: SETTINGS_TEXT.discardTheName,
  detail: COMMON_TEXT.losesWhatYouEntered,
  keepLabel: COMMON_TEXT.noKeepEditing,
  discardLabel: COMMON_TEXT.yesDiscard,
}

const LANGUAGE_OVERRIDES: Partial<Record<RefusalCode, Refusal>> = {
  'business.language_not_selectable': LANGUAGE_NOT_SELECTABLE_MESSAGE,
}

const RENAME_OVERRIDES: Partial<Record<RefusalCode, string>> = {
  'account.business_name_invalid': BUSINESS_NAME_INVALID_MESSAGE,
}

export default function BusinessGroup() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: keys.business(),
    queryFn: () => get<Business>('/business'),
  })

  if (isPending || isError) {
    return (
      <SettingsGroup title={COMMON_TEXT.business} dirty={false} leave={LEAVE}>
        {isPending && <Loading />}
        {isError && (error instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />)}
      </SettingsGroup>
    )
  }
  return (
    <BusinessForm
      initialName={data.name}
      language={data.language}
      selectable={data.selectable_languages}
    />
  )
}

interface BusinessFormProps {
  initialName: string
  language: StoredLanguage
  selectable: readonly LanguageTag[]
}

/** The words for a failed save that belongs to no field: a refusal's, or the generic retry. */
function genericMessage(caught: ApiError): string {
  return caught.code !== UNKNOWN_CODE && kindOf(caught.code) === 'refusal'
    ? GENERIC_REFUSAL_MESSAGE
    : ERROR_GENERICO_MENSAJE
}

function BusinessForm({ initialName, language, selectable }: BusinessFormProps) {
  const queryClient = useQueryClient()
  const [accepted, setAccepted] = useState(initialName)
  const [name, setName] = useState(initialName)
  const [nameError, setNameError] = useState<string | null>(null)
  const [genericError, setGenericError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const phone = useViewport() === 'phone'
  const nameErrorRef = useRevealRefusal<HTMLSpanElement>(nameError)

  function onNameChange(value: string): void {
    setName(value)
    setNameError(null)
    setGenericError(null)
    setOffline(false)
    setSaved(false)
  }

  async function onSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setNameError(null)
    setGenericError(null)
    setOffline(false)
    setSaved(false)
    setSaving(true)
    try {
      try {
        const updated = await patch<Business>('/business', { name })
        setAccepted(updated.name)
        setName(updated.name)
        invalidateResource(queryClient, 'business')
      } catch (caught) {
        reportUnexpected(caught)
        if (caught instanceof ApiError) {
          const refusal = resolveOverride(RENAME_OVERRIDES, caught.code)
          if (refusal === undefined) {
            setGenericError(genericMessage(caught))
          } else {
            setNameError(refusal)
          }
          return
        }
        throw caught
      }
      setSaved(true)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setGenericError(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      setSaving(false)
    }
  }

  // Each notice is drawn once; the viewport says where.
  const genericNotice = genericError !== null && (
    <span className="campo__error" role="alert">
      {genericError}
    </span>
  )
  const offlineNotice = offline && <SinConexion />

  return (
    <SettingsGroup
      title={COMMON_TEXT.business}
      dirty={name !== accepted}
      leave={LEAVE}
    >
      {saved && (
        <div className="aviso-flotante">
          <AvisoExito texto={RENAME_SUCCESS} />
        </div>
      )}
      <form className="formulario" onSubmit={onSave}>
        <label className="campo">
          <span className="campo__rotulo">{COMMON_TEXT.businessName}</span>
          <input
            className="campo__input"
            type="text"
            autoComplete="organization"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            required
          />
          {nameError !== null && (
            <span className="campo__error" role="alert" ref={nameErrorRef}>
              {nameError}
            </span>
          )}
          {!phone && genericNotice}
        </label>
        <PinnedActions>
          {phone && genericNotice}
          {phone && offlineNotice}
          <Boton textOnly="submit" type="submit" disabled={saving}>
            {COMMON_TEXT.save}
          </Boton>
        </PinnedActions>
        {!phone && offlineNotice}
      </form>
      {selectable.length > 1 && <LanguageControl language={language} selectable={selectable} />}
    </SettingsGroup>
  )
}

/**
 * The language control: a single-choice group that saves at once, with no Save step. It reads
 * and shows the **stored** language, never the shown one (invariant 8), straight from the
 * `GET /business` answer, so a refusal's reload is what corrects it. A stored language that is
 * off the selectable list is one extra selected segment, first, that cannot be tapped.
 */
function LanguageControl({ language, selectable }: { language: StoredLanguage; selectable: readonly LanguageTag[] }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)

  const known = LANGUAGES.some((option) => sameLanguage(language, option.value))
  const selectableNow = selectable.includes(language)

  async function choose(tag: LanguageTag): Promise<void> {
    if (saving || sameLanguage(language, tag)) {
      return
    }
    setMessage(null)
    setOffline(false)
    setSaving(true)
    try {
      const answered = await put<BusinessLanguage>('/business/language', { language: tag })
      queryClient.setQueryData<Business>(keys.business(), (old) =>
        old === undefined
          ? old
          : { ...old, language: answered.language, selectable_languages: answered.selectable_languages },
      )
      void queryClient.invalidateQueries({ queryKey: keys.me() })
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof NetworkError) {
        setOffline(true)
      } else if (caught instanceof ApiError) {
        const refusal = resolveOverride(LANGUAGE_OVERRIDES, caught.code)
        setMessage(refusal === undefined ? ERROR_GENERICO_MENSAJE : refusalText(t, refusal))
        if (refusal !== undefined) {
          invalidateResource(queryClient, 'business')
        }
      } else {
        setMessage(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ajustes-idioma">
      <span className="rotulo ajustes-tema__rotulo">{SETTINGS_TEXT.language}</span>
      {!known && <span className="campo__ayuda">{SETTINGS_TEXT.currentLanguage(language)}</span>}
      <div className="ajustes-tema" role="radiogroup" aria-label={SETTINGS_TEXT.languageGroupName}>
        {LANGUAGES.filter(
          (option) => selectable.includes(option.value) || (known && sameLanguage(language, option.value)),
        ).map((option) => {
          const checked = sameLanguage(language, option.value)
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={saving || (checked && !selectableNow)}
              className={checked ? 'ajustes-tema__opcion ajustes-tema__opcion--activa' : 'ajustes-tema__opcion'}
              onClick={() => {
                void choose(option.value)
              }}
            >
              {option.label()}
            </button>
          )
        })}
      </div>
      {message !== null && (
        <span className="campo__error" role="alert">
          {message}
        </span>
      )}
      {offline && <SinConexion />}
    </div>
  )
}
