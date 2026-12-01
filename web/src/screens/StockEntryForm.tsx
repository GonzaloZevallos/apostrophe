/**
 * `StockEntryForm`: the body of `EntradaStock` (`stock.md`, "On screen") as a component of its
 * own, so another screen can host the same form under the same rules: date, variety with
 * "Hoy tiene N g", grams, origin, total cost with "Obligatorio cuando es una compra", note, the
 * cost-per-gram preview, the owner's refusals, the edit confirmation and the delete
 * confirmation, all through the owner's routes (`api/stock`). It owns no chrome and no
 * navigation: the host learns what happened through `onSaved`, `onDeleted`, `onGone` and
 * `onDirtyChange`. A `fixedVarietyId` with a `fixedOrigin` is the locked form (only a new
 * entry can be locked: the types say so): the variety is named, the origin is a static chip,
 * the date is `today` and implied, and only the grams and the optional total cost are asked.
 * A host that only wants a starting point passes the `preselected*` ones.
 * Its dialogs sit inline after the form, or in `dialogHost` when the host wants them
 * elsewhere in its own markup. A host that draws the form in a `Sheet` says `pinned`: on a phone
 * the errors, the cost preview, the delete and the main action then sit in the sheet's pinned
 * actions, the delete above the main action (ADR-0062); a computer form keeps the order it had.
 */

