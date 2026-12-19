/**
 * `NewSaleSheetHost` (unrouted) while Collect saves, at the plan's seam: back is held with no question
 * during the save and lands on the origin with the toast when it is recorded; a save that fails on the
 * network keeps the Sale in progress whole, shows the Offline notice and lets back ask once; a recorded
 * save refreshes the list it leaves to (and never the Panel). Testing Library over `test/newSaleHost.tsx`,
 * `fetch` faked, the `POST /sales` held or rejected by the harness. Collect's own failure notices are in
 * `CollectSheet.test.tsx`.
 */

import { type QueryClient, useQuery } from '@tanstack/react-query'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { get } from '../../api/client'
import ContentArea from '../../components/ContentArea'
import { keys } from '../../api/keys'
import { SALES } from '../../routes'
import { addLine, back, depthOf, type Harness, json, mountHost, saleQuestion } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const collectDialog = () => screen.queryByRole('dialog', { name: /^The sale/ })
const OFFLINE = "You're offline"
const NOT_SAVED = 'The sale was not saved. Your lines are kept, so try again.'

/** A line, Collect and Cash; resolves with the dialog's own Collect button ready to tap. */
async function openCollectWithCash(h: Harness): Promise<void> {
  await addLine(h)
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
  await h.user.click(await within(dialog).findByRole('button', { name: /^How they pay/ }))
  await h.user.click(await screen.findByRole('button', { name: 'Cash' }))
}

const tapCollect = (h: Harness) =>
  h.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))

/** Records whether the leave question was ever in the document, even for one frame. */
function watchQuestion(): { seen: () => boolean; stop: () => void } {
  let seen = false
  const check = () => {
    if (document.body.textContent?.includes('Discard the sale?') === true || screen.queryByRole('alertdialog') !== null) seen = true
  }
  const observer = new MutationObserver(check)
  observer.observe(document.body, { subtree: true, childList: true, characterData: true })
  return { seen: () => seen, stop: () => observer.disconnect() }
}

describe('back while Collect saves', () => {
  test('is held with no question and no navigation; the release lands on the origin with the toast', async () => {
    const h = mountHost({ save: 'held', sales: <ContentArea as="main"><h1>Sales list</h1></ContentArea> })
    await openCollectWithCash(h)
    await tapCollect(h)
    await screen.findByRole('button', { name: 'Saving…' })
    const before = h.router.state.location
    const watcher = watchQuestion()

    await back(h)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(watcher.seen()).toBe(false)
    expect(saleQuestion()).toBeNull()
    expect(h.router.state.location).toBe(before)
    expect(depthOf(h)).toBe(1)
    expect(collectDialog()).toBeInTheDocument()
    expect(h.saves).toHaveLength(1)

    await act(async () => h.answerSave(json(201, { id: 55 })))
    await waitFor(() => expect(h.router.state.location.pathname).toBe(SALES))
    expect(await screen.findByRole('status')).toHaveTextContent('Sale to No customer saved')
    watcher.stop()
    expect(watcher.seen()).toBe(false)
    expect(h.saves).toHaveLength(1)
  })
})

describe('a save that fails on the network', () => {
  test('shows the Offline notice, keeps the Sale in progress whole, and back asks "Discard the sale?" once', async () => {
    const h = mountHost({ save: 'held' })
    await openCollectWithCash(h)
    await h.user.click(screen.getByRole('button', { name: /^Date, shipping and note/ }))
    await h.user.type(screen.getByLabelText('Note'), 'Leave at the door')
    await h.user.type(screen.getByLabelText('Shipping charged'), '300')
    await h.user.type(screen.getByRole('textbox', { name: 'Received' }), '9000')
    const shipping = (screen.getByLabelText('Shipping charged') as HTMLInputElement).value
    expect(shipping).toMatch(/300/)
    const date = (screen.getByLabelText('Date') as HTMLInputElement).value
    await tapCollect(h)
    await screen.findByRole('button', { name: 'Saving…' })
    await act(async () => h.answerSave('network'))

    expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
    expect(screen.queryByText(NOT_SAVED)).toBeNull()
    expect(screen.getByLabelText('Note')).toHaveValue('Leave at the door')
    expect(screen.getByLabelText('Shipping charged')).toHaveValue(shipping)
    expect(screen.getByLabelText('Date')).toHaveValue(date)
    expect(screen.getByRole('textbox', { name: 'Received' })).toHaveValue('9000')
    expect(screen.getByRole('button', { name: /^How they pay/ })).toHaveTextContent('Cash')
    const collect = within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ })
    expect(collect).toBeEnabled()

    await back(h)
    await waitFor(() => expect(collectDialog()).toBeNull())
    expect(saleQuestion()).toBeNull()
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()

    await back(h)
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
    expect(screen.getAllByText('Discard the sale?')).toHaveLength(1)
    expect(h.router.state.location.pathname).not.toBe(SALES)
    expect(h.saves).toHaveLength(1)
  })

  test('a retry after the failure is one more request and clears the notice', async () => {
    const h = mountHost({ save: 'held' })
    await openCollectWithCash(h)
    await tapCollect(h)
    await screen.findByRole('button', { name: 'Saving…' })
    await act(async () => h.answerSave('network'))
    await screen.findByText(OFFLINE)

    await tapCollect(h)
    await screen.findByRole('button', { name: 'Saving…' })
    expect(screen.queryByText(OFFLINE)).toBeNull()
    expect(h.saves).toHaveLength(2)
    await act(async () => h.answerSave(json(201, { id: 55 })))
    await waitFor(() => expect(h.router.state.location.pathname).toBe(SALES))
  })
})

