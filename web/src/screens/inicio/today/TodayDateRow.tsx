/**
 * The first slot of the new phone Today's header (GH-497, behind the flag in `HomeLayout`): the
 * shared phone header row with the Business day as a date line and the avatar. The day comes in as
 * a prop from `HomeLayoutView`: this module reads no session, no route and no clock. The Home |
 * Analysis switch is not here: the layout draws it after this slot so it keeps its place when the
 * tree changes.
 */

import { useTranslation } from 'react-i18next'
import PhoneHeaderRow from '../../../components/PhoneHeaderRow'
import { formatDateLine } from '../../../format/dates'

export default function TodayDateRow({ today }: { today: string }) {
  const { t } = useTranslation()
  return <PhoneHeaderRow text={formatDateLine(today, t)} look="date" as="span" />
}
