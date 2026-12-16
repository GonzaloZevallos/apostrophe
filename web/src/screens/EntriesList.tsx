/**
 * `EntriesList` (`stock.md`, "Todas las entradas"; `TodasLasEntradas.dc.html`): every stock
 * entry, newest first, and no withdrawal; or with a `varietyId` that variety's movements as
 * `GET /stock/products/{id}/movements` answers them: its entries and the withdrawals that
 * touch it, a withdrawal told by its reason word and a minus sign and opening its detail. It is a card; the shell draws its one back ("‹ Variedades",
 * or "‹ <variety>" for one variety's list, declared through `useBackParent`). Each row
 * links to the entry's form to edit it and deletes it after "Antes de borrar", naming the
 * date, variety and quantity in the Product's Unit. Every figure is what `GET /stock` answered, read per row:
 * a quantity that cannot be shown says so on its own row and the rest of the list reads as usual; a variety's name
 * comes from `GET /api/products`, joined by id. One archived variety's list is read-only: its
 * entry rows have no edit or delete and open nothing (they stay editable and deletable from
 * "Todas las entradas"); its withdrawal rows still open the withdrawal's detail.
 */

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useOutletContext } from 'react-router'
import { ApiError, NetworkError, get } from '../api/client'
import { invalidateResource, keys } from '../api/keys'
import type { Me } from '../api/me'
import { isGone } from '../api/refusals'
import { type EntryMovement, type Movement, deleteEntry, readEntryList, readMovementList } from '../api/stock'
import ConfirmDialog from '../components/ConfirmDialog'
import Icono from '../components/Icono'
import ErrorGenerico, { ERROR_GENERICO_MENSAJE } from '../components/ErrorGenerico'
import GoneNotice from '../components/GoneNotice'
import { useGoneNotice } from '../components/goneExit'
import GoneScreen from '../components/GoneScreen'
import InAppLink from '../components/InAppLink'
import Loading from '../components/Loading'
import SinConexion from '../components/SinConexion'
import Boton from '../components/Boton'
import BotonLink from '../components/BotonLink'
import { useFlash } from '../flash/useFlash'
import { formatDate } from '../format/dates'
import { useMoney } from '../format/moneyContext'
import { STOCK_ENTRY, VARIETIES, WITHDRAWAL, pathTo } from '../routes'
import { useBackParent } from '../shell/useBackParent'
import { UNIT_TEXT } from '../copy/units'
import { isUnit } from '../domain/units'
import { quantityText } from '../stock/quantityText'
import type { Variety } from './Variedades'
import { ORIGIN_LABEL } from './originLabel'
import { STOCK_TEXT } from '../copy/stock'
import { EMPTY_STATE_KEYS } from '../copy/emptyStates'
import { COMMON_TEXT } from '../copy/common'
import { OUT_OF_DATE_JOINER } from '../copy/pinnedCatalog'
import ContentArea from '../components/ContentArea'

function Card({ children }: { children: React.ReactNode }) {
  return (
    <ContentArea as="main" className="pantalla">
      <div className="cuerpo">{children}</div>
    </ContentArea>
  )
}

interface Props {
  varietyId?: number
}

