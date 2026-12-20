/**
 * The Save key of a Sale in progress: one fresh random key, sent as `save_key` on `POST /api/sales` so a
 * repeat of the same save answers with the first sale instead of making a second. Only `initialDraft` calls
 * it, so the key is born once per Sale in progress. This is the only random call outside the old form's line keys.
 */
export function newSaveKey(): string {
  return crypto.randomUUID()
}
