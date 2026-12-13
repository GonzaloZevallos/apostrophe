/**
 * The Reminder control of a phone debtor row (`reminder.md`): one 44 x 44 icon-only slot that is
 * `debtor-row__reminder` and named "Remind {name}" in every state, with one neutral send-message
 * icon. The states differ only by element kind, `disabled` and `aria-busy`, checked in this order:
 * not ready (a read in flight, or the business name or the Money format not here yet), unbuilt
 * (the text cannot be built, so a tap tells the screen and sends nothing), WhatsApp (an `<a>` to
 * `wa.me`), and share (a button that hands the text to the screen's one `share`). The text comes
 * only from `reminderAction`, built from the props it is handed; this reads no query. The phone and the
 * text go nowhere but into the `href` or the `share` call.
 */

import Boton from '../../components/Boton'
import BotonLink from '../../components/BotonLink'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { reminderAction } from '../../reminder/reminderAction'
import type { DebtorRowProps } from './DebtorRow'

type Props = Pick<DebtorRowProps, 'debtor' | 'businessName' | 'moneyFormat' | 'fetching' | 'share' | 'onUnbuilt'> & { name: string }

const SLOT = 'debtor-row__reminder'

export default function ReminderControl({ debtor, name, businessName, moneyFormat, fetching, share, onUnbuilt }: Props) {
  const label = CUSTOMERS_TEXT.remindName(name)

  if (fetching || businessName === undefined || moneyFormat === undefined) {
    return <Boton variant="icon" action="share" ariaLabel={label} className={SLOT} ariaBusy disabled />
  }

  const action = reminderAction({
    customerName: name,
    balance: debtor.balance,
    lines: debtor.still_owing,
    phone: debtor.customer.phone,
    businessName,
    moneyFormat,
  })

  switch (action.kind) {
    case 'unbuilt':
      return <Boton variant="icon" action="share" ariaLabel={label} className={SLOT} onClick={onUnbuilt} />
    case 'whatsapp':
      return <BotonLink variant="icon" action="share" ariaLabel={label} className={SLOT} to={action.href} target="_blank" rel="noopener noreferrer" />
    case 'share':
      return <Boton variant="icon" action="share" ariaLabel={label} className={SLOT} onClick={() => share(action.text)} />
  }
}
