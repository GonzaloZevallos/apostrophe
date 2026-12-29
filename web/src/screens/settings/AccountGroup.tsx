/**
 * The "Tu cuenta" group of Configuración (`ConfiguracionCuenta.dc.html`; `accounts.md`):
 * "Cambiar contraseña" (the unchanged `CambiarContrasena` sheet) above "Sign out".
 *
 * Logging out reuses `session.logOut`, the one place every session boundary clears the query
 * cache before navigating, and calls `disarm()` right before that navigation. It does not
 * clear the device's theme choice (`accounts.md`). A failed Sign out shows one notice under the
 * button: "Sin conexión" for a dropped network, the generic retry for anything else but a 401,
 * which shows nothing (`error-records.md`). An unexpected failure sends a Front report.
 */

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ApiError, NetworkError } from '../../api/client'
import AvisoExito from '../../components/AvisoExito'
import Boton from '../../components/Boton'
import ErrorGenerico from '../../components/ErrorGenerico'
import SinConexion from '../../components/SinConexion'
import { reportUnexpected } from '../../errorReports/report'
import { logOut } from '../../session'
import CambiarContrasena from '../CambiarContrasena'
import { PASSWORD_CHANGED_SUCCESS, SETTINGS_TEXT } from '../../copy/settings'
import SettingsGroup from './SettingsGroup'
import { COMMON_TEXT } from '../../copy/common'

const LEAVE = {
  question: SETTINGS_TEXT.discardTheNewPassword,
  detail: COMMON_TEXT.losesWhatYouEntered,
  keepLabel: COMMON_TEXT.noKeepEditing,
  discardLabel: COMMON_TEXT.yesDiscard,
}

export default function AccountGroup() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutFailure, setLogoutFailure] = useState<'offline' | 'error' | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordChanged, setPasswordChanged] = useState(false)

  async function onLogOut(disarm: () => void): Promise<void> {
    setLoggingOut(true)
    setLogoutFailure(null)
    try {
      await logOut({
        queryClient,
        navigate: (path) => {
          disarm()
          void navigate(path)
        },
      })
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof NetworkError) setLogoutFailure('offline')
      else if (!(caught instanceof ApiError && caught.status === 401)) setLogoutFailure('error')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <SettingsGroup title={COMMON_TEXT.yourAccount} dirty={false} leave={LEAVE}>
      {({ disarm }) => (
        <>
          {passwordChanged && (
            <div className="aviso-flotante">
              <AvisoExito texto={PASSWORD_CHANGED_SUCCESS} />
            </div>
          )}
          <Boton variant="secondary" icon="candado" onClick={() => setChangingPassword(true)}>
            {COMMON_TEXT.changePassword}
          </Boton>
          <Boton variant="secondary" icon="salirSesion" onClick={() => void onLogOut(disarm)} disabled={loggingOut}>
            {SETTINGS_TEXT.signOut}
          </Boton>
          {logoutFailure === 'offline' && <SinConexion />}
          {logoutFailure === 'error' && <ErrorGenerico />}
          {changingPassword && (
            <CambiarContrasena
              onClose={() => setChangingPassword(false)}
              onSaved={() => {
                setChangingPassword(false)
                setPasswordChanged(true)
              }}
            />
          )}
        </>
      )}
    </SettingsGroup>
  )
}
