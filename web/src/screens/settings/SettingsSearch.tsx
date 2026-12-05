/**
 * `SettingsSearch`, the field of the Settings search on the phone home. It is presentational: the
 * state comes from `useSettingsSearch`. The one `<input>` is never unmounted, so the keyboard stays
 * up while search opens and closes. Search opens on a tap or on typing (`onClickCapture`, `onChange`),
 * never on focus. The tap handler is the capture form because the control scan (`controlScan.ts`)
 * reads an `onClick` on an `<input>` as a tap on something that is not a control. While search is
 * open "Cancel" closes it (the same as back); the × clears only the text and puts focus back in
 * the field, found from the click, because no ref is added (plan invariant 1). Every text is a copy key; Cancel is the shared one.
 */

import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import Icono from '../../components/Icono'
import type { SettingsSearchState } from './useSettingsSearch'

interface SettingsSearchProps {
  readonly search: SettingsSearchState
}

export default function SettingsSearch({ search }: SettingsSearchProps) {
  const { t } = useTranslation()
  const { isOpen, text, setText, open, close } = search

  return (
    <div className="ajustes-inicio__busqueda">
      <div className="ajustes-inicio__campo">
        <input
          className="ajustes-inicio__entrada"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t('settings:search.placeholder')}
          aria-label={t('settings:search.label')}
          value={text}
          onClickCapture={open}
          onChange={(event) => {
            setText(event.target.value)
            open()
          }}
        />
        <span className="ajustes-inicio__lupa" aria-hidden="true">
          <Icono nombre="buscar" />
        </span>
        {text === '' ? null : (
          <span className="ajustes-inicio__borrar">
            <Boton
              variant="icon"
              action="close"
              ariaLabel={t('settings:search.clear')}
              onMouseDown={(event) => {
                event.preventDefault()
              }}
              onClick={(event) => {
                event.currentTarget.closest('div')?.querySelector('input')?.focus()
                setText('')
              }}
            />
          </span>
        )}
      </div>
      {isOpen ? (
        <span className="ajustes-inicio__cancelar">
          <Boton variant="link" onClick={close}>
            {t('common:cancel')}
          </Boton>
        </span>
      ) : null}
    </div>
  )
}
