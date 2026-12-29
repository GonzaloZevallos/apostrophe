/**
 * `Clientes`: the list, with search by part of the name or of the phone number
 * (`customers.md`). The query lives in the /clientes layout route's context,
 * never in the URL (plan, invariants: "No customer search query ... in a front
 * URL"). Debounced at 150 ms before it becomes the query key
 * (`keys.customers(q)`), so a result that is still catching up to a newer
 * keystroke is only "Searching…" under `aria-busy`, never the previous rows shown as the answer
 * to the query currently typed. A dropped network or a server error on the list itself shows the
 * matching state instead of a misleading "no customers yet" (PRD, "Feedback"). Over the list sit
 * the All | Owed to you segments; the typed `query` (not the debounced value), or a debtors read
 * that failed, draws the flat list alone with no segments (`customersView`), and while the debtors
 * read is pending the segments show as a skeleton and, on "Owed to you", the summary card's skeleton, with nothing else below. What the list itself draws
 * is one decision, `customersListState`; a row is drawn only in `rows`. Clearing the query
 * returns at once to the held segment, and the read keys the full list (`listKeyQuery`) without
 * ever keeping the old query's matches as its placeholder.
 */

import { CUSTOMER, pathTo } from '../../routes'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useMatch } from 'react-router'
import { NetworkError } from '../../api/client'
import { listCustomers } from '../../api/customers'
import { keys } from '../../api/keys'
import { useIsVipCustomers } from '../../api/pricingSettings'
import ErrorGenerico from '../../components/ErrorGenerico'
import { readFeedback } from '../../components/feedback'
import { useGoneNotice } from '../../components/goneExit'
import { owedPlace, useReturnToPlace } from '../../components/useReturnToPlace'
import { useViewport } from '../../shell/useViewport'
import { GONE_NOTICE } from '../../api/refusals'
import Notice from '../../components/Notice'
import { SearchField } from '../../components/SearchField'
import SinConexion from '../../components/SinConexion'
import {
  customersListState,
  customersView,
  listKeyQuery,
  segmentCounts,
  typedQuery,
  useCustomerSearch,
  useDebtors,
} from './CustomerSearch'
import CustomerSegments from './CustomerSegments'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { useTranslation } from 'react-i18next'
import { EMPTY_STATE_KEYS } from '../../copy/emptyStates'
import ClienteFila from './ClienteFila'
import CustomersTitleRow from './CustomersTitleRow'
import TeDeben from './TeDeben'
import { OwedSummarySkeleton } from './OwedSummary'
import { DEBTORS_NOTICE_PLACE, DebtorsSlot } from './DebtorsUnavailable'
import { COMMON_TEXT } from '../../copy/common'
import ContentArea from '../../components/ContentArea'
import { LoadingWhile } from '../../components/Loading'

export const SEARCH_LABEL = CUSTOMERS_TEXT.searchCustomer
export const SEARCH_PLACEHOLDER = COMMON_TEXT.phoneOrName
export const SEARCHING = CUSTOMERS_TEXT.searching

// Stable: `useReturnToPlace` has it among its effect's dependencies.
const customerCardPath = (id: number): string => pathTo(CUSTOMER, { id })

/**
 * Where focus lands when the customer's row (on a phone) or "Collect" (on a computer) is gone: the "Owed to you" block, the debtors
 * notice (its button once shown, else its slot), the selected segment option (the "All" view has
 * no block). `null` leaves it to the search field (a typed query draws the flat list with no
 * segments).
 */
function segmentPlace(root: HTMLElement): HTMLElement | null {
  const notice = root.querySelector<HTMLElement>(`[data-place="${DEBTORS_NOTICE_PLACE}"]`)
  return (
    owedPlace(root) ??
    notice?.querySelector<HTMLElement>('button') ??
    notice ??
    root.querySelector<HTMLElement>('.segmentos-clientes [aria-checked="true"]')
  )
}

