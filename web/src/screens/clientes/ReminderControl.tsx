/**
 * The Reminder control of a phone debtor row (`reminder.md`): one 44 x 44 icon-only slot that is
 * `debtor-row__reminder` and named "Remind {name}" in every state, with one neutral send-message
 * icon. The states differ only by element kind, `disabled` and `aria-busy`, checked in this order:
 * not ready (a read in flight, or the business name or the Money format not here yet), unbuilt
 * (the text cannot be built, so a tap tells the screen and sends nothing), WhatsApp (an `<a>` to
 * `wa.me`), and share (a button that hands the text to the screen's one `share`). The text is built
 * only by `renderReminder`, from the props it is handed; this reads no query. The phone and the
 * text go nowhere but into the `href` or the `share` call.
 */

import Icono from '../../components/Icono'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { renderReminder } from '../../reminder/renderReminder'
import { whatsappLink } from '../../reminder/whatsappLink'
import type { DebtorRowProps } from './DebtorRow'

type Props = Pick<DebtorRowProps, 'debtor' | 'businessName' | 'moneyFormat' | 'fetching' | 'share' | 'onUnbuilt'> & { name: string }

const SLOT = 'debtor-row__reminder'

export default function ReminderControl({ debtor, name, businessName, moneyFormat, fetching, share, onUnbuilt }: Props) {
  const label = CUSTOMERS_TEXT.remindName(name)
  const icon = <Icono nombre="mensaje" />

  if (fetching || businessName === undefined || moneyFormat === undefined) {
    return (
      <button type="button" className={SLOT} aria-label={label} aria-busy="true" disabled>
        {icon}
      </button>
    )
  }

  const textOf = () =>
    renderReminder({ customerName: name, balance: debtor.balance, lines: debtor.still_owing, businessName, moneyFormat })
  const text = textOf()

  if (text === null) {
    return (
      <button type="button" className={SLOT} aria-label={label} onClick={onUnbuilt}>
        {icon}
      </button>
    )
  }

  const href = whatsappLink(debtor.customer.phone, text)
  if (href !== null) {
    return (
      <a className={SLOT} aria-label={label} href={href} target="_blank" rel="noopener noreferrer">
        {icon}
      </a>
    )
  }

  const onShare = () => {
    const built = textOf()
    if (built === null) onUnbuilt()
    else share(built)
  }
  return (
    <button type="button" className={SLOT} aria-label={label} onClick={onShare}>
      {icon}
    </button>
  )
}
