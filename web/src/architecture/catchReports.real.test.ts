/**
 * The catch rule over the real source (`catchReports.ts`). Each pending entry is a catch that
 * does not report yet, one constant per area; a file leaves its list when its catches are
 * fixed, so the lists only shrink. An exemption is a catch that stays silent on purpose.
 */

import { expect, test } from 'vitest'
import { type CatchLists, compareCatches, findUnreportedCatches } from './catchReports'
import { isTestSide } from './closingGuards'

const modules = import.meta.glob(['/src/**/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>
const files = Object.entries(modules)
  .map(([path, content]) => ({ path, content }))
  .filter(({ path }) => !isTestSide(path))

const PROBE = 'A probe that is expected to fail: the failure is the answer.'

const EXEMPT_FILES: CatchLists['exemptFiles'] = {
  '/src/clipboard.ts': { count: 2, reason: PROBE },
  '/src/theme.ts': { count: 3, reason: PROBE },
  '/src/phone/device.ts': { count: 1, reason: PROBE },
  '/src/phone/detectCountry.ts': { count: 1, reason: PROBE },
  '/src/i18n/parity.ts': { count: 1, reason: 'Tooling, not run by the app.' },
  '/src/api/client.ts': {
    count: 1,
    reason:
      'The `.catch(() => ({}))` on a refusal body: a `throw new ApiError` always follows, and importing `report.ts` there would be an import cycle.',
  },
}

const EXEMPT_DIRECTORIES: CatchLists['exemptDirectories'] = {
  '/src/errorReports/': 'The sender itself: a failed report must never cause another.',
  '/src/design/': 'Tooling, not run by the app.',
  '/src/mobile-standard/': 'Tooling, not run by the app.',
}

const PENDING_SALES = {
  '/src/screens/ventas/CollectSheet.tsx': 1,
  '/src/screens/ventas/NuevaVenta.tsx': 1,
  '/src/screens/ventas/NuevaVentaCliente.tsx': 1,
  '/src/sales/useUndoSale.ts': 1,
  '/src/sales/useVoidSale.ts': 1,
  '/src/api/saleSuggestions.ts': 1,
}

const PENDING_CUSTOMERS_AND_SHARED = {
  '/src/screens/clientes/Cobro.tsx': 1,
  '/src/screens/clientes/ClienteFicha.tsx': 1,
  '/src/screens/clientes/CustomerFormCore.tsx': 1,
  '/src/share.ts': 1,
  '/src/components/charts/load.ts': 1,
  '/src/sales/pricing.ts': 1,
  '/src/format/dates.ts': 1,
  '/src/copy/limits.ts': 1,
  '/src/i18n/step.ts': 1,
  '/src/api/businessLogo.ts': 2,
}

const PENDING_SETTINGS_ACCESS_AND_BUSINESS = {
  '/src/screens/settings/AccountGroup.tsx': 1,
  '/src/screens/settings/BusinessGroup.tsx': 3,
  '/src/screens/settings/CatalogMessageForm.tsx': 1,
  '/src/screens/settings/CurrencyAndDecimals.tsx': 1,
  '/src/screens/settings/IntegrationsGroup.tsx': 2,
  '/src/screens/settings/InvitePartner.tsx': 1,
  '/src/screens/settings/PricingGroup.tsx': 1,
}

const PENDING_SETTINGS_LISTS = {
  '/src/screens/settings/CustomerTypeForm.tsx': 1,
  '/src/screens/settings/CustomerTypes.tsx': 1,
  '/src/screens/settings/ExpenseCategoriesEditor.tsx': 3,
  '/src/screens/settings/PaymentMethodForm.tsx': 1,
  '/src/screens/settings/PaymentMethods.tsx': 2,
  '/src/screens/settings/PaymentMethodsArchived.tsx': 1,
  '/src/screens/settings/WithdrawalReasons.tsx': 3,
}

const PENDING_PRODUCTS = {
  '/src/screens/varieties/PriceForm.tsx': 1,
  '/src/screens/varieties/CatalogAttributesForm.tsx': 1,
  '/src/screens/varieties/ThresholdForm.tsx': 1,
  '/src/screens/varieties/useRestore.tsx': 1,
  '/src/screens/varieties/VarietyThresholdSection.tsx': 1,
  '/src/screens/varieties/PriceRows.tsx': 1,
  '/src/screens/varieties/VarietyNameForm.tsx': 1,
  '/src/screens/varieties/RenameForm.tsx': 1,
  '/src/screens/varieties/VarietyRemoval.tsx': 1,
}

const PENDING_STOCK = {
  '/src/screens/EntriesList.tsx': 1,
  '/src/screens/StockEntryForm.tsx': 2,
  '/src/screens/withdrawals/WithdrawalDetail.tsx': 1,
  '/src/screens/withdrawals/WithdrawalForm.tsx': 2,
  '/src/screens/usePublishCatalog.ts': 1,
  '/src/screens/varieties/usePublishFromProducts.ts': 1,
}

const PENDING_GETTING_IN_AND_ONBOARDING = {
  '/src/screens/Entrar.tsx': 1,
  '/src/screens/Invitacion.tsx': 2,
  '/src/screens/Reset.tsx': 2,
  '/src/screens/CambiarContrasena.tsx': 1,
  '/src/screens/onboarding/useOnboardingWrite.tsx': 1,
  '/src/screens/onboarding/useVarietyWithPrice.ts': 3,
  '/src/screens/onboarding/OnboardingRoutes.tsx': 1,
  '/src/screens/onboarding/VarietyStep.tsx': 1,
  '/src/screens/onboarding/StockStep.tsx': 1,
  '/src/screens/onboarding/OnboardingStep.tsx': 1,
}

const LISTS: CatchLists = {
  exemptFiles: EXEMPT_FILES,
  exemptDirectories: EXEMPT_DIRECTORIES,
  pending: [
    PENDING_SALES,
    PENDING_CUSTOMERS_AND_SHARED,
    PENDING_SETTINGS_ACCESS_AND_BUSINESS,
    PENDING_SETTINGS_LISTS,
    PENDING_PRODUCTS,
    PENDING_STOCK,
    PENDING_GETTING_IN_AND_ONBOARDING,
  ],
}

test('the scan reads the real front source', () => {
  const scanned = files.map(({ path }) => path)

  expect(scanned.length).toBeGreaterThan(50)
  expect(scanned).toEqual(
    expect.arrayContaining(['/src/screens/Gastos.tsx', '/src/screens/expenses/ExpenseForm.tsx', '/src/api/client.ts']),
  )
})

test('every catch reports, throws, is exempt with a reason or is on a pending list', () => {
  expect(compareCatches(findUnreportedCatches(files), LISTS)).toEqual([])
})
