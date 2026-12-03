/**
 * "Publish catalog" on Products: the button and the one line under it. A leaf: it draws what
 * `usePublishFromProducts` decided and imports nothing from `api/*`. The button is never
 * `disabled` (a tap while it works returns the same promise) and is `aria-busy` while pending.
 */

import { useTranslation } from 'react-i18next'
import { AvisoCuerpo } from '../../components/AvisoAmbar'
import Boton from '../../components/Boton'
import SinConexion from '../../components/SinConexion'
import type { Line } from './usePublishFromProducts'

export interface PublishCatalogProps {
  pending: boolean
  line: Line | null
  onTap: () => void
}

function LineBelow({ line }: { line: Line }) {
  const { t } = useTranslation()
  switch (line.kind) {
    case 'notReady':
      return (
        <p className="aviso-ambar aviso-ambar--atencion" role="status">
          <AvisoCuerpo attention>{t(line.reason)}</AvisoCuerpo>
        </p>
      )
    case 'nothingToOffer':
      return (
        <p className="aviso-ambar aviso-ambar--atencion" role="status">
          <AvisoCuerpo attention>{t('products:publish.nothingToOffer')}</AvisoCuerpo>
        </p>
      )
    case 'refused':
    case 'failed':
      return (
        <span className="campo__error" role="alert">
          {line.text}
        </span>
      )
    case 'offline':
      return <SinConexion />
  }
}

export default function PublishCatalog({ pending, line, onTap }: PublishCatalogProps) {
  const { t } = useTranslation()
  return (
    <>
      <Boton icon="publicar" ariaBusy={pending} onClick={onTap}>
        {pending ? t('products:publish.pending') : t('products:publish.button')}
      </Boton>
      {line !== null && <LineBelow line={line} />}
    </>
  )
}
