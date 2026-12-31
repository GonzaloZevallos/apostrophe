/**
 * "Registrar cobro" (`Cobro`, `payments.md`): the form, drawn inside `CobroFrame` by its host
 * `CobroRoute` (`Cobro.dc.html` on a phone, `CobroCompu.dc.html` on a computer). "All: $ X"
 * fills the amount with the customer's own `balance` (never typed in by the seller for that
 * case); the date defaults to today; the Payment method (a Selector, no default) is required. The host owns how it
 * is left (the leave guard, Escape, the backdrop, where "Cerrar" goes): this form only says
 * through `onDone`, `onCancel`, `onGone`, `onDirtyChange` and `onSendingChange` what happened.
 *
 * The browser computes nothing (plan, invariants: "the front never adds grams or
 * amounts"): before saving, `POST .../payments/preview` is the one source for
 * which sales the payment settles and what is left. Debounced 150 ms after the
 * amount or the date changes (the same delay `Clientes`' own search box uses)
 * before it becomes `keys.paymentPreview`'s key, so a seller still typing a
 * figure does not fire one request per keystroke. The key is a form-only one
 * (`keys.ts`) frozen with `gcTime: 0` so an old preview never lingers in the
 * cache once the form closes. The answer shown is the last one tanstack query holds for the
 * *current* key, unless a refetch of that key was refused as above the Balance: then it is
 * hidden, and the amount field says why.
 *
 * `payment.*` codes are matched by a local, literal string union here, not
 * through `refusals.ts`'s contract-backed `RefusalCode`.
 */

import { type FormEvent, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AMOUNT_REFUSAL_CODE, tooManyDecimalsMessage } from '../../api/amountRefusal'
import { ApiError, NetworkError } from '../../api/client'
import { invalidateResource, keys } from '../../api/keys'
import {
  type PaymentIn,
  type PaymentMethod,
  type Standing,
  previewPayment,
  recordPayment,
} from '../../api/payments'
import { reportUnexpected } from '../../errorReports/report'
import Boton from '../../components/Boton'
import { SheetActions } from '../../components/Sheet'
import { useViewport } from '../../shell/useViewport'
import FieldRefusal from '../../components/FieldRefusal'
import Selector from '../../components/Selector'
import SinConexion from '../../components/SinConexion'
import { useFlash } from '../../flash/useFlash'
import { chipDate, formatDateShort } from '../../format/dates'
import type { MoneyFormat } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import { formatMoneyInput, moneyInputMode, parseMoneyInput, readMoneyInput } from '../../format/parse'
import { GENERIC_REFUSAL } from './ClienteForm'
import { previewFailure, previewIsCurrent } from './cobroLabels'
import {
  paymentMethodName,
  paymentMethodOf,
  paymentMethodValue,
  usePaymentMethodOptions,
} from '../../sales/paymentMethods'
import { COMMON_TEXT } from '../../copy/common'
import { PAYMENTS_TEXT } from '../../copy/payments'

/** The "owes you" line with its amount in one box, so a narrow screen never breaks "$" from its digits. */
function owesLine(balance: string, since: string) {
  const [before = '', after = ''] = PAYMENTS_TEXT.owesYouSince(balance, since).split(balance)
  return (
    <>
      {before}
      <span className="cobro__importe cifra-n">{balance}</span>
      {after}
    </>
  )
}

export interface CobroProps {
  customerId: string
  /** The customer's name and standing, for the line under the title: all from the API. */
  customer: { name: string; balance: number; owing_since: string | null; standing: Standing }
  today: string
  /** The id of the title the dialog is named by, and the ref the host focuses it through. */
  titleId: string
  titleRef: RefObject<HTMLSpanElement | null>
  /** "Cerrar": the host's one `leave`. */
  onCancel: () => void
  /** The payment with this id was saved and its toast is armed: the host disarms its guard and
   *  leaves, unless the seller has already left. */
  onDone: (paymentId: number) => void
  /** The customer or the payment is gone: the host disarms its guard and takes the gone exit,
   *  unless the seller has already left. */
  onGone: () => void
  onDirtyChange: (dirty: boolean) => void
  onSendingChange: (sending: boolean) => void
}

