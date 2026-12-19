/**
 * The computer register's Customer typeahead (`docs/product/sale-in-progress.md`): a combobox that
 * chooses the Customer of the Sale in progress. Not mounted by any route until the part that mounts it
 * (`architecture/newSaleRegisterUnrouted.test.ts` guards it: only `NewSaleRegister` imports it).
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
 * - The options are `li role=option`. A click on one and Enter on the highlighted one both go through one
 *   `activate(option)`. The highlight is a `HighlightKey` resolved on each render while the list is open
 *   (`resolveHighlight`); it never means chosen, and hover never moves it.
 * - Keys (input): ArrowDown and ArrowUp are always prevented; ArrowDown on a closed list opens it, ArrowUp on
 *   a closed list does nothing, and on an open list `moveHighlight` moves the highlight (it stops at the
 *   ends). Enter is always prevented and acts only on the resolved highlighted option. Escape is handled once
 *   on the root, so it also works from Try again: while the list is open it is prevented and closes the
 *   list (the text stays, and the focus returns to the field without opening or reading); while the list is
 *   closed it is not prevented and reaches the parent. A key while composing (`isComposing` or keyCode 229)
 *   is ignored before anything else. The arrows, Enter and Escape never read.
 * - The keyboard reaches exactly the options the listbox shows, in every view (including a read in flight).
 *
 * | Effect  | Triggers                                                                                       |
 * | ------- | ---------------------------------------------------------------------------------------------- |
 * | Opens   | focus, click, typing, ArrowDown on a closed list                                               |
 * | Closes  | a choice, Create, Escape on an open list, blur leaving the root                                |
 * | Neither | ArrowUp on a closed list, arrows on an open list, Enter with no highlight, Tab inside the root |
 *
 * Every close goes through `close()` and clears the highlight; opening a closed list and any text change
 * clear it too.
 */

import { useQuery } from '@tanstack/react-query'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ComponentPropsWithoutRef,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'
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
import {
  armedAfterBlur,
  focusReads,
  keyOf,
  moveHighlight,
  optionId,
  resolveHighlight,
  typeaheadOptions,
  type HighlightKey,
  type TypeaheadOption,
} from '../../sales/customerTypeahead'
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
  /** The text the field starts with; read once, at mount (the host remounts the field to change it). */
  defaultQuery?: string
  /** Called with the new text wherever the field's own text changes, the clear after a choice included. */
  onQueryChange?: (query: string) => void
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

/** A key that belongs to an IME composition: it is never ours to handle (Safari reports it as keyCode 229). */
function isComposingKey(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229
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
function Option(props: ComponentProps<'li'>) {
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

export default function CustomerTypeahead({ recentIds, onChosen, onCreate, defaultQuery = '', onQueryChange }: CustomerTypeaheadProps) {
  const [query, setQueryState] = useState(defaultQuery)
  const setQuery = (next: string) => {
    setQueryState(next)
    onQueryChange?.(next)
  }
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState<HighlightKey>(null)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const activeRef = useRef<HTMLLIElement>(null)
  const armed = useRef(true)
  const quietFocus = useRef(false)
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

  const activeIndex = open ? resolveHighlight(options, key) : null
  const activeOption = activeIndex === null ? undefined : options[activeIndex]
  const activeId = activeOption === undefined ? undefined : optionId(listId, keyOf(activeOption))

  useEffect(() => {
    if (activeId !== undefined) activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  // Every close clears the highlight; opening a closed list starts with none.
  const close = () => {
    setOpen(false)
    setKey(null)
  }
  const openList = () => {
    if (!open) setKey(null)
    setOpen(true)
  }

  const choose = (customer: Customer | null) => {
    onChosen(customer)
    setQuery('')
    close()
  }

  // A click on an option and Enter on the highlighted one are the same act.
  const activate = (option: TypeaheadOption<Customer>) => {
    if (option.kind === 'create') {
      onCreate(prefillOf(trimmed))
      close()
    } else {
      choose(option.kind === 'customer' ? option.customer : null)
    }
  }

  const onFieldKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(event)) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (open) setKey(moveHighlight(options, key, event.key))
      else if (event.key === 'ArrowDown') openList()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (activeOption !== undefined) activate(activeOption)
    }
  }

  const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isComposingKey(event) || event.key !== 'Escape' || !open) return
    event.preventDefault()
    close()
    if (event.target !== field.current) {
      quietFocus.current = true
      field.current?.focus({ preventScroll: true })
      quietFocus.current = false
    }
  }

  return (
    <div
      className="customer-typeahead"
      ref={root}
      onKeyDown={onRootKeyDown}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!isInsideRoot(event.relatedTarget)) close()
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
        aria-activedescendant={activeId}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setKey(null)
          setOpen(true)
        }}
        onClick={openList}
        onKeyDown={onFieldKeyDown}
        onBlur={(event) => {
          armed.current = armedAfterBlur({
            hasDestination: event.relatedTarget !== null,
            pageFocused: document.hasFocus(),
          })
        }}
        onFocus={(event) => {
          if (quietFocus.current) return
          openList()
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
            const id = optionId(listId, keyOf(option))
            const isActive = id === activeId
            return (
              <Option
                key={id}
                id={id}
                ref={isActive ? activeRef : undefined}
                className={isActive ? 'customer-typeahead__option customer-typeahead__option--active' : 'customer-typeahead__option'}
                onClick={() => activate(option)}
              >
                {option.kind === 'customer' && (
                  <>
                    <span className="customer-search__name">
                      <Highlighted text={option.customer.name} range={highlightRanges(option.customer.name, query, 'name')} />
                    </span>
                    {option.customer.phone_display !== null && (
                      <span className="customer-search__phone">
                        <Highlighted
                          text={option.customer.phone_display}
                          range={highlightRanges(option.customer.phone_display, query, 'phone')}
                        />
                      </span>
                    )}
                  </>
                )}
                {option.kind === 'create' && (
                  <>
                    <Icono nombre="personaMas" />
                    <span className="customer-search__create">{TEXT.create(trimmed)}</span>
                  </>
                )}
                {option.kind === 'none' && (
                  <>
                    <Icono nombre="clientes" />
                    {TEXT.none}
                  </>
                )}
              </Option>
            )
          })}
        </ul>
      </Popup>
    </div>
  )
}
