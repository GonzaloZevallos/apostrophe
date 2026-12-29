/**
 * What the flash toast shows for the result of deleting a Sale, apart from `AvisoExito.tsx` for
 * the same reason as `UndoResultToast.tsx`. Each result is one existing element, with no button:
 * a failure's "try again" is right here, where the seller is still in reach of the Sale.
 */

import type { ReactElement } from 'react'
import { GONE_NOTICE } from '../api/refusals'
import AvisoExito from '../components/AvisoExito'
import ErrorGenerico from '../components/ErrorGenerico'
import Notice from '../components/Notice'
import SinConexion from '../components/SinConexion'
import type { SaleDeletionResult } from './flashReducer'

export default function SaleDeletionToast({ result }: { result: SaleDeletionResult }): ReactElement {
  switch (result) {
    case 'deleted':
      return <AvisoExito texto="common:saleDeleted" />
    case 'gone':
      return <Notice kind="notice" refusal={GONE_NOTICE} />
    case 'offline':
      return <SinConexion />
    case 'failed':
      return <ErrorGenerico />
  }
}
