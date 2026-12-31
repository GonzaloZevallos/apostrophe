/**
 * The Collect Sheet's "already saved" notice at the component seam: the harness mounts `CollectSheet`
 * with `fetch` faked, and `sales/saveKey` is not mocked, so the real Save key of the draft is sent.
 */

import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SALES_TEXT } from '../../copy/sales'
import type { PricedSale } from '../../sales/pricing'
import { casePricing, renderCollect, type RenderedCollect } from '../../test/collectHarness'
import { METHODS_ANSWER } from '../../test-payment-methods'

const PRICING = { rule: 'list' as const, pricePerGram: 1000, lineTotal: 2500, customerTypeId: null }
const PRICED: PricedSale = {
  lines: [{ id: 'l1', gift: false, gramsHundredths: 250, pricing: PRICING }],
  totals: { goods: 2500, shippingCharged: 500, total: 3000, gramsSoldHundredths: 250, gramsGiftedHundredths: 0 },
}
const OFFLINE = "You're offline"

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

let rendered: RenderedCollect | null = null
let answers: (() => Response | Promise<Response>)[] = []
let posted: { save_key: unknown }[] = []

function mount(): void {
  rendered = renderCollect({
    ...casePricing(PRICED),
    proposal: 1,
    fetch: (path, init) => {
      if (path === '/api/payment-methods') return json(200, METHODS_ANSWER)
      if ((init?.method ?? 'GET') !== 'POST' || path !== '/sales') return undefined
      posted.push(JSON.parse(String(init?.body)) as { save_key: unknown })
      return (answers.shift() ?? (() => json(201, { id: 55 })))()
    },
  })
}

const collect = () => screen.getByRole('button', { name: /^Collect/ })
const ready = () => waitFor(() => expect(collect()).toBeEnabled())

beforeEach(() => {
  answers = []
  posted = []
})
afterEach(() => {
  rendered = null
  vi.unstubAllGlobals()
  onlineManager.setOnline(true)
})

test('a 409 for a used Save key shows the already-saved notice, not the not-saved text, and the lines stay', async () => {
  answers = [() => json(409, { code: 'sale.key_already_used' })]
  const user = userEvent.setup()
  mount()
  await ready()
  await user.click(collect())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(SALES_TEXT.saleKeyAlreadyUsed)
  // It is in the place kept for it, which is what sits right before the button.
  expect(collect().previousElementSibling).toContainElement(alert)
  expect(screen.queryByText(SALES_TEXT.saleNotSaved)).not.toBeInTheDocument()
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  expect(screen.getByText(SALES_TEXT.collectTitle(1))).toBeInTheDocument()
  expect(rendered?.draft().state.lines).toHaveLength(1)
})

test('the next Collect clears the notice, and the same 409 brings it back with the same Save key', async () => {
  let release: () => void = () => undefined
  answers = [
    () => json(409, { code: 'sale.key_already_used' }),
    () =>
      new Promise<Response>((resolve) => {
        release = () => resolve(json(409, { code: 'sale.key_already_used' }))
      }),
  ]
  const user = userEvent.setup()
  mount()
  await ready()
  await user.click(collect())
  await screen.findByText(SALES_TEXT.saleKeyAlreadyUsed)

  // The second attempt is held, so the cleared notice is observable while it waits.
  await user.click(collect())
  await waitFor(() => expect(screen.queryByText(SALES_TEXT.saleKeyAlreadyUsed)).not.toBeInTheDocument())
  expect(posted).toHaveLength(2)
  act(() => release())
  expect(await screen.findByText(SALES_TEXT.saleKeyAlreadyUsed)).toBeInTheDocument()

  expect(typeof posted[0]?.save_key).toBe('string')
  expect(posted[0]?.save_key).not.toBe('')
  expect(posted[1]?.save_key).toBe(posted[0]?.save_key)
})

test('a 422 for an invalid Save key shows the not-saved text and not the already-saved notice', async () => {
  answers = [() => json(422, { code: 'sale.save_key_invalid' })]
  const user = userEvent.setup()
  mount()
  await ready()
  await user.click(collect())
  expect(await screen.findByText(SALES_TEXT.saleNotSaved)).toBeInTheDocument()
  expect(screen.queryByText(SALES_TEXT.saleKeyAlreadyUsed)).not.toBeInTheDocument()
})
