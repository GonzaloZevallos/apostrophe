/**
 * A Customer's type name, the one place it is read (customers.md): the card header and the
 * debtor row both go through here. The Customer types list is fetched only while the Customer
 * types switch is on and the Customer has a type. `undefined` while the list loads, when it
 * fails, for an id no type matches, with the switch off, or with no type.
 *
 * `listWhenUntyped` is the debtor row's one exception: it has always asked for the list while the
 * switch is on, even for a Customer with no type (DebtorRow.test.tsx, "the type shows only while
 * the switch is on and the Customer has one"), and that test is not this part's to change.
 * Without the flag that test fails at DebtorRow.test.tsx:107 (no /customer-types request), so
 * invariant 1 (list only with a type id) holds for the card header and not for the debtor row.
 */

import { useCustomerTypes } from '../../api/customerTypes'
import { useIsVipCustomers } from '../../api/pricingSettings'

export function useCustomerTypeName(
  typeId: number | null,
  { listWhenUntyped = false }: { listWhenUntyped?: boolean } = {},
): string | undefined {
  const switchOn = useIsVipCustomers()
  const types = useCustomerTypes({ enabled: switchOn && (typeId !== null || listWhenUntyped) }).data
  if (!switchOn || typeId === null) return undefined
  return types?.find((item) => item.id === typeId)?.name
}
