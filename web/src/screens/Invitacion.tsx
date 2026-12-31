/**
 * `/invitation/:token`: a new-business invitation (`NegocioNuevo`) or a join
 * invitation (`Invitacion`), told apart by `InvitationView.kind` — one route, the
 * backend already tells which (plan, "Session"; `accounts.md`). Opening it always
 * logs out first, through the backend (`session.openInvitation`), so acceptance
 * always starts clean; that includes a user opening their own business's link.
 *
 * Every refusal is dispatched through `refusals.ts` (`kindOf`/`resolveOverride`),
 * never a raw `caught.code === '…'` comparison: a renamed or misspelt code fails
 * `tsc` here, not silently at runtime. An unknown, used or expired invitation
 * (`account.invitation_not_usable`, kind `gone`) shows the fixed "Esta invitación ya
 * no sirve" instead of the generic gone notice — it is not a record someone deleted,
 * it is the invitation itself. A server error (`api/client.ts`'s `'unknown'`
 * sentinel for a body with no recognised `code`, a 500 above all) shows the generic
 * retry on both the lookup and accepting, never a refusal.
 */

import { type FormEvent, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { ApiError, NetworkError, UNKNOWN_CODE } from '../api/client'
import { kindOf, isGone, resolveOverride, type RefusalCode } from '../api/refusals'
import { acceptInvitation, openInvitation, type InvitationView } from '../session'
import AuthPage from '../components/AuthPage'
import Boton from '../components/Boton'
import Loading from '../components/Loading'
import PasswordField from '../components/PasswordField'
import SinConexion from '../components/SinConexion'
import ErrorGenerico from '../components/ErrorGenerico'
import { reportUnexpected } from '../errorReports/report'
import { formatDateShort } from '../format/dates'
import { BUSINESS_NAME_INVALID_MESSAGE } from '../copy/settings'
import { type Label, useLabel } from '../i18n/label'

type AcceptAction = { kind: 'inline'; message: Label } | { kind: 'not_usable' }

const ACCEPT_OVERRIDES: Partial<Record<RefusalCode, AcceptAction>> = {
  'account.invitation_not_usable': { kind: 'not_usable' },
  'account.email_taken': { kind: 'inline', message: { kind: 'key', key: 'auth:emailTaken' } },
  'account.password_weak': { kind: 'inline', message: { kind: 'key', key: 'auth:weakPasswordMessage' } },
  'account.email_invalid': { kind: 'inline', message: { kind: 'key', key: 'auth:enterValidEmail' } },
  // The sentence belongs to Settings and has no locale key yet.
  'account.business_name_invalid': {
    kind: 'inline',
    message: { kind: 'text', text: BUSINESS_NAME_INVALID_MESSAGE },
  },
}

const GENERIC_ERROR: Label = { kind: 'key', key: 'common:genericError' }

type Status = 'loading' | 'not_usable' | 'offline' | 'error' | 'ready'

export default function Invitacion() {
  const { t } = useTranslation()
  const label = useLabel()
  const { token } = useParams<{ token: string }>()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [status, setStatus] = useState<Status>('loading')
  const [view, setView] = useState<InvitationView | null>(null)
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<Label | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (token === undefined) return
    let cancelled = false
    openInvitation({ queryClient }, token)
      .then((looked) => {
        if (cancelled) return
        setView(looked)
        setStatus('ready')
      })
      .catch((caught: unknown) => {
        reportUnexpected(caught)
        if (cancelled) return
        if (caught instanceof ApiError && isGone(caught.code)) {
          setStatus('not_usable')
        } else if (caught instanceof NetworkError) {
          setStatus('offline')
        } else {
          setStatus('error')
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, queryClient])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (token === undefined || view === null) return
    setError(null)
    setSending(true)
    try {
      await acceptInvitation(
        { queryClient, navigate },
        token,
        view.kind === 'new_business'
          ? { email, password, business_name: businessName }
          : { email, password },
        view.kind,
      )
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError) {
        const action = resolveOverride(ACCEPT_OVERRIDES, caught.code)
        if (action?.kind === 'not_usable') {
          setStatus('not_usable')
        } else if (action?.kind === 'inline') {
          setError(action.message)
        } else if (caught.code !== UNKNOWN_CODE && kindOf(caught.code) === 'refusal') {
          setError({ kind: 'key', key: 'refusals:generic' })
        } else {
          setError(GENERIC_ERROR)
        }
      } else if (caught instanceof NetworkError) {
        setStatus('offline')
      } else {
        setError(GENERIC_ERROR)
      }
    } finally {
      setSending(false)
    }
  }

  if (status === 'not_usable') {
    return <AuthPage brand title={t('auth:notUsableTitle')} subtitle={t('auth:notUsableDetail')} />
  }

  if (status === 'offline') {
    return (
      <AuthPage>
        <SinConexion />
      </AuthPage>
    )
  }

  if (status === 'error') {
    return (
      <AuthPage>
        <ErrorGenerico />
      </AuthPage>
    )
  }

  if (status === 'loading' || view === null) {
    return (
      <AuthPage>
        <Loading />
      </AuthPage>
    )
  }

  const isNewBusiness = view.kind === 'new_business'
  const expiry = formatDateShort(view.expires_at.slice(0, 10))

  return (
    <AuthPage
      brand
      titleClass="invitacion__titulo"
      eyebrow={isNewBusiness ? t('auth:validInvitation') : t('auth:youWereInvitedTo')}
      title={isNewBusiness ? t('auth:setUpYourBusiness') : (view.business_name ?? undefined)}
      subtitle={isNewBusiness ? t('auth:nameItAndCreate') : t('auth:createYourUser')}
    >
      <form className="formulario" onSubmit={onSubmit}>
        {isNewBusiness && (
          <label className="campo">
            <span className="campo__rotulo">{t('common:businessName')}</span>
            <input
              className="campo__input"
              type="text"
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              required
            />
          </label>
        )}
        <label className="campo">
          <span className="campo__rotulo">{t('auth:emailAddress')}</span>
          <input
            className="campo__input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <PasswordField label={t('auth:password')} value={password} onChange={setPassword} error={error === null ? null : label(error)} />
        <Boton textOnly="submit" type="submit" disabled={sending}>
          {isNewBusiness
            ? t('auth:createTheBusiness')
            : t('auth:joinBusiness', { business: String(view.business_name) })}
        </Boton>
      </form>
      <div className="pie">
        {t(isNewBusiness ? 'auth:expiryNewBusiness' : 'auth:expiryJoin', { date: expiry })}
      </div>
    </AuthPage>
  )
}
