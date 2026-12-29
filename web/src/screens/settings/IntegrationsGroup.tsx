/**
 * Configuración → Integraciones (`ConfiguracionIntegraciones.dc.html`): the Telegram bot's
 * token, the channel chat and the own chat, and Probarlo, the only way they are saved
 * (pinned-catalog.md). Publicar and the pin's status are not here: they are `PinPublish` on
 * the catalog screen, which this group only links to.
 *
 * `accepted` is what the server last accepted, held in state, seeded once from the first
 * answer and reset from Probarlo's answer; `dirty` is measured against it and never against
 * the query cache. The typed token lives only in this component's state: it is in no query
 * key, URL, storage, toast or log, is cleared on a successful Probarlo and kept on a
 * refusal. Probarlo invalidates `keys.pinnedCatalog()`, which also reaches Inicio's notice
 * and the catalog screen's Publicar. Buscar mi chat only fills the own chat field from the
 * bot's messages and saves nothing, so the number it fills is a typed change like any other.
 *
 * The host of the form chooses `actions`: `pinned` puts Probarlo, its error and its notices in
 * the row fixed to the bottom of a phone (`PinnedActions`); `inline` leaves them in the flow.
 */

import { type FormEvent, type KeyboardEvent, useEffect, useId, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError, post } from '../../api/client'
import { invalidateResource, keys } from '../../api/keys'
import {
  readPinnedCatalog,
  type PinnedCatalog,
  type PinnedCatalogSettings,
} from '../../api/pinnedCatalog'
import { PINNED_CATALOG_REFUSAL_OVERRIDES, resolveOverride } from '../../api/refusals'
import AvisoExito, { type SuccessToast } from '../../components/AvisoExito'
import ErrorGenerico from '../../components/ErrorGenerico'
import SinConexion from '../../components/SinConexion'
import Loading from '../../components/Loading'
import SettingsGroup, { type LeaveWording } from './SettingsGroup'
import Boton from '../../components/Boton'
import BotonLink from '../../components/BotonLink'
import PinnedActions from '../../components/PinnedActions'
import MasInfo from '../../components/MasInfo'
import { reportUnexpected } from '../../errorReports/report'
import { CATALOG } from '../../routes'
import {
  CHANNEL_CHAT_HELP,
  LOAD_THE_TOKEN_FIRST,
  OWN_CHAT_INFO,
  PREVIOUS_PIN_NOTICE, SETTINGS_TEXT, GENERIC_REFUSAL_MESSAGE as COPY_GENERIC_REFUSAL_MESSAGE,
} from '../../copy/settings'
import { COMMON_TEXT } from '../../copy/common'
import { INTEGRATIONS_LINK_WORD } from '../../copy/pinnedCatalog'
import { useTranslation } from 'react-i18next'
import { useViewport } from '../../shell/useViewport'
import { refusalText } from '../../i18n/refusalKeys'

const TITLE = INTEGRATIONS_LINK_WORD
const TEST_SENT_TOAST: SuccessToast = SETTINGS_TEXT.testSent
const GENERIC_REFUSAL_MESSAGE = COPY_GENERIC_REFUSAL_MESSAGE

const LEAVE: LeaveWording = {
  question: COMMON_TEXT.discardTheChange,
  detail: COMMON_TEXT.losesWhatYouEntered,
  keepLabel: COMMON_TEXT.noKeepEditing,
  discardLabel: COMMON_TEXT.yesDiscard,
}

interface PinnedCatalogTestResult extends PinnedCatalog {
  previous_pin_left: boolean
}

interface OwnChatFound {
  own_chat: string
}

interface Accepted {
  tokenSavedOn: string | null
  ownChat: string
  channelChat: string
}

function acceptedFrom(answer: PinnedCatalogSettings): Accepted {
  return {
    tokenSavedOn: answer.token_saved_on,
    ownChat: answer.own_chat ?? '',
    channelChat: answer.channel_chat ?? '',
  }
}

function formatDate(iso: string): string {
  const [, month, day] = iso.split('-')
  return `${day}/${month}`
}

interface IntegrationsFormProps {
  initial: PinnedCatalogSettings
  /** Called after a successful Probarlo, the only save. */
  onSaved?: () => void
  /** Called whenever "something typed and not saved" changes. */
  onDirtyChange?: (dirty: boolean) => void
  /** The "Go to the catalog" link: the group shows it, an Onboarding step does not. */
  showCatalogLink: boolean
  /** Settings pins Probarlo's row on a phone; an Onboarding step keeps it in the flow. */
  actions: 'pinned' | 'inline'
}

