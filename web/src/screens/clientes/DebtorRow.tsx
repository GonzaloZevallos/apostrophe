/**
 * One debtor's row on the phone's "Owed to you" (`reminder.md`): a grid of three sibling targets,
 * never nested, 8 px apart. (i) A link to the Customer card over the avatar, the name, the Customer
 * type (muted plain text, no icon, never a pill: Drawing 1), the age wording in its bucket's tone
 * and the Balance through the money component. (ii) The Reminder control. (iii) The existing
 * Collect button. Everything shown is the server's: `age_days`, `bucket` and `balance` are read,
 * never computed. The row reads no `me` and no debtors; the screen hands those in as props. Only the
 * Customer type is resolved here, like `CustomerTypeLine`, so nothing is fetched while the switch is off.
 */

import { useCustomerTypes } from '../../api/customerTypes'
import { useIsVipCustomers } from '../../api/pricingSettings'
import type { Debtor } from '../../api/payments'
import Avatar from '../../components/Avatar'
import BotonLink from '../../components/BotonLink'
import InAppLink from '../../components/InAppLink'
import { COMMON_TEXT } from '../../copy/common'
import type { MoneyFormat } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import { CUSTOMER, paymentLink, pathTo } from '../../routes'
import { AGE_TONE, ageWording } from './debtorAge'
import ReminderControl from './ReminderControl'

export interface DebtorRowProps {
  debtor: Debtor
  businessName: string | undefined
  moneyFormat: MoneyFormat | undefined
  fetching: boolean
  share: (text: string) => void
  onUnbuilt: () => void
}

export default function DebtorRow({ debtor, businessName, moneyFormat, fetching, share, onUnbuilt }: DebtorRowProps) {
  const money = useMoney()
  const switchOn = useIsVipCustomers()
  const types = useCustomerTypes({ enabled: switchOn }).data
  const typeId = debtor.customer_type_id
  const typeName = switchOn && typeId !== null ? types?.find((item) => item.id === typeId)?.name : undefined
  const { id, name } = debtor.customer

  return (
    <div className="debtor-row">
      <InAppLink to={pathTo(CUSTOMER, { id })} className="debtor-row__card">
        <Avatar name={name} />
        <span className="debtor-row__data">
          <span className="debtor-row__title">
            <span className="debtor-row__name">{name}</span>
            {typeName !== undefined && <span className="debtor-row__type">{typeName}</span>}
          </span>
          <span className={`debtor-row__age debtor-row__age--${AGE_TONE[debtor.bucket]}`}>{ageWording(debtor.age_days)}</span>
        </span>
        <span className="debtor-row__balance cifra-n">{money.money(debtor.balance)}</span>
      </InAppLink>
      <ReminderControl
        debtor={debtor}
        name={name}
        businessName={businessName}
        moneyFormat={moneyFormat}
        fetching={fetching}
        share={share}
        onUnbuilt={onUnbuilt}
      />
      <BotonLink {...paymentLink(id, 'customers')} icon="cobro" ariaLabel={COMMON_TEXT.collectFrom(name)}>
        {COMMON_TEXT.collect}
      </BotonLink>
    </div>
  )
}