import { type FormEvent, Fragment, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { tooManyDecimalsMessage } from '../api/amountRefusal'
import { ApiError, NetworkError, UNKNOWN_CODE, get } from '../api/client'
import { invalidateResource, keys } from '../api/keys'
import { isGone, resolveOverride, type RefusalCode } from '../api/refusals'
import { type Origin, type StockEntry, deleteEntry, editEntry, readStock, recordEntry } from '../api/stock'
import { gramsToHundredths } from '../domain/stockUnit'
import { costPerGram } from '../domain/costPerGram'
import ConfirmDialog from '../components/ConfirmDialog'
import MoneyInput from '../components/MoneyInput'
import ErrorGenerico, { ERROR_GENERICO_MENSAJE } from '../components/ErrorGenerico'
import { SheetActions } from '../components/Sheet'
import Selector from '../components/Selector'
import SinConexion from '../components/SinConexion'
import { useViewport } from '../shell/useViewport'
import { formatDate } from '../format/dates'
import { formatGrams, type MoneyFormat } from '../format/money'
import { useMoney } from '../format/moneyContext'
import { formatMoneyInput, parseMoneyInput, parseSignedGrams } from '../format/parse'
import type { Variety } from './Variedades'
import { entryVarietyChoice } from './stockEntryChoice'
import Boton from '../components/Boton'
import { STOCK_ENTRY_ORIGINS } from '../components/fixedSets'
import {
  COST_REQUIRED_HELP,
  GRAMS_INVALID,
  openingCostHint,
  onHandHelp,
  perGramPreview,
  STOCK_TEXT,
} from '../copy/stock'
import { COMMON_TEXT } from '../copy/common'
import { GENERIC_REFUSAL_MESSAGE } from '../copy/settings'

export const GENERIC_REFUSAL = GENERIC_REFUSAL_MESSAGE
export const COST_REQUIRED = STOCK_TEXT.unaCompraNecesitaUn
export const COST_ON_NEGATIVE = STOCK_TEXT.unAjusteNegativoNo
export const DATE_IN_FUTURE = COMMON_TEXT.dateCannotBeFuture

function fieldOverrides(format: MoneyFormat): Partial<Record<RefusalCode, string>> {
  return {
    'stock.cost_required': COST_REQUIRED,
    'stock.cost_on_negative_adjustment': COST_ON_NEGATIVE,
    'stock.date_in_future': DATE_IN_FUTURE,
    'stock.grams_invalid': GRAMS_INVALID,
    'stock.cost_invalid': GENERIC_REFUSAL,
    'money.too_many_decimals': tooManyDecimalsMessage(format),
    'stock.note_too_long': GENERIC_REFUSAL,
  }
}

interface CommonProps {
  today: string
  entryId?: string
  /** A starting choice the person can still change. */
  preselectedVarietyId?: number
  preselectedOrigin?: Origin
  /** Called after the entry is saved (and the stock queries marked stale). */
  onSaved: () => void
  /** Called after the entry is deleted (and the stock queries marked stale). */
  onDeleted?: () => void
  /** Called when the entry is no longer there (`mode="editar"`). */
  onGone?: () => void
  /** Called with whether something is typed and not saved. */
  onDirtyChange?: (dirty: boolean) => void
  /** Where the dialogs go; inline after the form when absent. */
  dialogHost?: HTMLElement | null
  /** The host draws the form in a `Sheet`: its last row is the pinned actions on a phone. */
  pinned?: boolean
}

/** The owner's form: a new entry or an edit, nothing locked. */
interface OpenProps extends CommonProps {
  mode: 'nuevo' | 'editar'
  /** The entry being edited (`mode="editar"`). */
  initial?: StockEntry
  fixedVarietyId?: undefined
  fixedOrigin?: undefined
}

/** The locked form: only a new entry, with no starting entry, can lock its variety and origin. */
interface LockedProps extends CommonProps {
  mode: 'nuevo'
  initial?: undefined
  /** The variety is named, not chosen. */
  fixedVarietyId: number
  /** The origin is a static chip, not offered. */
  fixedOrigin: 'opening_stock'
}

export type StockEntryFormProps = OpenProps | LockedProps

export default function StockEntryForm({
  mode,
  today,
  initial,
  entryId = '',
  preselectedVarietyId,
  preselectedOrigin,
  fixedVarietyId,
  fixedOrigin,
  onSaved,
  onDeleted,
  onGone,
  onDirtyChange,
  dialogHost,
  pinned = false,
}: StockEntryFormProps) {
  const phone = useViewport() === 'phone'
  const money = useMoney()
  const Actions = pinned ? SheetActions : Fragment
  const queryClient = useQueryClient()
  const varietiesQuery = useQuery({
    queryKey: keys.varieties(),
    queryFn: () => get<Variety[]>('/api/products'),
  })
  const stockQuery = useQuery({ queryKey: keys.stock(), queryFn: readStock })
  // An entry of an archived variety keeps it: editing may keep that variety but the picker
  // offers no other archived one. Its name comes from the archived list, asked only then.
  const listedVarieties = varietiesQuery.data
  const entryVarietyIsListed =
    initial === undefined || listedVarieties === undefined || listedVarieties.some((v) => v.id === initial.product_id)
  const archivedQuery = useQuery({
    queryKey: keys.archivedVarieties(),
    queryFn: () => get<Variety[]>('/api/products?archived=true'),
    enabled: !entryVarietyIsListed,
  })
  const choice = entryVarietyChoice(initial?.product_id, varietiesQuery, archivedQuery)
  const { t } = useTranslation()

  const [date, setDate] = useState(initial?.date ?? today)
  const [grams, setGrams] = useState(initial !== undefined ? String(initial.quantity) : '')
  const [varietyId, setVarietyId] = useState(
    initial !== undefined
      ? String(initial.product_id)
      : fixedVarietyId !== undefined
        ? String(fixedVarietyId)
        : preselectedVarietyId !== undefined
          ? String(preselectedVarietyId)
          : '',
  )
  const [origin, setOrigin] = useState<Origin>(initial?.origin ?? fixedOrigin ?? preselectedOrigin ?? 'purchase')
  const initialCost =
    initial?.total_cost !== null && initial?.total_cost !== undefined ? formatMoneyInput(initial.total_cost, money.format) : ''
  const [totalCost, setTotalCost] = useState(initialCost)
  const [note, setNote] = useState(initial?.note ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)
  const [confirmingSave, setConfirmingSave] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  // Something typed (or changed, on an edit) is what the host asks about before discarding.
  const dirty =
    grams !== (initial !== undefined ? String(initial.quantity) : '') ||
    totalCost !== initialCost ||
    note !== (initial?.note ?? '')
  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  // The entry is no longer there (deleted elsewhere, or never this business's).
  function entryIsGone(): void {
    invalidateResource(queryClient, 'stock', { refetchType: 'none' })
    onGone?.()
  }

  const previewGrams = parseSignedGrams(grams)
  const previewCost = parseMoneyInput(totalCost, money.format)
  // A negative adjustment carries no cost (stock.md): the preview only ever shows for
  // positive grams, the only case `cost_per_gram` (and its front mirror) accepts.
  const preview =
    previewGrams.ok && previewCost.ok && Number(previewGrams.value) > 0
      ? costPerGram(previewCost.value, gramsToHundredths(previewGrams.value))
      : null

  // A starting choice (`?variety=`) that is not a listed Variety is no choice at all.
  const startedUnlisted =
    initial === undefined &&
    fixedVarietyId === undefined &&
    varietyId !== '' &&
    choice.kind === 'ready' &&
    !choice.options.some((option) => option.value === varietyId)
  const chosenId = startedUnlisted ? '' : varietyId

  const varietyGrams = (() => {
    const variety = Number(chosenId)
    if (chosenId === '' || !Number.isInteger(variety)) return null
    const found = stockQuery.data?.products.find((row) => row.product_id === variety)
    return found?.quantity ?? null
  })()

  function buildBody(): {
    date: string
    product_id: number
    origin: Origin
    quantity: string
    total_cost?: number
    note?: string
  } | null {
    if (!previewGrams.ok) return null
    const variety = Number(chosenId)
    if (!Number.isInteger(variety) || chosenId === '') return null
    const parsedCost = totalCost.trim() === '' ? undefined : parseMoneyInput(totalCost, money.format)
    if (parsedCost !== undefined && !parsedCost.ok) return null
    return {
      date,
      product_id: variety,
      origin,
      quantity: previewGrams.value,
      total_cost: parsedCost?.ok ? parsedCost.value : undefined,
      note: note.trim() === '' ? undefined : note.trim(),
    }
  }

  async function save(): Promise<void> {
    const body = buildBody()
    if (body === null) {
      const cost = totalCost.trim() === '' ? undefined : parseMoneyInput(totalCost, money.format)
      setFormError(cost?.ok === false && cost.tooManyDecimals ? tooManyDecimalsMessage(money.format) : GENERIC_REFUSAL)
      return
    }
    setFormError(null)
    setOffline(false)
    setSending(true)
    try {
      if (mode === 'nuevo') {
        await recordEntry(body)
      } else {
        await editEntry(entryId, body)
      }
      // Marked stale without refetching: this screen is leaving, and its own entry's query
      // would otherwise refetch a record that may no longer be there.
      invalidateResource(queryClient, 'stock', { refetchType: 'none' })
      onSaved()
    } catch (caught) {
      if (caught instanceof ApiError && mode === 'editar' && isGone(caught.code)) {
        entryIsGone()
        return
      }
      if (caught instanceof ApiError) {
        const message = resolveOverride(fieldOverrides(money.format), caught.code)
        setFormError(message ?? (caught.code !== UNKNOWN_CODE ? GENERIC_REFUSAL : ERROR_GENERICO_MENSAJE))
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setFormError(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      setSending(false)
      setConfirmingSave(false)
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (mode === 'editar') {
      setConfirmingSave(true)
      return
    }
    void save()
  }

  async function onConfirmDelete(): Promise<void> {
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteEntry(entryId)
      invalidateResource(queryClient, 'stock', { refetchType: 'none' })
      onDeleted?.()
    } catch (caught) {
      setConfirmingDelete(false)
      if (caught instanceof ApiError && isGone(caught.code)) {
        entryIsGone()
        return
      }
      if (caught instanceof NetworkError) setOffline(true)
      else setDeleteError(ERROR_GENERICO_MENSAJE)
    } finally {
      setDeleting(false)
    }
  }

  const varietyName = (() => {
    const found = choice.options.find((option) => option.value === chosenId)
    if (found !== undefined) return found.label
    return choice.selected?.value === chosenId ? choice.selected.label : ''
  })()

  const varietyHelp = varietyGrams !== null && (
    <span className="campo__ayuda" data-copy="help">
      {onHandHelp(formatGrams(varietyGrams))}
    </span>
  )

  const dialogs = (
    <>
      {confirmingSave && (
        <ConfirmDialog
          title={STOCK_TEXT.guardasLosCambios}
          detail={STOCK_TEXT.estoActualizaLaEntrada}
          confirmText={STOCK_TEXT.siGuardar}
          cancelText={STOCK_TEXT.noSeguirEditando}
          onConfirm={() => {
            if (!sending) void save()
          }}
          onCancel={() => setConfirmingSave(false)}
        />
      )}

      {confirmingDelete && initial !== undefined && (
        <ConfirmDialog
          title={STOCK_TEXT.antesDeBorrar}
          detail={STOCK_TEXT.borrasLaEntradaDel(
            formatDate(initial.date, initial.date),
            varietyName,
            formatGrams(initial.quantity),
          )}
          confirmText={COMMON_TEXT.yesDelete}
          cancelText={COMMON_TEXT.noKeep}
          onConfirm={() => {
            if (!deleting) void onConfirmDelete()
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
      {deleteError !== null && <ErrorGenerico />}
    </>
  )

  const deleteButton = mode === 'editar' && (
    <Boton
      variant="icon"
      action="delete"
      ariaLabel={STOCK_TEXT.borrarEntrada}
      onClick={() => setConfirmingDelete(true)}
    />
  )

  return (
    <>
      <form className="formulario" onSubmit={onSubmit}>
        {fixedVarietyId !== undefined ? (
          <>
            <div className="campo">
              <span className="campo__rotulo">{COMMON_TEXT.variety}</span>
              <span className="campo__valor">{varietyName}</span>
              {varietyGrams !== null && (
                <span className="campo__ayuda" data-copy="help">
                  {onHandHelp(formatGrams(varietyGrams))}
                </span>
              )}
            </div>
            <label className="campo">
              <span className="campo__rotulo">{COMMON_TEXT.grams}</span>
              <input
                className="campo__input"
                autoComplete="off"
                inputMode="decimal"
                value={grams}
                onChange={(event) => setGrams(event.target.value)}
                required
              />
            </label>
            <div className="campo">
              <div className="origen-pildoras">
                {STOCK_ENTRY_ORIGINS.filter((option) => option.value === 'opening_stock').map((option) => (
                  <span key={option.value} className="pildora pildora--activa pildora--fija">
                    {option.label()}
                  </span>
                ))}
              </div>
            </div>
            <label className="campo">
              <span className="campo__rotulo">{STOCK_TEXT.costoTotal}</span>
              <MoneyInput
                className="campo__input"
                autoComplete="off"
                value={totalCost}
                onChange={setTotalCost}
              />
              <span className="campo__ayuda" data-copy="help">
                {openingCostHint(money.money(0))}
              </span>
            </label>
          </>
        ) : (
          <>
            <label className="campo">
              <span className="campo__rotulo">{COMMON_TEXT.date}</span>
              <input
                className="campo__input"
                autoComplete="off"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </label>
            <label className="campo">
              <span className="campo__rotulo">{COMMON_TEXT.grams}</span>
              <input
                className="campo__input"
                autoComplete="off"
                inputMode="decimal"
                value={grams}
                onChange={(event) => setGrams(event.target.value)}
                required
              />
            </label>
            {choice.kind === 'failed' ? (
              <div className="campo">
                <span className="campo__rotulo">{COMMON_TEXT.variety}</span>
                <Boton variant="notice" onClick={() => void archivedQuery.refetch()}>
                  {archivedQuery.error instanceof NetworkError ? t('common:offlineRetry') : t('common:genericError')}
                </Boton>
                {varietyHelp}
              </div>
            ) : (
              <div className="campo">
                <Selector
                  required
                  label={COMMON_TEXT.variety}
                  options={choice.options}
                  selected={choice.selected}
                  value={chosenId === '' ? null : chosenId}
                  onChange={(next) => setVarietyId(next ?? '')}
                  loading={choice.kind === 'loading'}
                  emptySetMessage={t('emptyStates:selectorNoVarieties')}
                />
                {varietyHelp}
              </div>
            )}
            {fixedOrigin === undefined && (
              <fieldset className="campo">
                <legend className="campo__rotulo">{STOCK_TEXT.origen}</legend>
                <div className="origen-pildoras">
                  {STOCK_ENTRY_ORIGINS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={origin === option.value ? 'pildora pildora--activa' : 'pildora'}
                      aria-pressed={origin === option.value}
                      onClick={() => setOrigin(option.value)}
                    >
                      {option.label()}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <label className="campo">
              <span className="campo__rotulo">{STOCK_TEXT.costoTotal}</span>
              <MoneyInput
                className="campo__input"
                autoComplete="off"
                value={totalCost}
                onChange={setTotalCost}
              />
              <span className="campo__ayuda" data-copy="help">
                {COST_REQUIRED_HELP}
              </span>
            </label>
            <label className="campo">
              <span className="campo__rotulo">{COMMON_TEXT.note}</span>
              <input
                className="campo__input"
                autoComplete="off"
                value={note}
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          </>
        )}
        <Actions>
          {formError !== null && (
            <span className="campo__error" role="alert">
              {formError}
            </span>
          )}
          {offline && <SinConexion />}
          {preview !== null && (
            <span className="pie" data-copy="help">
              {perGramPreview(money.money(preview))}
            </span>
          )}
          {pinned && phone && deleteButton}
          <Boton textOnly="submit" type="submit" disabled={sending}>
            {mode === 'nuevo' ? STOCK_TEXT.guardaLaEntrada : COMMON_TEXT.save}
          </Boton>
          {!(pinned && phone) && deleteButton}
        </Actions>
      </form>
      {dialogHost ? createPortal(dialogs, dialogHost) : dialogs}
    </>
  )
}