export default function EntriesList({ varietyId }: Props) {
  const { t } = useTranslation()
  const me = useOutletContext<Me>()
  const queryClient = useQueryClient()
  const flash = useFlash()

  const entriesQuery = useQuery({
    queryKey: keys.stockEntryList(),
    queryFn: readEntryList,
    enabled: varietyId === undefined,
  })
  const varietiesQuery = useQuery({
    queryKey: keys.varieties(),
    queryFn: () => get<Variety[]>('/api/products'),
  })
  const varietyQuery = useQuery({
    queryKey: keys.variety(String(varietyId)),
    queryFn: () => get<Variety>(`/api/products/${varietyId}`),
    enabled: varietyId !== undefined,
  })
  const movementsQuery = useQuery({
    queryKey: keys.stockMovementList(String(varietyId)),
    queryFn: () => readMovementList(String(varietyId)),
    enabled: varietyId !== undefined,
  })

  useBackParent('variety-entries', varietyQuery.data === undefined ? undefined : { title: varietyQuery.data.name })

  const [confirming, setConfirming] = useState<EntryMovement | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [offline, setOffline] = useState(false)
  const [failed, setFailed] = useState(false)
  const [goneNotice, setGoneNotice] = useState(false)
  const goneExited = useGoneNotice()

  const error = entriesQuery.error ?? varietyQuery.error ?? movementsQuery.error
  if (varietyQuery.error instanceof ApiError && isGone(varietyQuery.error.code)) {
    return <GoneScreen label={COMMON_TEXT.varieties} to={VARIETIES} />
  }
  if (error !== null) {
    return <Card>{error instanceof NetworkError ? <SinConexion /> : <ErrorGenerico />}</Card>
  }
  if (
    varietyId === undefined
      ? entriesQuery.data === undefined
      : varietyQuery.data === undefined || movementsQuery.data === undefined
  ) {
    return (
      <Card>
        <Loading />
      </Card>
    )
  }

  const readOnly = varietyQuery.data?.archived === true
  const rows: Movement[] =
    varietyId === undefined
      ? (entriesQuery.data ?? []).map((entry) => ({ ...entry, kind: 'entry' as const }))
      : (movementsQuery.data ?? [])
  const nameOf = (id: number): string => (varietiesQuery.data ?? []).find((variety) => variety.id === id)?.name ?? ''

  async function onConfirmDelete(entry: EntryMovement): Promise<void> {
    setDeleting(true)
    setOffline(false)
    setFailed(false)
    try {
      await deleteEntry(String(entry.id))
      flash.showNow('common:entryDeleted')
    } catch (caught) {
      if (caught instanceof ApiError && isGone(caught.code)) setGoneNotice(true)
      else if (caught instanceof NetworkError) setOffline(true)
      else setFailed(true)
    } finally {
      setConfirming(null)
      setDeleting(false)
    }
    invalidateResource(queryClient, 'stock')
  }

  function confirmationDetail(entry: EntryMovement): string {
    const date = formatDate(entry.date, me.today)
    const quantity = movementQuantity(entry)
    return quantity === null
      ? STOCK_TEXT.deleteEntryWithoutQuantity(date, nameOf(entry.product_id))
      : STOCK_TEXT.borrasLaEntradaDel(date, nameOf(entry.product_id), quantity.text)
  }

  return (
    <Card>
      <h1 className="encabezado__titulo">{varietyId === undefined ? COMMON_TEXT.allEntries : COMMON_TEXT.entries}</h1>
      {(goneNotice || goneExited) && <GoneNotice />}
      {offline && <SinConexion />}
      {failed && (
        <span className="campo__error" role="alert">
          {ERROR_GENERICO_MENSAJE}
        </span>
      )}

      {rows.length === 0 ? (
        <div className="estado-vacio">
          <span className="estado-vacio__titulo" data-copy="emptyTitle">
            {t(EMPTY_STATE_KEYS.stockTitle)}
          </span>
          <span className="estado-vacio__detalle" data-copy="emptyLine">
            {t(EMPTY_STATE_KEYS.stockDetail)}
          </span>
        </div>
      ) : (
        <EntryRows
          rows={rows}
          today={me.today}
          nameOf={nameOf}
          varietyId={varietyId}
          readOnly={readOnly}
          onDelete={setConfirming}
        />
      )}

      {confirming !== null && (
        <ConfirmDialog
          title={STOCK_TEXT.antesDeBorrar}
          detail={confirmationDetail(confirming)}
          attention={movementQuantity(confirming) === null ? STOCK_TEXT.quantityCantBeShown : undefined}
          confirmText={COMMON_TEXT.yesDelete}
          cancelText={COMMON_TEXT.noKeep}
          onConfirm={() => {
            if (!deleting) void onConfirmDelete(confirming)
          }}
          onCancel={() => setConfirming(null)}
        />
      )}
    </Card>
  )
}

interface ShownQuantity {
  /** The figure with its Unit's abbreviation; a withdrawal's is the magnitude, its row adds the minus. */
  text: string
  abbr: string
}

