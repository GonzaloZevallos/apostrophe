/**
 * Puts the signed-in business in a state where "Publish catalog" can publish: the Bot settings
 * saved and tested, through the real API with the page's own session, against the e2e backend's
 * `E2eTelegram` (`tests/e2e_app.py`): never `page.route`, never a real token. The catalog must also
 * have something to offer (a priced variety with stock): `seedRecords` makes one.
 */

import { FRONT_HEADER } from '../../src/api/frontHeader.js'
import type { Page } from '@playwright/test'

/** The e2e bot's one started private chat: only a send to it, or to an `@channel`, is accepted. */
const STARTED_CHAT = '111111'
const CHANNEL = '@catalogo_e2e'
const TOKEN = '123456:fake-token-for-e2e'

export async function readyToPublish(page: Page): Promise<void> {
  const tested = await page.request.post('/pinned-catalog/test', {
    headers: FRONT_HEADER,
    data: { token: TOKEN, own_chat: STARTED_CHAT, channel_chat: CHANNEL },
  })
  if (!tested.ok()) throw new Error(`POST /pinned-catalog/test answered ${tested.status()}`)
  const readiness: { can_publish: boolean } = await (await page.request.get('/pinned-catalog')).json()
  if (!readiness.can_publish) throw new Error('the business is still not publishable after the Test send')
}
