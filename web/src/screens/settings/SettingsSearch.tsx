/**
 * `SettingsSearch`, the field of the Settings search on the phone home, and its results. It is
 * presentational: the state comes from `useSettingsSearch`. The one `<input>` is never unmounted, so
 * the keyboard stays up while search opens and closes. Search opens on a tap or on typing
 * (`onClickCapture`, `onChange`), never on focus. The tap handler is the capture form because the
 * control scan (`controlScan.ts`) reads an `onClick` on an `<input>` as a tap on something that is
 * not a control. While search is open "Cancel" closes it (the same as back); the × clears only the
 * text and puts focus back in the field, found from the click, because no ref is added (plan
 * invariant 1). Every text is a copy key; Cancel is the shared one.
 *
 * While the text is searching, the results are the rows `searchSettingsRows` finds in
 * `shownRowsByGroup(ctx)`, so a hidden or pending row is never listed. A result replaces the search
 * entry with the page (`replace`), so back from the page lands on the groups with search closed.
 *
 * Under the field sits the heading slot, one `<p aria-live="polite">` that is the same node in every
 * state: only its class and text change, and it is never `display: none`. It takes its fixed height
 * only while the text is searching (the idle modifier follows `isSearching`), and it stays empty
 * until `isSettled` (both reads answered or failed), so a count or 'Nothing found' never shows early.
 * Then it says the plural count of the results listed, or 'Nothing found' (the registered empty-state
 * wording, as plain text: no empty-state component, no icon). The count, the list and 'Nothing found'
 * all come from the one `results` array. A failed read ends the wait; it adds no text of its own.
 */

import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import { EMPTY_STATE_KEYS } from '../../copy/emptyStates'
import Icono from '../../components/Icono'
import InAppLink from '../../components/InAppLink'
import { shownRowsByGroup, type SettingsRowContext } from './settingsRows'
import { searchSettingsRows } from './settingsSearch'
import type { SettingsSearchState } from './useSettingsSearch'

interface SettingsSearchProps {
  readonly search: SettingsSearchState
  readonly ctx: SettingsRowContext
  /** Both reads behind `ctx` have answered or failed. */
  readonly isSettled: boolean
}

const ENTERED_FROM_SETTINGS = { enteredFrom: 'settings' }

export default function SettingsSearch({ search, ctx, isSettled }: SettingsSearchProps) {
  const { t } = useTranslation()
  const { isOpen, text, setText, open, close, isSearching } = search
  const results = isSearching ? searchSettingsRows(shownRowsByGroup(ctx), t, text) : []
  const heading = !isSearching || !isSettled
    ? ''
    : results.length > 0
      ? t('settings:search.results', { count: results.length })
      : t(EMPTY_STATE_KEYS.settingsNoMatch)

  return (
    <div>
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
      <p
        aria-live="polite"
        className={`ajustes-inicio__ranura ajustes-inicio__detalle${isSearching ? '' : ' ajustes-inicio__encabezado--reposo'}`}
      >
        {heading}
      </p>
      {results.length === 0 ? null : (
        <ul className="ajustes-inicio__resultados">
          {results.map(({ row, groupLabelKey }) => (
            <li key={row.key}>
              <InAppLink
                to={row.to}
                replace
                state={ENTERED_FROM_SETTINGS}
                className="ajustes__item ajustes-inicio__resultado"
                aria-label={`${t(row.labelKey)}, ${t(groupLabelKey)}`}
              >
                <span className="ajustes-inicio__icono">
                  <Icono nombre={row.icon} />
                </span>
                <span className="ajustes-inicio__textos">
                  <span className="ajustes-inicio__rotulo ajustes-inicio__linea">{t(row.labelKey)}</span>
                  <span className="ajustes-inicio__detalle">{t(groupLabelKey)}</span>
                </span>
                <span className="ajustes-inicio__flecha" aria-hidden="true">
                  <Icono nombre="chevron" />
                </span>
              </InAppLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
