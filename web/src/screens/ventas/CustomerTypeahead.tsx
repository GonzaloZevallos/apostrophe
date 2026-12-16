/**
 * The computer register's Customer typeahead (`docs/product/sale-in-progress.md`): a combobox that
 * chooses the Customer of the Sale in progress. Not mounted by any route until the part that mounts it
 * (`architecture/customerTypeaheadUnrouted.test.ts` guards it).
 *
 * - The Customers are read (`GET /api/customers`) only when the field gains focus from outside this
 *   component: mounting, typing and choosing never read. The popup keeps showing the rows a
 *   re-read is replacing, and a failed re-read over rows changes nothing; a failed read with no rows
 *   shows the notice with Try again.
 * - Window-focus guard: leaving the window and coming back adds no read. `armed` starts true; a blur sets
 *   it with `armedAfterBlur` and a focus re-arms it and reads when `focusReads` says so. This departs from
 *   "armed = document.hasFocus() on blur" on purpose: jsdom clears the focused element before `blur`, so
 *   `hasFocus()` is false during every blur there, and a blur toward an element must stay armed. Known
 *   limit: re-arming relies on the browser restoring the focus to the field when the window gets it back.
 * - Matching, recent resolution, rows, view, options, prefill and highlight come only from
 *   `sales/customerSearch.ts` and `sales/customerTypeahead.ts`; this file filters and orders nothing.
 * - The options are `li role=option` clicked with the mouse. The keyboard (arrows, Enter, Escape,
 *   `aria-activedescendant`) is a later part.
 */

import { useQuery } from '@tanstack/react-query'
import { useId, useRef, useState, type ComponentProps, type ComponentPropsWithoutRef, type FocusEvent } from 'react'
import type { Customer } from '../../api/customers'
import AvisoAmbar from '../../components/AvisoAmbar'
import Boton from '../../components/Boton'
import Icono from '../../components/Icono'
import { SALES_TEXT } from '../../copy/sales'
import {
  customerRows,
  highlightRanges,
  prefillOf,
  RECENT_ROWS,
  searchView,
  type CustomerPrefill,
} from '../../sales/customerSearch'
import { armedAfterBlur, focusReads, typeaheadOptions } from '../../sales/customerTypeahead'
import { saleFormCustomersQuery } from '../../sales/saleFormQueries'
import './CustomerTypeahead.css'

const TEXT = SALES_TEXT.customerSearch
const REGISTER_TEXT = SALES_TEXT.newSaleRegister
const RECENT_LIMIT = 8

export interface CustomerTypeaheadProps {
  /** The seller's recent customers' ids, newest first. */
  recentIds: readonly number[]
  /** A Customer, or `null` for No customer. */
  onChosen: (customer: Customer | null) => void
  onCreate: (prefill: CustomerPrefill) => void
}

/** `text` with the `[start, end)` range in a `<mark>`; the range comes from `customerSearch.ts`. */
function Highlighted({ text, range }: { text: string; range: [number, number] | null }) {
  if (range === null) return <>{text}</>
  return (
    <>
      {text.slice(0, range[0])}
      <mark className="customer-search__mark">{text.slice(range[0], range[1])}</mark>
      {text.slice(range[1])}
    </>
  )
}

/** The combobox field; the handlers come from the typeahead, which owns the open state. */
function Field(props: ComponentProps<'input'>) {
  return <input className="campo__input" type="text" role="combobox" aria-autocomplete="list" autoComplete="off" {...props} />
}

/** The popup: a mouse down in it never takes the focus from the field. */
function Popup(props: ComponentPropsWithoutRef<'div'>) {
  return <div className="customer-typeahead__popup" {...props} />
}

/** One option of the listbox; a click chooses it. Nothing here is a button and nothing is `aria-selected`. */
function Option(props: ComponentPropsWithoutRef<'li'>) {
  return <li className="customer-typeahead__option" role="option" {...props} />
}

/** One placeholder row, sized like a customer row: a name line and a phone line. */
function SkeletonRow() {
  return (
    <div className="customer-search__skeleton-row" aria-hidden="true">
      <span className="cargando__barra cargando__barra--corta" />
      <span className="cargando__barra cargando__barra--corta customer-search__skeleton-phone" />
    </div>
  )
}

