/**
 * The state of the Settings search on the phone home: whether search is open (the history entry's
 * flag, read and written only by `useSettingsSearchEntry`) and the text in the field. The text is
 * cleared during render when search goes from open to closed (Cancel, back, a result's page and
 * back, a reload), by React's "adjust state when a value changes" pattern: no effect and no ref.
 *
 * `focusReturn` counts the closes after which focus goes back to the field. A close counts only when
 * this visit opened search: `openedHere` is written only by the `open` this hook returns (a wrapper
 * around the entry's), so a reload or a return from a result's page, which close search without it,
 * never count. The counter is a number, not a state of the search: open and closed stay the flag.
 *
 * `isSearching` is what swaps the home's card and groups for the results: search is open and the
 * trimmed text is not empty, the same guard `searchSettingsRows` applies to its own text.
 */

import { useState } from 'react'
import { useSettingsSearchEntry } from './useSettingsSearchEntry'

export interface SettingsSearchState {
  readonly isOpen: boolean
  readonly text: string
  readonly setText: (text: string) => void
  readonly open: () => void
  readonly close: () => void
  readonly isSearching: boolean
  /** How many closes of a search opened here have happened; the field acts when it changes. */
  readonly focusReturn: number
}

export function useSettingsSearch(): SettingsSearchState {
  const { isOpen, open: openEntry, close } = useSettingsSearchEntry()
  const [text, setText] = useState('')
  const [wasOpen, setWasOpen] = useState(isOpen)
  const [openedHere, setOpenedHere] = useState(false)
  const [focusReturn, setFocusReturn] = useState(0)

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen)
    if (!isOpen) {
      setText('')
      if (openedHere) {
        setFocusReturn(focusReturn + 1)
        setOpenedHere(false)
      }
    }
  }

  const open = () => {
    setOpenedHere(true)
    openEntry()
  }

  return { isOpen, text, setText, open, close, isSearching: isOpen && text.trim() !== '', focusReturn }
}