/**
 * The one place that decides whether a movement's quantity can be shown, and how. `quantity: number` is
 * the API's promise and the lenient readers do not enforce it, so a figure that is not a number is
 * unreadable here, like a Unit that is not one of the seven, a figure off the hundredths grid, a zero
 * (never sent: `entry.py`), a negative figure on anything but an Adjustment, and a withdrawal that is
 * not above zero (`lot_order.py`). `null` means the row says so; it never shows 0 and never reads
 * as grams.
 */
function movementQuantity(m: Movement): ShownQuantity | null {
  const { quantity, unit } = m
  if (typeof quantity !== 'number') return null
  const text = quantityText(quantity, unit)
  if (text === null || !isUnit(unit)) return null
  if (quantity === 0) return null
  if (m.kind === 'withdrawal' && quantity < 0) return null
  if (m.kind === 'entry' && m.origin !== 'adjustment' && quantity < 0) return null
  return { text, abbr: UNIT_TEXT[unit].abbr() }
}

/** Where a quantity that cannot be shown goes: the Attention icon and the sentence, with no figure. */
function QuantityCantBeShown() {
  return (
    <span className="fila-entrada__aviso">
      <Icono nombre="atencion" />
      {STOCK_TEXT.quantityCantBeShown}
    </span>
  )
}

/** The list's rows, shared with the screen drawn behind the entry sheet (`EntriesBehind`). */
export function EntryRows({
  rows,
  today,
  nameOf,
  varietyId,
  readOnly,
  onDelete,
}: {
  rows: Movement[]
  today: string
  nameOf: (id: number) => string
  varietyId: number | undefined
  readOnly: boolean
  onDelete: (entry: EntryMovement) => void
}) {
  const money = useMoney()
  const { t } = useTranslation()
  return (
    <ul className="lista-entradas">
      {rows.map((entry) => {
        const quantity = movementQuantity(entry)
        return entry.kind === 'withdrawal' ? (
          <li key={`withdrawal-${entry.id}`} className="fila-entrada">
            <InAppLink to={pathTo(WITHDRAWAL, { id: entry.id })} className="fila-entrada__enlace">
              <span className="fila-entrada__texto">
                <span className="fila-entrada__linea1">
                  {formatDate(entry.date, today)}
                  {OUT_OF_DATE_JOINER}
                  {nameOf(varietyId ?? 0)}
                </span>
                <span className="fila-entrada__linea2">
                  {entry.reason_name}
                  {OUT_OF_DATE_JOINER}
                  {quantity === null ? <QuantityCantBeShown /> : `−${quantity.text}`}
                </span>
              </span>
            </InAppLink>
          </li>
        ) : (
          <li key={`entry-${entry.id}`} className="fila-entrada">
            <span className="fila-entrada__texto">
              <span className="fila-entrada__linea1">
                {formatDate(entry.date, today)}
                {OUT_OF_DATE_JOINER}
                {nameOf(entry.product_id)}
              </span>
              <span className="fila-entrada__linea2">
                {t(ORIGIN_LABEL[entry.origin])}
                {OUT_OF_DATE_JOINER}
                {quantity === null ? <QuantityCantBeShown /> : quantity.text}
              </span>
            </span>
            <span className="fila-entrada__cifras">
              {entry.total_cost === null ? (
                <span className="fila-entrada__costo fila-entrada__costo--sin">{STOCK_TEXT.sinCosto}</span>
              ) : (
                <>
                  <span className="fila-entrada__costo cifra-s">{money.money(entry.total_cost)}</span>
                  {quantity !== null && entry.cost_per_gram !== null && (
                    <span className="fila-entrada__linea2 cifra-n">
                      {STOCK_TEXT.costPerUnit(money.money(entry.cost_per_gram), quantity.abbr)}
                    </span>
                  )}
                </>
              )}
            </span>
            {!readOnly && (
              <span className="fila-entrada__acciones">
                <BotonLink
                  variant="icon"
                  action="edit"
                  ariaLabel={COMMON_TEXT.edit}
                  to={pathTo(STOCK_ENTRY, { id: entry.id })}
                />
                <Boton variant="icon" action="delete" ariaLabel={STOCK_TEXT.borrar} onClick={() => onDelete(entry)} />
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
