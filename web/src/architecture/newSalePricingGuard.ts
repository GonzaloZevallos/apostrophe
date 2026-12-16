/**
 * The guard for New sale's one price result. Eight rules over every `.ts`/`.tsx` file of `src/`
 * except `src/architecture/` (comments blanked, so a name in prose is not a use):
 *
 * 1. The cast of a `PricedSale` to `CompleteSale` (the `as` keyword, then the type name) appears only
 *    in `sales/newSalePricing.ts`, test files included: the brand is put on the sale in one place,
 *    so a `CompleteSale` anywhere else was built by `pricedSaleOf`.
 * 2. The identifier `priceSale` appears in a non-test file only in `sales/pricing.ts` (its
 *    definition) and `sales/newSalePricing.ts` (its one caller): no component prices New sale's
 *    Sale by itself.
 * 3. In a non-test file the calls `useNewSaleReads(` and `pricedSaleOf(` appear only in
 *    `sales/useNewSalePricing.ts` and in the file each is defined in; and `NuevaVentaSheet.tsx` and
 *    `NuevaVentaProductos.tsx` never call `useNewSalePricing(`: the host calls the hook, the Sheet takes
 *    its result as props.
 * 4. The cast of a line to `PricedLine` (the `as` keyword, then the type name) appears only in
 *    `sales/saleLines.ts`, test files included: the brand is put on a line in one place, by
 *    `readLinesOf`. The angle-bracket cast (`<PricedLine>x`) is not covered.
 * 5. In a non-test file `readLinesOf(` appears only in `sales/useNewSalePricing.ts` and
 *    `sales/saleLines.ts` (its definition), and `pricedLinesOf(` only in `src/test/pricedLines.ts`.
 *    The test files (`*.test.*`) and `src/test/` are exempt from the `readLinesOf(` part.
 * 6. `sales/saleDraft.ts` has no module specifier (a quoted string) ending in `/format/quantity`,
 *    `/copy/readers`, `/copy/readers/<x>` or `/domain/units`, in an import, an `import type`, an
 *    `export … from`, a multi-line import, a dynamic `import()` or a `require()`: the draft holds a
 *    quantity's text and reads no Unit, no figure and no refusal.
 * 7. In a non-test file under `src/sales/` and `src/screens/ventas/` the names `formatQuantityFigure`,
 *    `parseQuantityInput` and `stepQuantity` appear only in `sales/saleLines.ts`: a line's quantity text is
 *    made, parsed, refused and stepped in one place. The test files (`*.test.*`) and `src/test/` are exempt.
 * 8. In `sales/useNewSalePricing.ts` `productUnitOf(` appears and `.unit` does not: a Product's Unit
 *    is read only by `productUnitOf`, never straight off the Product.
 */

import { withoutComments } from './closingGuards'

const SLASH = '\u002F'
const NEW_SALE_PRICING = ['src', 'sales', 'newSalePricing.ts'].join(SLASH)
const PRICING = ['src', 'sales', 'pricing.ts'].join(SLASH)
const USE_NEW_SALE_PRICING = ['src', 'sales', 'useNewSalePricing.ts'].join(SLASH)
const USE_NEW_SALE_READS = ['src', 'sales', 'useNewSaleReads.ts'].join(SLASH)
const SHEET = ['src', 'screens', 'ventas', 'NuevaVentaSheet.tsx'].join(SLASH)
const PRODUCT_LIST = ['src', 'screens', 'ventas', 'NuevaVentaProductos.tsx'].join(SLASH)
const SALE_DRAFT = ['src', 'sales', 'saleDraft.ts'].join(SLASH)
const SALE_LINES = ['src', 'sales', 'saleLines.ts'].join(SLASH)
const PRICED_LINES_HELPER = ['src', 'test', 'pricedLines.ts'].join(SLASH)
const SALES_DIR = ['src', 'sales', ''].join(SLASH)
const VENTAS_DIR = ['src', 'screens', 'ventas', ''].join(SLASH)
const TEST_DIR = ['src', 'test', ''].join(SLASH)
const ARCHITECTURE = ['src', 'architecture', ''].join(SLASH)

