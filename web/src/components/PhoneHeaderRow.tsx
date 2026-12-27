/**
 * The header row of a phone Tab root: the title or date, its actions and the Settings avatar, as
 * direct children of one row, so the avatar sits at the same height and edge on every tab that
 * uses it. The row owns its own layout (`PhoneHeaderRow.css`: the first child takes the free
 * width and is cut with an ellipsis, the rest keep their size), so there is no `className` or
 * `style`, and `actions` are never wrapped. It never asks for the viewport: the caller draws it
 * in its phone branch.
 */

import type { ReactNode, Ref } from 'react'
import SettingsAvatar from './SettingsAvatar'
import './PhoneHeaderRow.css'

interface PhoneHeaderRowProps {
  text: string
  look: 'title' | 'date'
  as: 'h1' | 'span'
  actions?: ReactNode
  /** False where no chrome is drawn (the pane behind a sheet). */
  avatar?: boolean
  /** The row itself, for a caller that measures or scrolls to it. */
  ref?: Ref<HTMLDivElement>
}

const LOOK_CLASS = { title: 'encabezado__titulo', date: 'phone-header-row__date' }

export default function PhoneHeaderRow({ text, look, as: Text, actions, avatar = true, ref }: PhoneHeaderRowProps) {
  return (
    <div className="phone-header-row" ref={ref}>
      <Text className={LOOK_CLASS[look]}>{text}</Text>
      {actions}
      {avatar && <SettingsAvatar />}
    </div>
  )
}
