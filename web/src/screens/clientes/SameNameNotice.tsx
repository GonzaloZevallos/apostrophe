/**
 * The Same-name notice (`docs/product/same-name-notice.md`): who already has the name now in the
 * field. It informs and never refuses a name. The server compares the names; nothing here does.
 */

import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { sameNameQueryOptions, type SameNameMatch } from '../../api/customers'
import AvisoAmbar from '../../components/AvisoAmbar'
import Boton from '../../components/Boton'
import { formatDateShort } from '../../format/dates'

/** The typing pause before a name is asked about. */
const PAUSE_MS = 250

interface SameNameNoticeProps {
  /** The name now in the field. */
  name: string
  /** The Customer being edited, `null` when registering one. */
  customerId: number | null
  /** What a tap on a match does, when the host offers it; without it the rows are plain text. */
  action?: SameNameAction
}

interface SameNameAction {
  kind: 'use' | 'open'
  callback: (match: SameNameMatch) => void
}

export default function SameNameNotice({ name, customerId, action }: SameNameNoticeProps) {
  const { t } = useTranslation()
  // What was last asked about. It starts as the mount props, so a name already there is read at once.
  const [asked, setAsked] = useState({ name, customerId })
  useEffect(() => {
    const timer = window.setTimeout(() => setAsked({ name, customerId }), PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [name, customerId])
  const { data, isError } = useQuery(sameNameQueryOptions(asked.name, asked.customerId))
  // An answer shows only for exactly the name and Customer on screen: it is gone from the first
  // keystroke, not from the end of the pause.
  const current = asked.name === name && asked.customerId === customerId
  const matches = current && !isError && name.trim() !== '' && data !== undefined ? data : []

  return (
    <div role="status" className="same-name-region">
      {matches.length > 0 && (
        <AvisoAmbar attention className="same-name-notice">
          <span className="aviso-ambar__titulo">{t('customers:sameName.title')}</span>
          {matches.map((match) => (
            <MatchRow key={match.id} match={match} action={action} />
          ))}
        </AvisoAmbar>
      )}
    </div>
  )
}

/** One match: the name over its phone and last Sale, and with an action the whole row is one
 * button that ends in its word. `AvisoAmbar`'s body is a `span`, so a row holds no block element. */
function MatchRow({ match, action }: { match: SameNameMatch; action: SameNameAction | undefined }) {
  const { t } = useTranslation()
  const phone = match.phone_display ?? t('customers:sameName.noPhone')
  const lastSale =
    match.last_sale_on === null
      ? t('customers:sameName.noSales')
      : t('customers:sameName.lastSale', { date: formatDateShort(match.last_sale_on) })
  const text = (
    <span className="same-name-notice__text">
      <span className="same-name-notice__name">{match.name}</span>
      <span className="same-name-notice__detail">{t('customers:sameName.detail', { phone, lastSale })}</span>
    </span>
  )
  if (action === undefined) return <span className="same-name-notice__row">{text}</span>

  const values = { name: match.name, phone, lastSale }
  return (
    <Boton
      variant="row"
      ariaLabel={action.kind === 'use' ? t('customers:sameName.useName', values) : t('customers:sameName.openName', values)}
      onClick={() => action.callback(match)}
    >
      <span className="same-name-notice__row">
        {text}
        <span className="same-name-notice__word">{action.kind === 'use' ? t('customers:sameName.use') : t('customers:sameName.open')}</span>
      </span>
    </Boton>
  )
}
