/**
 * Publish of the Telegram catalog (`POST /pinned-catalog/publish`), the one place that sends
 * it: the failure mapping, the text of the "Catalog published" toast and the refresh of
 * everything under the `pinnedCatalog` prefix live here. `publish` returns how it ended and
 * never rejects; each screen draws that result.
 *
 * A refusal with a known code reads that code's text, any other refusal and any other error
 * read the generic one, and a lost connection is `offline`. The pin's status follows the last
 * attempt, so the prefix is invalidated whether the publish worked or not.
 */

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ApiError, NetworkError, post } from '../api/client'
import { invalidateResource } from '../api/keys'
import type { PinnedCatalog } from '../api/pinnedCatalog'
import { PINNED_CATALOG_REFUSAL_OVERRIDES, resolveOverride } from '../api/refusals'
import type { SuccessToast } from '../components/AvisoExito'
import { PINNED_CATALOG_TEXT } from '../copy/pinnedCatalog'
import { GENERIC_REFUSAL_MESSAGE } from '../copy/settings'
import { reportUnexpected } from '../errorReports/report'
import { refusalText } from '../i18n/refusalKeys'

export type PublishResult =
  | { kind: 'published'; text: SuccessToast }
  | { kind: 'refused'; text: string }
  | { kind: 'offline' }
  | { kind: 'failed'; text: string }

export interface PublishCatalog {
  publish: () => Promise<PublishResult>
  publishing: boolean
}

const PUBLISHED_TOAST: SuccessToast = PINNED_CATALOG_TEXT.catalogPublished

export function usePublishCatalog(): PublishCatalog {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [publishing, setPublishing] = useState(false)

  async function publish(): Promise<PublishResult> {
    setPublishing(true)
    try {
      await post<PinnedCatalog>('/pinned-catalog/publish')
      return { kind: 'published', text: PUBLISHED_TOAST }
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError) {
        const refusal = resolveOverride(PINNED_CATALOG_REFUSAL_OVERRIDES, caught.code)
        return {
          kind: 'refused',
          text: refusal === undefined ? GENERIC_REFUSAL_MESSAGE : refusalText(t, refusal),
        }
      }
      if (caught instanceof NetworkError) return { kind: 'offline' }
      return { kind: 'failed', text: GENERIC_REFUSAL_MESSAGE }
    } finally {
      setPublishing(false)
      // A failed publish records its failure server-side too, so the status follows the
      // last attempt: refetch on every path.
      invalidateResource(queryClient, 'pinnedCatalog')
    }
  }

  return { publish, publishing }
}
