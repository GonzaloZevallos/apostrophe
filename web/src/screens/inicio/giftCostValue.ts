import type { PanelGiftCost } from '../../api/panel'
import { INICIO_TEXT } from '../../copy/inicio'
import type { MoneyFormatter } from '../../format/money'

/** The Gifts' cost as the "You gave away" figure reads it: the Money amount, or "without
 * cost" when every gram given is still pending (`amount` is `null`), never a Money zero for
 * an unknown. The only place that figure is turned into text. */
export function giftCostValue(gift: PanelGiftCost, money: MoneyFormatter): string {
  return gift.amount === null ? INICIO_TEXT.giftsWithoutCost : money.money(gift.amount)
}