const RANGE = ['2026-10-01', '2026-10-31'] as const

/** A Sales list that reads `GET /sales` once and stays fresh until it is invalidated, as the cached list does. */
function SalesList() {
  const query = useQuery({
    queryKey: keys.sales(...RANGE),
    queryFn: () => get<{ id: number; label: string }[]>('/sales?list'),
    staleTime: Infinity,
  })
  return (
    <ContentArea as="main">
      <h1>Sales list</h1>
      <ul>
        {(query.data ?? []).map((row) => (
          <li key={row.id}>{row.label}</li>
        ))}
      </ul>
    </ContentArea>
  )
}

describe('a recorded save refreshes what it changed', () => {
  const seed = (client: QueryClient) => {
    client.setQueryData(keys.sales(...RANGE), [{ id: 1, label: 'Old row' }])
    client.setQueryData(keys.stockEntryList(), { stale: true })
    client.setQueryData(keys.saleFormSuggestions('2020-01-01'), { stale: true })
    client.setQueryData(keys.panel(), { today: 1 })
  }

  test('GET /sales is requested again, the new row shows, and the Panel is neither refetched nor invalidated', async () => {
    let reads = 0
    let rows = [{ id: 1, label: 'Old row' }]
    const h = mountHost({
      sales: <SalesList />,
      serve: (url, init) => {
        if (url === '/sales?list' && (init?.method ?? 'GET') === 'GET') {
          reads += 1
          return json(200, rows)
        }
        if (url === '/sales' && init?.method === 'POST') rows = [...rows, { id: 55, label: 'New row' }]
        return undefined
      },
    })
    seed(h.client)
    await openCollectWithCash(h)
    await tapCollect(h)
    await waitFor(() => expect(h.router.state.location.pathname).toBe(SALES))
    expect(await screen.findByText('New row')).toBeInTheDocument()
    expect(reads).toBe(1)
    expect(h.client.getQueryState(keys.panel())?.isInvalidated).toBe(false)
    expect(h.client.getQueryData(keys.panel())).toEqual({ today: 1 })
    expect(h.client.getQueryState(keys.stockEntryList())?.isInvalidated).toBe(true)
    expect(h.client.getQueryState(keys.saleFormSuggestions('2020-01-01'))?.isInvalidated).toBe(true)
  })

  test('with that refetch held, the toast and the navigation still happen first', async () => {
    let release: (response: Response) => void = () => undefined
    const h = mountHost({
      sales: <SalesList />,
      serve: (url, init) => {
        if (url === '/sales?list' && (init?.method ?? 'GET') === 'GET') {
          return new Promise<Response>((resolve) => (release = resolve)) as unknown as Response
        }
        return undefined
      },
    })
    seed(h.client)
    await openCollectWithCash(h)
    await tapCollect(h)
    await waitFor(() => expect(h.router.state.location.pathname).toBe(SALES))
    expect(await screen.findByRole('status')).toHaveTextContent('Sale to No customer saved')
    expect(screen.getByText('Old row')).toBeInTheDocument()
    await act(async () => release(json(200, [{ id: 55, label: 'New row' }])))
    expect(await screen.findByText('New row')).toBeInTheDocument()
  })

  test('a save that fails refreshes nothing', async () => {
    let reads = 0
    const h = mountHost({
      save: 'network',
      sales: <SalesList />,
      serve: (url) => {
        if (url === '/sales?list') reads += 1
        return undefined
      },
    })
    seed(h.client)
    await openCollectWithCash(h)
    await tapCollect(h)
    await screen.findByText(OFFLINE)
    expect(reads).toBe(0)
    expect(h.client.getQueryState(keys.sales(...RANGE))?.isInvalidated).toBe(false)
    expect(h.client.getQueryState(keys.stockEntryList())?.isInvalidated).toBe(false)
  })
})
