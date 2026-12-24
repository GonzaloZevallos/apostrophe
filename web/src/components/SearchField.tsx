/**
 * `SearchField`: the app's shared search field (`docs/product/shared-controls.md`, "Campo de
 * búsqueda"), a filter over what a screen lists. It is controlled: it shows only what `value`
 * says and keeps no text of its own. It filters, it never chooses a value, so it is not a
 * `Selector`. The label is visually hidden and names the input. The prop list is closed, so
 * no screen restyles it.
 *
 * Screens rely on two Enter rules. Enter on Clear clears and no host hears it. In the input a
 * repeated Enter (the key held down) is swallowed: it never reaches `onKeyDown`, an ancestor
 * or a form, since Enter held on Clear moves the focus here and would repeat. The first Enter
 * goes through.
 */

import {
  type FocusEventHandler,
  type KeyboardEventHandler,
  type MouseEventHandler,
  type Ref,
  useCallback,
  useId,
  useRef,
} from 'react'
import { assignRef } from './assignRef'
import Icono from './Icono'

export interface SearchFieldProps {
  label: string
  placeholder?: string
  clearLabel: string
  value: string
  onChange: (value: string) => void
  inputRef?: Ref<HTMLInputElement>
  describedBy?: string
  activeDescendant?: string
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
  onFocus?: FocusEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
  onClickCapture?: MouseEventHandler<HTMLInputElement>
}

export function SearchField({
  label,
  placeholder,
  clearLabel,
  value,
  onChange,
  inputRef,
  describedBy,
  activeDescendant,
  onKeyDown,
  onFocus,
  onBlur,
  onClickCapture,
}: SearchFieldProps) {
  const id = useId()
  const ownRef = useRef<HTMLInputElement | null>(null)
  // Stable while the host's ref is: a new function each render would detach a callback ref.
  const setRefs = useCallback(
    (element: HTMLInputElement | null) => {
      ownRef.current = element
      assignRef(inputRef, element)
    },
    [inputRef],
  )

  function clear() {
    // Focus first and synchronously: the button unmounts once the value is empty.
    ownRef.current?.focus()
    onChange('')
  }

  return (
    <div className="search-field">
      <label className="visualmente-oculto" htmlFor={id}>
        {label}
      </label>
      <input
        ref={setRefs}
        id={id}
        className="search-field__input"
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        inputMode="search"
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        aria-describedby={describedBy}
        aria-activedescendant={activeDescendant}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.repeat) {
            event.preventDefault()
            event.stopPropagation()
            return
          }
          onKeyDown?.(event)
        }}
        onFocus={onFocus}
        onBlur={onBlur}
        onClickCapture={onClickCapture}
      />
      <span className="search-field__icon" aria-hidden="true">
        <Icono nombre="buscar" />
      </span>
      {value !== '' && (
        <button
          type="button"
          className="search-field__clear"
          aria-label={clearLabel}
          // A press would take the focus, and with it the phone's keyboard.
          onMouseDown={(event) => {
            event.preventDefault()
          }}
          // Enter still clicks the button, so it clears, but no host hears it. Never
          // `preventDefault` here: that would cancel the click.
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.stopPropagation()
          }}
          onClick={clear}
        >
          <Icono nombre="cerrar" />
        </button>
      )}
    </div>
  )
}