export default function CustomerTypeahead({ recentIds, onChosen, onCreate }: CustomerTypeaheadProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const armed = useRef(true)
  const listId = useId()
  const labelId = useId()
  const inputId = useId()

  const { data, status, isFetching, refetch } = useQuery({
    ...saleFormCustomersQuery(),
    enabled: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const read = () => void refetch({ cancelRefetch: false })
  const isInsideRoot = (node: EventTarget | null) => node instanceof Node && root.current?.contains(node) === true

  // Focusing the field is itself a read when armed, and Safari fires that focus with no origin: disarm
  // around it and read once on our own, so it is exactly one read whether or not a focus event fires.
  const retry = () => {
    armed.current = false
    field.current?.focus({ preventScroll: true })
    armed.current = true
    read()
  }

  const trimmed = query.trim()
  const typed = trimmed !== ''
  const rows = customerRows({ customers: data ?? null, recent: recentIds, query, recentLimit: RECENT_LIMIT })
  const view = searchView({ read: status, hasData: data !== undefined, fetching: isFetching, recent: 'ready', typed })
  const options = typeaheadOptions(view === 'rows' ? rows : [], trimmed)
  const noMatch = view === 'rows' && typed && rows.length === 0

  const choose = (customer: Customer | null) => {
    onChosen(customer)
    setOpen(false)
    setQuery('')
  }

  return (
    <div
      className="customer-typeahead"
      ref={root}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!isInsideRoot(event.relatedTarget)) setOpen(false)
      }}
    >
      <label id={labelId} htmlFor={inputId} className="campo__rotulo">
        {REGISTER_TEXT.customerLabel}
      </label>
      <Field
        ref={field}
        id={inputId}
        aria-expanded={open}
        aria-controls={listId}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onClick={() => setOpen(true)}
        onBlur={(event) => {
          armed.current = armedAfterBlur({
            hasDestination: event.relatedTarget !== null,
            pageFocused: document.hasFocus(),
          })
        }}
        onFocus={(event) => {
          setOpen(true)
          const wasArmed = armed.current
          armed.current = true
          const fromInside = isInsideRoot(event.relatedTarget)
          if (focusReads({ wasArmed, fromInside, hasOrigin: event.relatedTarget !== null })) read()
        }}
      />
      <Popup onMouseDown={(event) => event.preventDefault()}>
        {open && view === 'skeleton' && (
          <div className="customer-search__skeleton customer-typeahead__status" role="progressbar" aria-label={TEXT.loading} aria-busy="true">
            {Array.from({ length: RECENT_ROWS }, (_, index) => (
              <SkeletonRow key={index} />
            ))}
          </div>
        )}
        {open && view === 'failed' && (
          <div className="customer-search__failed customer-typeahead__status">
            <AvisoAmbar attention role="alert">
              {TEXT.failed}
            </AvisoAmbar>
            <Boton variant="link" onClick={retry}>
              {TEXT.retry}
            </Boton>
          </div>
        )}
        {open && view === 'rows' && !typed && rows.length > 0 && (
          <h2 className="customer-search__heading customer-typeahead__status">{TEXT.recentHeading}</h2>
        )}
        {open && noMatch && <p className="customer-search__no-match customer-typeahead__status">{TEXT.noMatch(trimmed)}</p>}
        <ul id={listId} role="listbox"
          className="customer-typeahead__list"
          aria-labelledby={labelId}
          hidden={!open}
        >
          {options.map((option) => {
            if (option.kind === 'customer') {
              const { customer } = option
              return (
                <Option key={customer.id} id={`${listId}-c-${customer.id}`} onClick={() => choose(customer)}>
                  <span className="customer-search__name">
                    <Highlighted text={customer.name} range={highlightRanges(customer.name, query, 'name')} />
                  </span>
                  {customer.phone_display !== null && (
                    <span className="customer-search__phone">
                      <Highlighted
                        text={customer.phone_display}
                        range={highlightRanges(customer.phone_display, query, 'phone')}
                      />
                    </span>
                  )}
                </Option>
              )
            }
            if (option.kind === 'create') {
              return (
                <Option
                  key="create"
                  id={`${listId}-create`}
                  onClick={() => {
                    onCreate(prefillOf(trimmed))
                    setOpen(false)
                  }}
                >
                  <Icono nombre="personaMas" />
                  <span className="customer-search__create">{TEXT.create(trimmed)}</span>
                </Option>
              )
            }
            return (
              <Option key="none" id={`${listId}-none`} onClick={() => choose(null)}>
                <Icono nombre="clientes" />
                {TEXT.none}
              </Option>
            )
          })}
        </ul>
      </Popup>
    </div>
  )
}
