/**
 * `SettingsSearch`, the field of the Settings search on the phone home. It is presentational: the
 * state comes from `useSettingsSearch`. The one `<input>` is never unmounted, so the keyboard stays
 * up while search opens and closes. Search opens on a tap or on typing (`onClick`, `onChange`),
 * never on focus. While search is open "Cancel" closes it (the same as back); the × clears only the
 * text and puts focus back in the field. Every text is a copy key; Cancel is the shared one.
 */

import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Icono from '../../components/Icono'
import type { SettingsSearchState } from './useSettingsSearch'

interface SettingsSearchProps {
  readonly search: SettingsSearchState
}

export default function SettingsSearch({ search }: SettingsSearchProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const { isOpen, text, setText, open, close } = search

  return (
    <div className="ajustes-inicio__busqueda">
      <div className="ajustes-inicio__campo">
        <input
          ref={inputRef}
          className="ajustes-inicio__entrada"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t('settings:search.placeholder')}
          aria-label={t('settings:search.label')}
          value={text}
          onClick={open}
          onChange={(event) => {
            setText(event.target.value)
            open()
          }}
        />
        <span className="ajustes-inicio__lupa" aria-hidden="true">
          <Icono nombre="buscar" />
        </span>
        {text === '' ? null : (
          <button
            type="button"
            className="ajustes-inicio__borrar"
            aria-label={t('settings:search.clear')}
            onClick={() => {
              inputRef.current?.focus()
              setText('')
            }}
          >
            <Icono nombre="cerrar" />
          </button>
        )}
      </div>
      {isOpen ? (
        <button type="button" className="ajustes-inicio__cancelar" onClick={close}>
          {t('common:cancel')}
        </button>
      ) : null}
    </div>
  )
}
