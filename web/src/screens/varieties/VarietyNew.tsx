/**
 * `VarietyNew` (`VariedadNueva.dc.html`, frame 1): adds a variety (`POST /api/products`) on its
 * own route, `/varieties/new`, a form: "Cerrar" and a save go back by history, or to the list
 * when there is no history (a direct link); a save arms "Variedad guardada" for the screen
 * history returns to; leaving with a name typed asks first. Refusals show under the name and
 * keep what was typed. On a computer the CSS draws it as the design's modal over the panes; on a
 * phone it is a `Sheet` (ADR-0062), over Varieties on a direct address (`VarietiesLayout` draws it).
 */

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import LeaveConfirm from '../../components/LeaveConfirm'
import Sheet from '../../components/Sheet'
import { useLeaveGuard } from '../../components/useLeaveGuard'
import { useFlash } from '../../flash/useFlash'
import { VARIETIES } from '../../routes'
import { useViewport } from '../../shell/useViewport'
import { VARIETY_SAVED } from '../Variedades'
import Boton from '../../components/Boton'
import VarietyNameForm from './VarietyNameForm'
import { VARIETIES_TEXT } from '../../copy/varieties'
import { COMMON_TEXT } from '../../copy/common'

export default function VarietyNew() {
  const navigate = useNavigate()
  const location = useLocation()
  const flash = useFlash()
  const computer = useViewport() === 'computer'
  const { t } = useTranslation()
  const [dirty, setDirty] = useState(false)
  const { blocker, disarm } = useLeaveGuard(dirty)

  function leave(): void {
    if (location.key === 'default') void navigate(VARIETIES, { replace: true })
    else void navigate(-1)
  }

  function onSaved(): void {
    disarm()
    flash.armAfterLeaving(VARIETY_SAVED)
    leave()
  }

  return (
    <Sheet
      computer={computer}
      computerClass="pantalla variedad-nueva"
      computerDialog={false}
      label={COMMON_TEXT.newVariety}
      touched={dirty}
      onClose={leave}
      aside={
        blocker.state === 'blocked' && (
          <LeaveConfirm
            blocker={blocker}
            question={VARIETIES_TEXT.descartasLaVariedad}
            detail={t('onboarding:discardDetail')}
            keepLabel={COMMON_TEXT.noKeepTyping}
            discardLabel={COMMON_TEXT.yesDiscard}
          />
        )
      }
    >
      <div className="gasto-form">
        <div className="gasto-form__cabecera">
          <span className="gasto-form__titulo">{COMMON_TEXT.newVariety}</span>
          <span className="gasto-form__cerrar">
            <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={leave} />
          </span>
        </div>
        <VarietyNameForm sheet onSaved={onSaved} onDirtyChange={setDirty} />
      </div>
    </Sheet>
  )
}
