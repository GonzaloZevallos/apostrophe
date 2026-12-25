/**
 * The card for a screen that crashed while drawing: "Something went wrong." and Reload. It takes
 * nothing and needs no router, query or app provider, so it can be drawn wherever the crash is,
 * and it says nothing about the error.
 */

import { useTranslation } from 'react-i18next'
import Boton from './Boton'
import ContentArea from './ContentArea'
import Icono from './Icono'
import { reloadPage } from './reloadPage'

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
      </div>
    </ContentArea>
  )
}