/** The cast, spelled from parts so this file does not itself contain the text it forbids elsewhere. */
const COMPLETE_CAST = new RegExp(['\\bas', '\\s+', 'CompleteSale\\b'].join(''))
const PRICED_LINE_CAST = new RegExp(['\\bas', '\\s+', 'PricedLine\\b'].join(''))
const READ_LINES_CALL = /\breadLinesOf\s*\(/
const QUANTITY_FIGURE = /\bformatQuantityFigure\b/
const QUANTITY_PARSE_OR_STEP = /\b(?:parseQuantityInput|stepQuantity)\b/
/** A quoted module specifier of the quantity modules, for rule 6. */
const QUANTITY_MODULE = /['"`][^'"`\n]*\/(?:format\/quantity|copy\/readers(?:\/[^'"`/\n]+)?|domain\/units)['"`]/
const PRICED_LINES_CALL = /\bpricedLinesOf\s*\(/
const PRICE_SALE = /\bpriceSale\b/
const READS_CALL = /\buseNewSaleReads\s*\(/
const PRICED_SALE_CALL = /\bpricedSaleOf\s*\(/
const HOOK_CALL = /\buseNewSalePricing\s*\(/
const PRODUCT_UNIT_CALL = /\bproductUnitOf\s*\(/
const UNIT_FIELD = /\.unit\b/

/** The files that break a rule, one `path: rule` line each, for a map of path to source. */
export function newSalePricingOffenders(files: Readonly<Record<string, string>>): string[] {
  const offenders: string[] = []
  for (const [rawPath, source] of Object.entries(files)) {
    const path = rawPath.split('\\').join(SLASH).replace(/^\//, '')
    if (!/\.tsx?$/.test(path) || path.startsWith(ARCHITECTURE)) continue
    const code = withoutComments(source)
    if (path !== NEW_SALE_PRICING && COMPLETE_CAST.test(code)) offenders.push(`${path}: cast to CompleteSale`)
    if (path !== SALE_LINES && PRICED_LINE_CAST.test(code)) offenders.push(`${path}: cast to PricedLine`)
    const isTest = /\.test\.tsx?$/.test(path)
    if (!isTest && !path.startsWith(TEST_DIR) && path !== USE_NEW_SALE_PRICING && path !== SALE_LINES) {
      if (READ_LINES_CALL.test(code)) offenders.push(`${path}: readLinesOf call`)
    }
    if (path === SALE_DRAFT && QUANTITY_MODULE.test(code)) {
      offenders.push(`${path}: quantity module import in saleDraft`)
    }
    const inSalesCode = !isTest && !path.startsWith(TEST_DIR) && (path.startsWith(SALES_DIR) || path.startsWith(VENTAS_DIR))
    if (inSalesCode && path !== SALE_LINES && QUANTITY_FIGURE.test(code)) {
      offenders.push(`${path}: formatQuantityFigure`)
    }
    if (inSalesCode && path !== SALE_LINES && QUANTITY_PARSE_OR_STEP.test(code)) {
      offenders.push(`${path}: parseQuantityInput or stepQuantity`)
    }
    if (!isTest && path !== PRICED_LINES_HELPER && PRICED_LINES_CALL.test(code)) {
      offenders.push(`${path}: pricedLinesOf call`)
    }
    if (!isTest && path !== PRICING && path !== NEW_SALE_PRICING && PRICE_SALE.test(code)) {
      offenders.push(`${path}: priceSale`)
    }
    if (!isTest && path !== USE_NEW_SALE_PRICING) {
      if (path !== USE_NEW_SALE_READS && READS_CALL.test(code)) offenders.push(`${path}: useNewSaleReads call`)
      if (path !== NEW_SALE_PRICING && PRICED_SALE_CALL.test(code)) offenders.push(`${path}: pricedSaleOf call`)
    }
    if (path === USE_NEW_SALE_PRICING) {
      if (!PRODUCT_UNIT_CALL.test(code)) offenders.push(`${path}: no productUnitOf call`)
      if (UNIT_FIELD.test(code)) offenders.push(`${path}: reads .unit`)
    }
    if ((path === SHEET || path === PRODUCT_LIST) && HOOK_CALL.test(code)) {
      offenders.push(`${path}: useNewSalePricing call`)
    }
  }
  return offenders
}
