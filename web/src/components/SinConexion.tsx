/**
 * The "Sin conexión" state of `Estados` (`accounts.md`, "Sin red"): fixed copy (a title
 * and one body line), no data of its own. Shown wherever a request fails because the network dropped, or
 * the browser's own `online`/`offline` signal says so (`useOnline`) — never a success
 * toast, never the generic server-error retry.
 *
 * `SinConexionSizer` is the notice as an invisible measure of its own height, for a place that must be
 * as tall as the notice before it appears: the same elements, its words drawn by CSS from `data-sizer`,
 * so it has no text, role or id.
 */

import { useTranslation } from 'react-i18next'
import AvisoAmbar from './AvisoAmbar'

function notice(title: string, detail: string, sizer: boolean) {
  const line = (className: string, words: string) =>
    sizer ? <span className={`${className} text-sizer`} data-sizer={words} /> : <span className={className}>{words}</span>
  return (
    <AvisoAmbar attention role={sizer ? undefined : 'status'}>
      {line('aviso-ambar__titulo', title)}
      {line('aviso-ambar__detalle', detail)}
    </AvisoAmbar>
  )
}

export default function SinConexion() {
  const { t } = useTranslation()
  return notice(t('common:offline'), t('common:offlineDetail'), false)
}

export function SinConexionSizer() {
  const { t } = useTranslation()
  return (
    <div className="text-sizer" aria-hidden="true">
      {notice(t('common:offline'), t('common:offlineDetail'), true)}
    </div>
  )
}
