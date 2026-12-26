/**
 * The body of the layout route of Home and Analysis (GH-723, "El encabezado de Home y Analysis"):
 * the one header both views share, drawn above whichever body is active, outside every content
 * area so it is there whatever state the view under it is in. It holds no state and reads nothing
 * the session did not load before any screen, so it never waits for the Panel or Analysis data.
 *
 * On the phone the header is the shared `PhoneHeaderRow` with the long date line (today's weekday,
 * day and month, in the screen's language) and the avatar, then the Home | Analysis segment and the
 * screen's one h1, visually hidden: the phone shows no business name, no mark and no visible title. On
 * the computer it is what each screen always drew: on Home the business name above the visible
 * title, on Analysis the title alone. It is a plain div, not a `<header>` (the chrome's own is
 * the only banner the Mobile check looks for) and it scrolls with the page.
 *
 * With `newTodayPhone` (GH-497, behind `HomeLayout`'s constant) the phone's Home draws the new
 * Today instead: the header's first slot is `TodayDateRow` and the body is `TodayGrid`. The header
 * is the same div with the same children in the same places, the switch and the h1 included, so
 * the focus of a tap on the switch survives going between Home and Analysis. Analysis and the
 * computer keep the old tree.
 *
 * Expenses is never wrapped: it is a plain sibling of this route in `router.tsx`.
 */

import { Outlet, useOutletContext } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Me } from '../../api/me'
import HomeViewSwitch from '../../components/HomeViewSwitch'
import PhoneHeaderRow from '../../components/PhoneHeaderRow'
import { formatTodayLong } from '../../format/dates'
import { useLeafScreen } from '../../shell/useLeafScreen'
import { useViewport } from '../../shell/useViewport'
import TodayDateRow from './today/TodayDateRow'
import { TodayGrid } from './today/TodayGrid'

export default function HomeLayoutView({ newTodayPhone }: { newTodayPhone: boolean }) {
  const { t, i18n } = useTranslation()
  const me = useOutletContext<Me>()
  const screen = useLeafScreen()
  const phone = useViewport() === 'phone'
  const today = newTodayPhone && phone && screen.id === 'home'

  const slot = today ? (
    <TodayDateRow today={me.today} />
  ) : phone ? (
    <PhoneHeaderRow text={formatTodayLong(me.today, i18n.language)} look="date" as="span" />
  ) : (
    screen.id === 'home' && <span className="encabezado__negocio">{me.business_name}</span>
  )

  return (
    <>
      <div className={today ? 'today-header' : 'inicio-cabecera'}>
        {slot}
        {phone && <HomeViewSwitch />}
        <h1 className={phone ? 'encabezado__titulo visualmente-oculto' : 'encabezado__titulo'}>{t(screen.titleKey)}</h1>
      </div>
      {today ? <TodayGrid /> : <Outlet context={me} />}
    </>
  )
}