export default function Clientes() {
  const { t } = useTranslation()
  const { query, setQuery, segment, setSegment } = useCustomerSearch()
  const vipCustomers = useIsVipCustomers()
  const [debounced, setDebounced] = useState(query)
  const location = useLocation()
  const besideCard = useMatch(CUSTOMER) !== null
  const phone = useViewport() === 'phone'
  // Mounted beside a customer's card, the entry's state is the card's (the toast a new customer
  // lands with): the card shows it, so the list never repeats it (GH-288).
  const [stateFeedback] = useState(() => (besideCard ? null : readFeedback(location.state)))
  const goneShown = useGoneNotice()
  const feedback = stateFeedback ?? (goneShown ? { kind: 'notice' as const, refusal: GONE_NOTICE } : null)

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 150)
    return () => clearTimeout(id)
  }, [query])

  const keyQuery = listKeyQuery(query, debounced)
  const { data, isPending, isPlaceholderData, isFetching, isError, error } = useQuery({
    queryKey: keys.customers(keyQuery),
    queryFn: () => listCustomers(keyQuery),
    // The previous answer stands in only while a query is typed; the full list ('') never wears
    // the old query's matches, so after a clear "All" shows its own answer or the loading.
    placeholderData: (previous) => (keyQuery === '' ? undefined : previous),
  })

  const customers = data ?? []

  // Back from Record payment the list returns to its place (PM option a). Beside a customer's
  // card the card is where the seller returns to, so the list leaves it to the card.
  const debtors = useDebtors()
  const debtorsRead = debtors.state
  const view = customersView({ query, debtors: debtorsRead, segment })
  const listState = customersListState({
    typed: typedQuery(query),
    keyQuery,
    isPending,
    isPlaceholderData,
    isFetching,
    isError,
    isEmpty: customers.length === 0,
  })
  // A read that fails and then answers lands on "Owed to you", whatever was chosen before.
  const previousState = useRef(debtors.state)
  useEffect(() => {
    if (previousState.current === 'failed' && debtors.state === 'ready' && query === '') setSegment('owed')
    previousState.current = debtors.state
  }, [debtors.state, query, setSegment])
  // The notice stands only over a flat list that answered: a typed query hides it, and a failed
  // list read has its own panel and retry.
  const noticeDrawn =
    view === 'flat' && debtors.state === 'failed' && query === '' && data !== undefined && !isPlaceholderData && !isError
  const root = useRef<HTMLElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  // Stable: `useReturnToPlace` has it among its effect's dependencies.
  const fallbackPlace = useCallback((main: HTMLElement) => segmentPlace(main) ?? searchField.current, [])
  useReturnToPlace({
    root,
    ready: data !== undefined && !isPlaceholderData && !isFetching && !debtors.fetching,
    owns: !besideCard,
    fallback: fallbackPlace,
    targetPath: phone ? customerCardPath : undefined,
  })

  return (
    <ContentArea as="main" className="pantalla" ref={root}>
      {/* The first answer only: a new search over the list already shown is not the area loading. */}
      <LoadingWhile active={isPending || debtors.state === 'pending'} />
      <div className="cuerpo">
        <CustomersTitleRow avatar />
        {feedback !== null && <Notice {...feedback} />}
        <SearchField
          label={SEARCH_LABEL}
          placeholder={SEARCH_PLACEHOLDER}
          clearLabel={t('common:clear')}
          value={query}
          onChange={setQuery}
          inputRef={searchField}
        />
        <DebtorsSlot
          drawn={noticeDrawn}
          busy={debtors.busy}
          sentence={CUSTOMERS_TEXT.debtorsUnavailable}
          errorUpdatedAt={debtors.errorUpdatedAt}
          onRetry={debtors.retry}
        />
        {view !== 'flat' && (
          <CustomerSegments segment={segment} onChange={setSegment} {...segmentCounts(debtors.data)} />
        )}
        {view === 'owed' && debtorsRead === 'pending' && <OwedSummarySkeleton />}
        {view === 'owed' && debtorsRead === 'ready' && debtors.data !== null && <TeDeben data={debtors.data} />}
        {listState === 'failed' && error instanceof NetworkError && <SinConexion />}
        {listState === 'failed' && !(error instanceof NetworkError) && <ErrorGenerico />}
        {listState !== 'failed' && listState !== 'loading' && (view === 'flat' || (view === 'all' && debtorsRead === 'ready')) && (
          <section className="clientes__todos">
            <div
              className="lista-clientes"
              aria-busy={listState === 'searching'}
              aria-label={listState === 'searching' ? SEARCHING : undefined}
            >
              {listState === 'searching' && <span className="campo__rotulo">{SEARCHING}</span>}
              {listState === 'no-match' && (
                <span className="campo__rotulo campo__rotulo--consulta" data-copy="emptyLine">
                  {t(EMPTY_STATE_KEYS.customersNoMatch, { name: typedQuery(query).trim() })}
                </span>
              )}
              {listState === 'empty' && (
                <span className="campo__rotulo" data-copy="emptyTitle">
                  {t(EMPTY_STATE_KEYS.customersList)}
                </span>
              )}
              {listState === 'rows' &&
                customers.map((customer) => (
                  <ClienteFila
                    key={customer.id}
                    id={customer.id}
                    name={customer.name}
                    phoneDisplay={customer.phone_display}
                    vip={vipCustomers && customer.vip}
                    balance={customer.balance}
                    owingSince={customer.owing_since}
                    standing={customer.standing}
                  />
                ))}
            </div>
          </section>
        )}
      </div>
    </ContentArea>
  )
}