type PaymentRefusalCode =
  | 'payment.above_balance'
  | 'payment.future_date'
  | 'payment.amount_invalid'
  | 'payment.method_required'
  | 'payment.customer_not_found'
  | 'payment.not_found'

const GONE_CODES: ReadonlySet<PaymentRefusalCode> = new Set([
  'payment.customer_not_found',
  'payment.not_found',
])

const AMOUNT_MESSAGES: Partial<Record<PaymentRefusalCode, string>> = {
  'payment.above_balance': PAYMENTS_TEXT.amountOverBalance,
  'payment.amount_invalid': PAYMENTS_TEXT.enterValidAmount,
}

/** `code` comes off the wire as a plain `string` (`ApiError.code`): this only
 * narrows it enough to index `AMOUNT_MESSAGES` safely, never asserting it is a
 * `payment.*` code the backend actually answers. */
function amountMessage(code: string, format: MoneyFormat): string | undefined {
  if (code === AMOUNT_REFUSAL_CODE) return tooManyDecimalsMessage(format)
  return Object.prototype.hasOwnProperty.call(AMOUNT_MESSAGES, code)
    ? AMOUNT_MESSAGES[code as PaymentRefusalCode]
    : undefined
}

function isPaymentGone(code: string): boolean {
  return (GONE_CODES as ReadonlySet<string>).has(code)
}

