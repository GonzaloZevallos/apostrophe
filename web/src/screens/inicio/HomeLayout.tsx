/**
 * The layout route of Home and Analysis (GH-723, "El encabezado de Home y Analysis"). The body
 * lives in `HomeLayoutView`; this file keeps the one flag of the new phone Today (GH-497) and is
 * the only module that names it: the view and everything under `today/` receive the choice as a
 * prop. It ships `false`, so the phone keeps today's Home until part 10 flips it and deletes the
 * old header.
 */

import HomeLayoutView from './HomeLayoutView'

/** True mounts `TodayPhone`'s tree in place of the phone's Home header and body. */
export const NEW_TODAY_PHONE = false

export default function HomeLayout() {
  return <HomeLayoutView newTodayPhone={NEW_TODAY_PHONE} />
}