export function IntegrationsForm({
  initial,
  onSaved,
  onDirtyChange,
  showCatalogLink,
  actions,
}: IntegrationsFormProps) {
  const queryClient = useQueryClient()
  const fieldId = useId()
  const [accepted, setAccepted] = useState<Accepted>(() => acceptedFrom(initial))
  const [tokenChanging, setTokenChanging] = useState(false)
  const [tokenInput, setTokenInput] = useState('')
  const [ownChatInput, setOwnChatInput] = useState(accepted.ownChat)
  const [channelChatInput, setChannelChatInput] = useState(accepted.channelChat)
  const [previousPinLeft, setPreviousPinLeft] = useState(false)

  const [toast, setToast] = useState<SuccessToast | null>(null)
  const { t } = useTranslation()
  const viewport = useViewport()
  // Only over the pinned row: `.aviso-flotante` is fixed at every width.
  const floating = actions === 'pinned' && viewport === 'phone'
  const [testError, setTestError] = useState<string | null>(null)
  const [testOffline, setTestOffline] = useState(false)
  const [testing, setTesting] = useState(false)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (toast === null) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const tokenFieldOpen = tokenChanging || accepted.tokenSavedOn === null
  const dirty =
    tokenInput.trim() !== '' ||
    ownChatInput !== accepted.ownChat ||
    channelChatInput !== accepted.channelChat

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  const tokenDescribedBy =
    testError === null ? `${fieldId}-token-help` : `${fieldId}-token-help ${fieldId}-test-error`
  const typedToken = tokenFieldOpen && tokenInput.trim() !== '' ? tokenInput : null
  const canSearch = typedToken !== null || accepted.tokenSavedOn !== null

  function showRefusal(caught: unknown): void {
    if (caught instanceof ApiError) {
      const refusal = resolveOverride(PINNED_CATALOG_REFUSAL_OVERRIDES, caught.code)
      setTestError(refusal === undefined ? GENERIC_REFUSAL_MESSAGE : refusalText(t, refusal))
    } else if (caught instanceof NetworkError) {
      setTestOffline(true)
    } else {
      setTestError(GENERIC_REFUSAL_MESSAGE)
    }
  }

  async function onSearchOwnChat(): Promise<void> {
    setTestError(null)
    setTestOffline(false)
    setSearching(true)
    try {
      // Reads only: nothing is saved, and a refusal leaves every field as it was.
      const found = await post<OwnChatFound>('/pinned-catalog/own-chat-lookup', {
        token: typedToken,
      })
      setOwnChatInput(found.own_chat)
    } catch (caught) {
      reportUnexpected(caught)
      showRefusal(caught)
    } finally {
      setSearching(false)
    }
  }

  async function onProbarlo(): Promise<void> {
    setTestError(null)
    setTestOffline(false)
    setPreviousPinLeft(false)
    setTesting(true)
    try {
      const result = await post<PinnedCatalogTestResult>('/pinned-catalog/test', {
        token: typedToken,
        own_chat: ownChatInput,
        channel_chat: channelChatInput.trim() === '' ? null : channelChatInput,
      })
      const next = acceptedFrom(result)
      setAccepted(next)
      setOwnChatInput(next.ownChat)
      setChannelChatInput(next.channelChat)
      setTokenChanging(false)
      setTokenInput('')
      setPreviousPinLeft(result.previous_pin_left)
      setToast(TEST_SENT_TOAST)
      onSaved?.()
    } catch (caught) {
      reportUnexpected(caught)
      // A refusal saves nothing and keeps everything typed, the token included.
      showRefusal(caught)
    } finally {
      setTesting(false)
      invalidateResource(queryClient, 'pinnedCatalog')
    }
  }

  // Probarlo is icon + text, so it is not a submit button: the form still submits on Enter
  // from a field, exactly as it did, through the same handler.
  function onFormSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
  }

  function onFormKeyDown(event: KeyboardEvent<HTMLFormElement>): void {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    if (!testing) void onProbarlo()
  }

  const row = (
    <>
      {testError !== null && (
        <span id={`${fieldId}-test-error`} className="campo__error" role="alert">
          {testError}
        </span>
      )}
      {testOffline && <SinConexion />}
      {previousPinLeft && (
        <div className="aviso-ambar" role="status">
          <span className="aviso-ambar__detalle">{PREVIOUS_PIN_NOTICE}</span>
        </div>
      )}

      <Boton icon="probar" disabled={testing} onClick={() => void onProbarlo()}>
        {SETTINGS_TEXT.testIt}
      </Boton>
    </>
  )

  return (
    <>
      {toast !== null && floating && (
        <div className="aviso-flotante">
          <AvisoExito texto={toast} />
        </div>
      )}
      {toast !== null && !floating && <AvisoExito texto={toast} />}

      <form className="formulario" onSubmit={onFormSubmit} onKeyDown={onFormKeyDown}>
        {tokenFieldOpen ? (
          <div className="campo">
            <label className="campo__rotulo" htmlFor={`${fieldId}-token`}>
              {SETTINGS_TEXT.botToken}
            </label>
            <input
              id={`${fieldId}-token`}
              className="campo__input"
              type="password"
              autoComplete="new-password"
              aria-describedby={tokenDescribedBy}
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
            />
            <span id={`${fieldId}-token-help`} className="campo__ayuda">
              {SETTINGS_TEXT.tokenStoredEncrypted}
            </span>
          </div>
        ) : (
          <div className="catalogo__fila">
            <span className="catalogo__fila-texto">
              <span>{SETTINGS_TEXT.botToken}</span>
              <span className="catalogo__fila-detalle">
                {SETTINGS_TEXT.savedOn}{formatDate(accepted.tokenSavedOn as string)}{SETTINGS_TEXT.notShownAgain}
              </span>
            </span>
            <Boton variant="link" onClick={() => setTokenChanging(true)}>
              {COMMON_TEXT.change}
            </Boton>
          </div>
        )}

        <div className="campo">
          <label className="campo__rotulo" htmlFor={`${fieldId}-channel`}>
            {SETTINGS_TEXT.channelChat}
          </label>
          <input
            id={`${fieldId}-channel`}
            className="campo__input"
            type="text"
            autoComplete="off"
            aria-describedby={`${fieldId}-channel-help`}
            value={channelChatInput}
            onChange={(event) => setChannelChatInput(event.target.value)}
          />
          <span id={`${fieldId}-channel-help`} className="campo__ayuda">
            {CHANNEL_CHAT_HELP}
          </span>
        </div>

        <div className="campo">
          <label className="campo__rotulo" htmlFor={`${fieldId}-own`}>
            {SETTINGS_TEXT.yourChat}
          </label>
          <div className="campo__fila">
            <input
              id={`${fieldId}-own`}
              className="campo__input"
              type="text"
              autoComplete="off"
              aria-describedby={`${fieldId}-own-help`}
              value={ownChatInput}
              onChange={(event) => setOwnChatInput(event.target.value)}
            />
            <Boton
              variant="secondary"
              icon="buscar"
              disabled={!canSearch || searching}
              ariaDescribedBy={canSearch ? undefined : `${fieldId}-search-help`}
              onClick={() => void onSearchOwnChat()}
            >
              {SETTINGS_TEXT.findMyChat}
            </Boton>
          </div>
          <div id={`${fieldId}-own-help`}>
            <MasInfo line={OWN_CHAT_INFO.line} more={OWN_CHAT_INFO.more} />
          </div>
          {!canSearch && (
            <span id={`${fieldId}-search-help`} className="campo__ayuda">
              {LOAD_THE_TOKEN_FIRST}
            </span>
          )}
        </div>

        {actions === 'pinned' ? <PinnedActions>{row}</PinnedActions> : row}
      </form>

      {showCatalogLink && (
        <BotonLink to={CATALOG} variant="link">
          {SETTINGS_TEXT.goToCatalog}
        </BotonLink>
      )}
    </>
  )
}

export default function IntegrationsGroup() {
  const [dirty, setDirty] = useState(false)
  const query = useQuery({
    queryKey: keys.pinnedCatalog(),
    queryFn: readPinnedCatalog,
  })

  if (query.data !== undefined) {
    return (
      <SettingsGroup title={TITLE} dirty={dirty} leave={LEAVE}>
        <IntegrationsForm initial={query.data} onDirtyChange={setDirty} showCatalogLink actions="pinned" />
      </SettingsGroup>
    )
  }

  return (
    <SettingsGroup title={TITLE} dirty={false} leave={LEAVE}>
      {query.isPending && <Loading />}
      {query.isError ? query.error instanceof NetworkError ? <SinConexion /> : <ErrorGenerico /> : null}
    </SettingsGroup>
  )
}
