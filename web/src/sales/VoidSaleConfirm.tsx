/**
 * The Void question of one Sale and its lines (`sale-detail.md`, "La confirmación de Void"). `sale`
 * is the Sale read for this question; how it is deleted belongs to whoever draws it.
 */

import type { TFunction } from 'i18next'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { SaleDetail } from '../api/sales'
import ConfirmDialog from '../components/ConfirmDialog'
import { SALES_TEXT } from '../copy/sales'
import { isUnit, type Unit } from '../domain/units'
import { formatDateShort } from '../format/dates'
import type { MoneyFormatter } from '../format/money'
import { useMoney } from '../format/moneyContext'
import { formatQuantityByUnit } from '../format/quantity'

/** What goes back to Stock, one figure per Unit in server order, or null when any entry cannot be
 * read (not an object, a quantity that is not a number, a Unit that is not one of the seven):
 * the confirmation then says it without a figure rather than invent one. Never throws. */
function stockBackText(value: unknown): string | null {
  if (!Array.isArray(value)) return null
  const list: readonly unknown[] = value
  const entries: { unit: Unit; quantity: number }[] = []
  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) return null
    if (!('quantity' in entry) || !('unit' in entry)) return null
    const { quantity, unit } = entry
    if (typeof quantity !== 'number' || !isUnit(unit)) return null
    entries.push({ unit, quantity })
  }
  return formatQuantityByUnit(entries)
}

function deleteTitle(sale: SaleDetail, money: MoneyFormatter): string {
  const total = money.money(sale.total)
  const day = formatDateShort(sale.date)
  const quantity = stockBackText(sale.total_quantity_by_unit)
  if (quantity === null || quantity === '') return SALES_TEXT.deleteSaleConfirmNoQuantity(total, day)
  return SALES_TEXT.deleteSaleConfirm(total, day, quantity)
}

/** The On-the-spot payment deleted with the Sale, from `void_effect`, or null when it cannot be
 * read: not a finite number above 0 that also shows above zero, or no method name. Never throws. */
function onTheSpotPayment(voidEffect: unknown, money: MoneyFormatter): { amount: string; method: string } | null {
  if (typeof voidEffect !== 'object' || voidEffect === null || !('on_the_spot' in voidEffect)) return null
  const payment = voidEffect.on_the_spot
  if (typeof payment !== 'object' || payment === null) return null
  if (!('amount' in payment) || !('method' in payment)) return null
  const { amount, method } = payment
  // Checked before any formatter sees it: `magnitude` throws on NaN and Infinity.
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return null
  if (typeof method !== 'string' || method.trim() === '') return null
  const shown = money.magnitude(amount)
  return shown === money.magnitude(0) ? null : { amount: shown, method }
}

/** How the Customer's Balance ends up without the Sale, as the finished line from
 * `void_effect.balance_after`, or null when it cannot be read: no Customer name, no finite figure,
 * a standing that is none of the three, or an owes or credit figure that shows as zero. The
 * standing chooses the sentence, never the figure's sign. Never throws. */
function balanceAfterLine(customer: unknown, voidEffect: unknown, money: MoneyFormatter, t: TFunction): string | null {
  if (typeof customer !== 'object' || customer === null || !('name' in customer)) return null
  const { name } = customer
  if (typeof name !== 'string' || name.trim() === '') return null
  if (typeof voidEffect !== 'object' || voidEffect === null || !('balance_after' in voidEffect)) return null
  const after = voidEffect.balance_after
  if (typeof after !== 'object' || after === null) return null
  if (!('balance' in after) || !('standing' in after)) return null
  const { balance, standing } = after
  // Checked before any formatter sees it: `magnitude` throws on NaN and Infinity.
  if (typeof balance !== 'number' || !Number.isFinite(balance)) return null
  if (standing === 'settled') return t('sales:detail.confirm.willOweNothing', { customer: name })
  if (standing !== 'owes' && standing !== 'credit') return null
  const amount = money.magnitude(balance)
  if (amount === money.magnitude(0)) return null
  if (standing === 'owes') return t('sales:detail.confirm.willOwe', { customer: name, amount })
  return t('sales:detail.confirm.willHaveCredit', { customer: name, amount })
}

export interface VoidSaleConfirmProps {
  sale: SaleDetail
  onConfirm: () => void
  onCancel: () => void
  returnFocusTo: RefObject<HTMLElement | null>
}

export default function VoidSaleConfirm({ sale, onConfirm, onCancel, returnFocusTo }: VoidSaleConfirmProps) {
  const money = useMoney()
  const { t } = useTranslation()
  const payment = onTheSpotPayment(sale.void_effect, money)
  const paymentLine = payment === null ? [] : [t('sales:detail.confirm.paymentDeleted', payment)]
  const balanceLine = balanceAfterLine(sale.customer, sale.void_effect, money, t)

  return (
    <ConfirmDialog
      title={deleteTitle(sale, money)}
      detail={[...paymentLine, ...(balanceLine === null ? [] : [balanceLine]), t('common:cannotUndo')]}
      confirmText={t('sales:detail.yesVoid')}
      cancelText={t('common:noKeep')}
      onConfirm={onConfirm}
      onCancel={onCancel}
      returnFocusTo={returnFocusTo}
    />
  )
}
