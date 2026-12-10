/**
 * The first slot of the new phone Today's header (GH-497, behind the flag in `HomeLayout`): the Business
 * day as a date line, the empty inert slot where the drawing keeps "Editar" until the widget
 * engine (issue 327) fills it, and the avatar. The day comes in as a prop from `HomeLayoutView`: this
 * module reads no session, no route and no clock. The Home | Analysis switch is not here: the
 * layout draws it after this slot so it keeps its place when the tree changes.
 */

import SettingsAvatar from '../../../components/SettingsAvatar'
import { formatDateLine } from '../../../format/dates'
import './today.css'

export default function TodayDateRow({ today }: { today: string }) {
  return (
    <div className="today-header__row">
      <span className="today-header__date">{formatDateLine(today)}</span>
      <span className="today-header__slot" aria-hidden="true" />
      <SettingsAvatar />
    </div>
  )
}