export default function Cobro({
  customerId,
  customer,
  today,
  titleId,
  titleRef,
  onCancel,
  onDone,
  onGone,
  onDirtyChange,
  onSendingChange,
}: CobroProps) {
  const { t } = useTranslation()
  const money = useMoney()
  // Only the phone standard asks for `autocomplete`; the computer form's DOM stays as it was.
  const phoneAutoComplete = useViewport() === 'phone' ? 'off' : undefined
  const balance = customer.balance
  // The Balance can change under an open form (a late deletion): what was opened with stays.
  const [openedBalance] = useState(balance)
  // The number the API receives: the field's text is only how it is shown (`money.money`).
  const [amount, setAmount] = useState<number | null>(openedBalance)
  // What was typed, while the business keeps decimals: there the field shows the text as typed (and
  // as `formatMoneyInput` writes it on leaving it), not a figure re-formatted on every key.
  const [typed, setTyped] = useState<string | null>(null)
  const { decimals } = money.format
  const [date, setDate] = useState(today)
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [amountError, setAmountError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [methodRefused, setMethodRefused] = useState(false)
  const [methodGone, setMethodGone] = useState<string | null>(null)
  const methodField = useRef<HTMLButtonElement>(null)
  const methodOptions = usePaymentMethodOptions()
  const [offline, setOffline] = useState(false)
  const queryClient = useQueryClient()
  const flash = useFlash()
  const dateTextId = useId()
  const methodErrorId = useId()
  const dateErrorId = useId()

  // Touched means any of the three fields differs from what the form opened with.
  const dirty = amount !== openedBalance || date !== today || method !== null
  // A layout effect, so the host's leave guard counts the form dirty in the same task that
  // shows the choice: a passive effect leaves a window in which a Back leaves unasked.
  useLayoutEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const previewAmount =
    amount !== null && Number.isSafeInteger(Math.round(amount * 10 ** decimals)) && amount > 0 ? amount : null
  const shownAmount =
    decimals === 0
      ? amount === null
        ? ''
        : money.money(amount)
      : (typed ?? (amount === null ? '' : formatMoneyInput(amount, money.format)))

  // Debounced 150 ms behind the amount/date the seller is typing (same delay as
  // `Clientes`' search box): the preview's own query key only moves once typing
  // pauses, so a figure typed digit by digit fires one request, not one per key.
  const [debouncedAmount, setDebouncedAmount] = useState(previewAmount)
  const [debouncedDate, setDebouncedDate] = useState(date)
  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedAmount(previewAmount)
      setDebouncedDate(date)
    }, 150)
    return () => clearTimeout(id)
  }, [previewAmount, date])

  const preview = useQuery({
    queryKey: keys.paymentPreview(customerId, debouncedDate, debouncedAmount ?? 0),
    queryFn: () => previewPayment(customerId, { paid_on: debouncedDate, amount: debouncedAmount ?? 0 }),
    enabled: debouncedAmount !== null,
    gcTime: 0,
    retry: false,
  })
  // A refetch the server refuses (a late deletion lowered the Balance) keeps the old answer in the
  // cache: it is no longer drawn, and the field says why without waiting for Save.
  const refusedAsOver = previewFailure(preview.error) === 'above_balance'
  const overBalance =
    refusedAsOver &&
    previewIsCurrent({ amount: debouncedAmount, date: debouncedDate }, { amount: previewAmount, date })
  const shownAmountError = amountError ?? (overBalance ? PAYMENTS_TEXT.amountOverBalance : null)

  const record = useMutation({
    mutationFn: (body: PaymentIn) => recordPayment(customerId, body),
  })
  useEffect(() => onSendingChange(record.isPending), [record.isPending, onSendingChange])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setAmountError(null)
    setDateError(null)
    setMethodRefused(false)
    setOffline(false)
    if (previewAmount === null) {
      const refused = typed === null ? undefined : parseMoneyInput(typed, money.format)
      setAmountError(
        refused?.ok === false && refused.tooManyDecimals
          ? tooManyDecimalsMessage(money.format)
          : PAYMENTS_TEXT.enterValidAmount,
      )
      return
    }
    if (method === null) {
      setMethodRefused(true)
      methodField.current?.focus()
      return
    }
    try {
      const recorded = await record.mutateAsync({ paid_on: date, amount: previewAmount, payment_method_id: method })
      invalidateResource(queryClient, 'payments')
      flash.armAfterLeaving(
        recorded.after.standing === 'owes'
          ? PAYMENTS_TEXT.savedStillOwing(money.money(recorded.after.balance))
          : PAYMENTS_TEXT.saved,
      )
      onDone(recorded.payment.id)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && isPaymentGone(caught.code)) {
        onGone()
      } else if (caught instanceof ApiError) {
        if (caught.code === 'payment.method_required') setMethodRefused(true)
        else if (caught.code === 'payment_method.unavailable') {
          // The method was archived or deleted meanwhile: the form stays and the field keeps the
          // chosen method with the "no longer available" mark until the person picks another.
          if (method !== null) setMethodGone(paymentMethodName(queryClient, method) ?? '')
          void queryClient.invalidateQueries({ queryKey: keys.paymentMethods() })
        }
        else if (caught.code === 'payment.future_date') setDateError(PAYMENTS_TEXT.dateInFuture)
        else setAmountError(amountMessage(caught.code, money.format) ?? GENERIC_REFUSAL)
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setAmountError(GENERIC_REFUSAL)
      }
    }
  }

  return (
    <>
      <div className="encabezado-fila">
        <span ref={titleRef} id={titleId} tabIndex={-1} className="panel__titulo">
          {COMMON_TEXT.recordPayment}
        </span>
        <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={onCancel} />
      </div>
      <span className="cobro__cliente">
        {customer.name}
        {customer.standing === 'owes' && customer.owing_since !== null
          ? owesLine(money.money(customer.balance), formatDateShort(customer.owing_since))
          : ''}
      </span>
        <form className="formulario" onSubmit={(event) => void onSubmit(event)}>
          <label className="campo">
            <span className="campo__rotulo">{COMMON_TEXT.amount}</span>
            <input
              className="campo__input cobro__monto"
              type="text"
              inputMode={moneyInputMode(money.format)}
              autoComplete={phoneAutoComplete}
              value={shownAmount}
              onBlur={() => {
                const parsed = typed === null ? undefined : parseMoneyInput(typed, money.format)
                if (parsed?.ok) setTyped(formatMoneyInput(parsed.value, money.format))
              }}
              onChange={(event) => {
                if (decimals > 0) {
                  const parsed = parseMoneyInput(event.target.value, money.format)
                  setTyped(event.target.value)
                  setAmount(parsed.ok ? parsed.value : null)
                  return
                }
                const native = event.nativeEvent
                const deleting =
                  'inputType' in native && typeof native.inputType === 'string' && native.inputType.startsWith('delete')
                const next = readMoneyInput(event.target.value, deleting ? 'delete' : 'insert')
                if (next === null || Number.isSafeInteger(next)) setAmount(next)
              }}
              required
            />
          </label>
          {balance > 0 && (
            <div className="cobro__todo">
              <Boton variant="link" onClick={() => { setAmount(balance); setTyped(null) }}>
                {PAYMENTS_TEXT.all}{money.money(balance)}
              </Boton>
            </div>
          )}
          {shownAmountError !== null && (
            <span className="campo__error" role="alert">
              {shownAmountError}
            </span>
          )}

          <div className="fecha-fila">
            <span className="fecha-fila__rotulo">{COMMON_TEXT.date}</span>
            <span id={dateTextId} className="fecha-fila__valor">
              {date === '' ? '' : chipDate(date, today, t)}
            </span>
            <input
              className="fecha-fila__input"
              type="date"
              autoComplete={phoneAutoComplete}
              aria-label={COMMON_TEXT.date}
              aria-describedby={dateError === null ? dateTextId : `${dateTextId} ${dateErrorId}`}
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>

          {dateError !== null && (
            <span id={dateErrorId} className="campo__error" role="alert">
              {dateError}
            </span>
          )}

          <div className="cobro__metodo">
            {methodOptions.failure === 'offline' && <SinConexion />}
            <div onClickCapture={methodOptions.failure === null ? undefined : methodOptions.reload}>
              <Selector
                {...methodOptions.selector}
                required
                label={t('common:paymentMethod')}
                value={paymentMethodValue(method)}
                onChange={(next) => {
                  setMethod(paymentMethodOf(next))
                  setMethodRefused(false)
                  setMethodGone(null)
                }}
                fieldRef={methodField}
                selected={method !== null && methodGone !== null ? { value: String(method), label: methodGone } : undefined}
                describedBy={methodRefused || methodGone !== null ? methodErrorId : undefined}
              />
            </div>
            {methodGone !== null ? (
              <FieldRefusal id={methodErrorId}>{t('common:paymentMethodUnavailable')}</FieldRefusal>
            ) : (
              methodRefused && <FieldRefusal id={methodErrorId}>{t('common:chooseHowTheyPaid')}</FieldRefusal>
            )}
          </div>

          {previewAmount !== null && preview.data !== undefined && !refusedAsOver && (
            <div className="campo cobro__resumen">
              <span className="campo__rotulo">{PAYMENTS_TEXT.takenFromOldestDebt}</span>
              {preview.data.applied_to.map((split) => (
                <span key={split.sale_id}>
                  {money.money(split.amount)}{PAYMENTS_TEXT.toTheSaleOf}{formatDateShort(split.sale_date)}
                </span>
              ))}
              {preview.data.after.standing === 'owes' && (
                <span>{PAYMENTS_TEXT.stillOwes}{money.money(preview.data.after.balance)}</span>
              )}
            </div>
          )}

          <SheetActions>
            {offline && <SinConexion />}
            <Boton textOnly="submit" type="submit" disabled={record.isPending}>
              {COMMON_TEXT.save}
            </Boton>
          </SheetActions>
        </form>
    </>
  )
}
