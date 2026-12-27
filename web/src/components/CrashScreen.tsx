/**
 * The card for a screen that crashed while drawing: "Something went wrong." and Reload, with Go
 * to Home below it at every address but Home and the public pages (`offersGoToHome`). It takes
 * nothing and needs no router, query or app provider, so it can be drawn wherever the crash is,
 * and it says nothing about the error. Both actions are full document loads.
 */

import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { HOME, offersGoToHome } from '../routes'
import Boton from './Boton'
import { botonVisual } from './botonVisual'
import ContentArea from './ContentArea'
import Icono, { type NombreIcono } from './Icono'
import { reloadPage } from './reloadPage'

interface ButtonAnchorProps {
  href: typeof HOME
  variant: 'secondary'
  icon: NombreIcono
  children: ReactNode
}

/** `Boton`'s look on a plain `<a>`, for an action that must be a full document load (ADR-0037). */
function ButtonAnchor({ href, variant, icon, children }: ButtonAnchorProps) {
  const { className, ariaLabel, content } = botonVisual({ variant, icon, children })
  return (
    <a href={href} className={className} aria-label={ariaLabel}>
      {content}
    </a>
  )
}

export default function CrashScreen() {
  const { t } = useTranslation()
  return (
    <ContentArea as="main" className="pantalla crash-screen">
      <div className="cuerpo">
        <div className="estado-vacio">
          <Icono nombre="atencion" />
          <span className="estado-vacio__titulo" role="alert">
            {t('common:somethingWentWrong')}
          </span>
          <Boton variant="primary" icon="recargar" onClick={() => reloadPage()}>
            {t('common:reload')}
          </Boton>
        </div>
        {offersGoToHome(window.location.pathname) && (
          <ButtonAnchor href={HOME} variant="secondary" icon="inicio">
            {t('common:goToHome')}
          </ButtonAnchor>
        )}
      </div>
    </ContentArea>
  )
}
