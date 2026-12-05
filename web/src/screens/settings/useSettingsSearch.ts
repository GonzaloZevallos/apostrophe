/**
 * The state of the Settings search on the phone home: whether search is open (the history entry's
 * flag, read and written only by `useSettingsSearchEntry`) and the text in the field. The text is
 * cleared during render when search goes from open to closed (Cancel, back, a result's page and
 * back, a reload), by React's "adjust state when a value changes" pattern: no effect and no ref.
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
}

export function useSettingsSearch(): SettingsSearchState {
  const { isOpen, open, close } = useSettingsSearchEntry()
  const [text, setText] = useState('')
  const [wasOpen, setWasOpen] = useState(isOpen)

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen)
    if (!isOpen) setText('')
  }

  return { isOpen, text, setText, open, close, isSearching: isOpen && text.trim() !== '' }
}
