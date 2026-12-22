/**
 * The rules of the price form's Bulk step rows (`docs/product/bulk-steps.md`).
 */

/** A row as typed. */
export type BulkStepRow = { readonly minimum: string; readonly price: string }

const MAX_BULK_STEPS = 5

const blankRow = (): BulkStepRow => ({ minimum: '', price: '' })

/** A field of only spaces is blank. */
function isBlank(row: BulkStepRow): boolean {
  return row.minimum.trim() === '' && row.price.trim() === ''
}

/** The rows plus one blank row; unchanged when the list is full. */
export function addBulkStep(rows: readonly BulkStepRow[]): readonly BulkStepRow[] {
  return rows.length >= MAX_BULK_STEPS ? rows : [...rows, blankRow()]
}

/** The rows without the one at `index`; removing the only row leaves one blank row. */
export function removeBulkStep(rows: readonly BulkStepRow[], index: number): readonly BulkStepRow[] {
  const rest = rows.filter((_row, at) => at !== index)
  return rest.length === 0 ? [blankRow()] : rest
}

/** Whether the list differs from a single blank row. */
export function bulkStepsChanged(rows: readonly BulkStepRow[]): boolean {
  return rows.length !== 1 || !rows.every(isBlank)
}
