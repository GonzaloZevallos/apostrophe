/**
 * "Cambiar contraseña", a sheet over `Negocio` (plan, "Negocio"; `accounts.md`),
 * the same `.capa`/`.capa__contenido` layer `Cobro` uses. A wrong current
 * password clears "Contraseña actual" and keeps "Contraseña nueva" — a
 * deliberate exception to "refusals keep what was typed" (PM round 2). A short
 * new password shows the invitation's own too-short text; a lock shows the
 * login brake's own message (`auth:brakeMessage`), both keeping
 * everything typed. Neither a 422 nor a 429 ever sends the user to login: they
 * are handled here, inline, never through `handleUnauthorized`.
 *
 * `account.current_password_wrong` is typed as a `RefusalCode` from
 * `refusals.ts`'s contract-backed set, like `account.password_weak` and
 * `account.login_locked`: a rename on the backend side fails `tsc` here instead
 * of silently falling through. It is checked separately from `OVERRIDES` because
 * its handling clears a different field than the one that held the refusal.
 *
 * No design file exists for this sheet: checked by eye before delivery against
 * `Negocio`'s own comparison (`scripts/design/compare.sh`) with the sheet open
 * — same `.capa`/`.capa__contenido` dim-backdrop bottom sheet `Cobro`'s
 * "Registrar cobro" uses, the same `panel__titulo` heading and `.formulario`/
 * `.campo` field rhythm.
 */

import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, NetworkError, UNKNOWN_CODE } from '../api/client'
import { kindOf, resolveOverride, type RefusalCode } from '../api/refusals'
import Boton from '../components/Boton'
import SinConexion from '../components/SinConexion'
import { reportUnexpected } from '../errorReports/report'
import { changePassword } from '../session'

type CurrentError = 'auth:currentPasswordWrong'
type NewError = 'auth:weakPasswordMessage'
type FormError = NewError | 'auth:brakeMessage' | 'refusals:generic' | 'common:genericError'

const CURRENT_PASSWORD_WRONG_CODE: RefusalCode = 'account.current_password_wrong'

export interface CambiarContrasenaProps {
  onClose: () => void
  onSaved: () => void
}

const OVERRIDES: Partial<Record<RefusalCode, FormError>> = {
  'account.password_weak': 'auth:weakPasswordMessage',
  'account.login_locked': 'auth:brakeMessage',
}

export default function CambiarContrasena({ onClose, onSaved }: CambiarContrasenaProps) {
  const { t } = useTranslation()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [currentError, setCurrentError] = useState<CurrentError | null>(null)
  const [newError, setNewError] = useState<NewError | null>(null)
  const [formError, setFormError] = useState<FormError | null>(null)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setCurrentError(null)
    setNewError(null)
    setFormError(null)
    setOffline(false)
    setSending(true)
    try {
      await changePassword(currentPassword, newPassword)
      onSaved()
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof NetworkError) {
        setOffline(true)
      } else if (caught instanceof ApiError && caught.code === CURRENT_PASSWORD_WRONG_CODE) {
        setCurrentPassword('')
        setCurrentError('auth:currentPasswordWrong')
      } else if (caught instanceof ApiError && caught.code === 'account.password_weak') {
        setNewError('auth:weakPasswordMessage')
      } else if (caught instanceof ApiError) {
        const message = resolveOverride(OVERRIDES, caught.code)
        if (message !== undefined) {
          setFormError(message)
        } else if (caught.code !== UNKNOWN_CODE && kindOf(caught.code) === 'refusal') {
          setFormError('refusals:generic')
        } else {
          setFormError('common:genericError')
        }
      } else {
        setFormError('common:genericError')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="capa" role="presentation">
      <div className="capa__contenido">
        <span className="panel__titulo">{t('common:changePassword')}</span>
        <form className="formulario" onSubmit={(event) => void onSubmit(event)}>
          <label className="campo">
            <span className="campo__rotulo">{t('auth:currentPassword')}</span>
            <input
              className="campo__input"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
            {currentError !== null && (
              <span className="campo__error" role="alert">
                {t(currentError)}
              </span>
            )}
          </label>
          <label className="campo">
            <span className="campo__rotulo">{t('auth:newPassword')}</span>
            <input
              className="campo__input"
              type={reveal ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            {newError !== null && (
              <span className="campo__error" role="alert">
                {t(newError)}
              </span>
            )}
          </label>
          <span className="campo__mostrar">
            <Boton variant="link" onClick={() => setReveal((shown) => !shown)}>
              {reveal ? t('common:hide') : t('common:show')}
            </Boton>
          </span>
          {formError !== null && (
            <span className="campo__error" role="alert">
              {t(formError)}
            </span>
          )}
          {offline && <SinConexion />}
          <Boton textOnly="submit" type="submit" disabled={sending}>
            {t('common:save')}
          </Boton>
          <Boton variant="link" onClick={onClose}>
            {t('common:cancel')}
          </Boton>
        </form>
      </div>
    </div>
  )
}
