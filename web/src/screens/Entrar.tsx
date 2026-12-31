/**
 * `Entrar`: email and password sign a person in (plan, "Getting in"; `accounts.md`).
 * The hint under the button is fixed and never counts attempts — the backend does not
 * say how many are left, on purpose — and a lock (`account.login_locked`) shows the
 * brake message in its place, not the usual inline refusal. A wrong email or password
 * answers plain 401 (no `code` of its own), shown inline without naming which one was
 * wrong. Every other refusal is dispatched through `refusals.ts` — never a raw
 * `caught.code === '…'` comparison — so a renamed or misspelt code fails `tsc` here,
 * not silently at runtime. A server error (`api/client.ts`'s `'unknown'` sentinel for
 * a body with no recognised `code`, a 500 above all) shows the generic retry, never a
 * refusal — a refusal would blame what the user typed.
 */

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import ForgotSheet from './ForgotSheet'
import { SheetStackProvider, useSheet } from '../components/useSheetStack'
import { ApiError, NetworkError, UNKNOWN_CODE } from '../api/client'
import { kindOf, resolveOverride, type RefusalCode } from '../api/refusals'
import { login } from '../session'
import { reportUnexpected } from '../errorReports/report'
import SinConexion from '../components/SinConexion'
import AuthPage from '../components/AuthPage'
import Boton from '../components/Boton'
import PasswordField from '../components/PasswordField'

type SignInError = 'auth:wrongEmailOrPassword' | 'refusals:generic' | 'common:genericError'

const LOGIN_OVERRIDES: Partial<Record<RefusalCode, 'locked'>> = {
  'account.login_locked': 'locked',
}

export default function Entrar() {
  return (
    <SheetStackProvider>
      <SignInForm />
    </SheetStackProvider>
  )
}

function SignInForm() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<SignInError | null>(null)
  const [locked, setLocked] = useState(false)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const emailInput = useRef<HTMLInputElement>(null)
  const forgotTrigger = useRef<HTMLSpanElement>(null)
  const forgot = useSheet(1)
  // The focus goes back to the trigger only when the sheet was opened in this mount.
  const openedHere = useRef(false)

  // The keyboard is open when the screen is: the email takes the focus once, at every width.
  useEffect(() => {
    emailInput.current?.focus()
  }, [])

  // Escape closes the sheet, as Close and the system back do.
  const closeForgot = forgot.close
  useEffect(() => {
    if (!forgot.isOpen) return
    function onKeyDown(pressed: KeyboardEvent): void {
      if (pressed.key === 'Escape') closeForgot()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [forgot.isOpen, closeForgot])

  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !forgot.isOpen && openedHere.current) {
      openedHere.current = false
      forgotTrigger.current?.querySelector('button')?.focus()
    }
    wasOpen.current = forgot.isOpen
  }, [forgot.isOpen])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setLocked(false)
    setOffline(false)
    setSending(true)
    try {
      await login({ queryClient, navigate }, email, password)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && caught.status === 401) {
        setError('auth:wrongEmailOrPassword')
      } else if (caught instanceof ApiError && resolveOverride(LOGIN_OVERRIDES, caught.code) === 'locked') {
        setLocked(true)
      } else if (
        caught instanceof ApiError &&
        caught.code !== UNKNOWN_CODE &&
        kindOf(caught.code) === 'refusal'
      ) {
        setError('refusals:generic')
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setError('common:genericError')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <AuthPage brand inert={forgot.isOpen}>
        <p className="subtitulo">{t('auth:tagline')}</p>
        <form className="formulario formulario--entrar" onSubmit={onSubmit}>
          <label className="campo">
            <span className="campo__rotulo">{t('auth:emailAddress')}</span>
            <input
              ref={emailInput}
              className="campo__input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <PasswordField
            label={t('auth:password')}
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={error === null ? null : t(error)}
          />
          <span ref={forgotTrigger} className="auth-page__olvido">
            <Boton
              variant="link"
              onClick={() => {
                openedHere.current = true
                forgot.open()
              }}
            >
              {t('auth:forgotPassword')}
            </Boton>
          </span>
          <Boton textOnly="submit" type="submit" disabled={sending}>
            {t('auth:signIn')}
          </Boton>
          {locked ? (
            <span className="campo__error" role="alert">
              {t('auth:brakeMessage')}
            </span>
          ) : (
            <span className="ayuda-fija">{t('auth:loginHint')}</span>
          )}
          {offline && <SinConexion />}
        </form>
        <div className="pie">{t('auth:inviteOnlyLine')}</div>
      </AuthPage>
      {forgot.isOpen && <ForgotSheet onClose={forgot.close} />}
    </>
  )
}
