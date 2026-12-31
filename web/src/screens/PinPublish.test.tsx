/**
 * `PinPublish` at the screen seam: Publicar's disabled reason and the link to Integraciones
 * come only from `publish_blocked_by`; the status line never shows the link and never
 * disables Publicar. The API is faked at `fetch`.
 */

import { SETTINGS_INTEGRATIONS } from '../routes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { PINNED_CATALOG_REASON_LABEL } from '../api/refusals'
import { copyProblems, measure } from '../copy/limits'
import PinPublish from './PinPublish'
import { LIMITED_COPY as PRODUCTS_COPY } from '../copy/productsPublish'
import { expectIconAndTextRule } from '../test/iconAndTextRule'
import * as pinPublishMessages from '../copy/pinnedCatalog'
import type { PinReason } from '../api/refusals'
import {
  INTEGRATIONS_LINK_WORD,
  LIMITED_COPY,
  LONG_REFUSALS,
  OUT_OF_DATE_LINES,
  NOT_READY_LINE,
  CHANNEL_MISSING_LINE,
} from '../copy/pinnedCatalog'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const UP_TO_DATE = { state: 'up_to_date', reason: null, last_published_on: '2026-09-29' }

function renderPin(
  pinned: unknown,
  overrides?: (url: string, init?: RequestInit) => Response | Promise<Response> | undefined,
  props: { sendsTheAppsText?: boolean } = {},
) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) =>
    Promise.resolve(overrides?.(url, init) ?? jsonResponse(200, pinned)),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PinPublish {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const realSetTimeout = globalThis.setTimeout

/** Lets pending promises settle on the real clock, so a faked clock does not move. */
async function flush() {
  await act(async () => {
    await new Promise((resolve) => realSetTimeout(resolve, 20))
  })
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

test('not_tested disables Publicar, says why and links to Integraciones', async () => {
  renderPin({ can_publish: false, publish_blocked_by: 'not_tested', status: null })

  expect(await screen.findByRole('button', { name: 'Publish' })).toBeDisabled()
  expect(screen.getByText(/Test it first to see how it looks/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Integrations' })).toHaveAttribute(
    'href',
    SETTINGS_INTEGRATIONS,
  )
})

test('channel_missing disables Publicar, says the channel is missing and links to Integraciones', async () => {
  renderPin({ can_publish: false, publish_blocked_by: 'channel_missing', status: null })

  expect(await screen.findByRole('button', { name: 'Publish' })).toBeDisabled()
  expect(screen.getByText(/The channel is missing: enter it in/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Integrations' })).toHaveAttribute(
    'href',
    SETTINGS_INTEGRATIONS,
  )
})

test('null enables Publicar and shows neither reason nor link', async () => {
  renderPin({ can_publish: true, publish_blocked_by: null, status: UP_TO_DATE })

  expect(await screen.findByRole('button', { name: 'Publish' })).toBeEnabled()
  expect(screen.queryByRole('link', { name: 'Integrations' })).not.toBeInTheDocument()
  expect(screen.queryByText(/Test it first/)).not.toBeInTheDocument()
  expect(screen.getByText('Up to date')).toBeInTheDocument()
  expect(screen.getByText(/The last one was on 29\/09/)).toBeInTheDocument()
})

test.each([
  ['telegram_unreachable', 'Telegram did not respond'],
  ['bot_cannot_post', 'The bot cannot post in the channel'],
  ['message_gone', 'The pinned message is gone: publish it again'],
  ['missing_publish', 'It still has to be published with the new bot or channel'],
  ['too_long', 'It is too long for Telegram: shorten aromas or hide products.'],
] as const)(
  'Out of date for %s reads its reason, shows no link and keeps Publish enabled',
  async (reason, text) => {
    renderPin({
      can_publish: true,
      publish_blocked_by: null,
      status: { state: 'out_of_date', reason, last_published_on: '2026-09-29' },
    })

    expect(await screen.findByText('Out of date')).toBeInTheDocument()
    expect(screen.getByText(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Integrations' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled()
  },
)

test('missing_publish shows no "The last one was" line', async () => {
  renderPin({
    can_publish: true,
    publish_blocked_by: null,
    status: { state: 'out_of_date', reason: 'missing_publish', last_published_on: null },
  })

  expect(await screen.findByText('Out of date')).toBeInTheDocument()
  expect(screen.queryByText(/The last one was/)).not.toBeInTheDocument()
})

test('Publicar on success shows "Catalog published" and refetches the status', async () => {
  const fetchMock = renderPin(
    { can_publish: true, publish_blocked_by: null, status: UP_TO_DATE },
    (url, init) =>
      url === '/pinned-catalog/publish' && init?.method === 'POST'
        ? jsonResponse(200, { can_publish: true, publish_blocked_by: null, status: UP_TO_DATE })
        : undefined,
  )

  await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))

  expect(await screen.findByText('Catalog published')).toBeInTheDocument()
  const gets = fetchMock.mock.calls.filter(([url, init]) => url === '/pinned-catalog' && init?.method !== 'POST')
  expect(gets.length).toBeGreaterThanOrEqual(2)
})

test('a failed Publicar shows its fixed reason', async () => {
  renderPin({ can_publish: true, publish_blocked_by: null, status: UP_TO_DATE }, (url, init) =>
    url === '/pinned-catalog/publish' && init?.method === 'POST'
      ? jsonResponse(422, { detail: 'refused', code: 'pinned_catalog.bot_cannot_post' })
      : undefined,
  )

  await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('The bot cannot post in the channel')
})

test('the blocked lines and the out-of-date reasons are the registered, measured bindings', async () => {
  renderPin({ can_publish: false, publish_blocked_by: 'not_tested', status: null })
  await screen.findByRole('button', { name: 'Publish' })
  expect(screen.getByText(/Test it first to see how it looks/).textContent).toBe(NOT_READY_LINE)

  const registered = LIMITED_COPY.map((entry) => entry.text)
  expect(registered).toContain(NOT_READY_LINE)
  expect(registered).toContain(CHANNEL_MISSING_LINE)
  for (const line of Object.values(OUT_OF_DATE_LINES)) {
    expect(registered.includes(line) || LONG_REFUSALS.includes(line)).toBe(true)
  }
  for (const entry of LIMITED_COPY) expect(measure(entry.text)).toBeLessThanOrEqual(80)
  expect(INTEGRATIONS_LINK_WORD).toBe('Integrations')
})

test('channel_missing renders the registered line, link word included', async () => {
  renderPin({ can_publish: false, publish_blocked_by: 'channel_missing', status: null })
  await screen.findByRole('button', { name: 'Publish' })
  expect(screen.getByText(/The channel is missing/).textContent).toBe(CHANNEL_MISSING_LINE)
})

test.each(Object.keys(PINNED_CATALOG_REASON_LABEL) as PinReason[])(
  'out_of_date with %s renders exactly its registered line, and that line fits or is listed',
  async (reason) => {
    renderOutOfDate(reason)
    await screen.findByRole('button', { name: 'Publish' })
    const shown = document.querySelector('.catalogo__publicar-estado')?.textContent
    const line = OUT_OF_DATE_LINES[reason]
    expect(shown).toBe(line)
    expect(line.startsWith('Out of date · ')).toBe(true)
    if (measure(line) > 80) {
      expect(LONG_REFUSALS).toContain(line)
      expect(LIMITED_COPY.map((entry) => entry.text)).not.toContain(line)
    } else {
      expect(LIMITED_COPY.map((entry) => entry.text)).toContain(line)
    }
  },
)

test('the line a reason makes, as shown in English, fits 80: nothing is listed as long', () => {
  const line = OUT_OF_DATE_LINES.too_long
  expect(measure(line)).toBeLessThanOrEqual(80)
  expect(LONG_REFUSALS).toEqual([])
  expect(copyProblems('pinPublishMessages', pinPublishMessages)).toEqual([])
})

function renderOutOfDate(reason: PinReason) {
  return renderPin({
    can_publish: true,
    publish_blocked_by: null,
    status: { state: 'out_of_date', reason, last_published_on: null },
  })
}

test('"Out of date" carries the hidden attention icon beside its reason; "Up to date" carries none', async () => {
  renderOutOfDate('message_gone')
  const title = await screen.findByText('Out of date')
  const box = title.closest('.catalogo__publicar-estado') as HTMLElement

  expect(box.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(box).toHaveTextContent('Out of date · The pinned message is gone: publish it again')
  expectIconAndTextRule(document.body)
})

test('Up to date has no attention icon, and Publish is icon + text with its icon hidden', async () => {
  renderPin({ can_publish: true, publish_blocked_by: null, status: UP_TO_DATE })

  const title = await screen.findByText('Up to date')
  expect(title.closest('.catalogo__publicar-estado')?.querySelector('svg')).toBeNull()
  const publish = screen.getByRole('button', { name: 'Publish' })
  expect(publish).toHaveTextContent('Publish')
  expect(publish.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expectIconAndTextRule(document.body)
})

const APPS_TEXT_LINE = "Publish sends the app's text, not your edit."

/** Whether `later` comes after `earlier` in the document. */
function follows(earlier: Element, later: Element): boolean {
  return (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

test('without the prop, the line about the app text is absent', async () => {
  renderPin({ can_publish: true, publish_blocked_by: null, status: UP_TO_DATE })

  await screen.findByRole('button', { name: 'Publish' })
  expect(screen.queryByText(APPS_TEXT_LINE)).not.toBeInTheDocument()
})

test('with the prop, the line stands under Publish and is registered as help', async () => {
  renderPin({ can_publish: true, publish_blocked_by: null, status: UP_TO_DATE }, undefined, {
    sendsTheAppsText: true,
  })

  const publish = await screen.findByRole('button', { name: 'Publish' })
  const line = screen.getByText(APPS_TEXT_LINE)
  expect(follows(publish, line)).toBe(true)
  expect(line).toHaveClass('campo__ayuda')
  expect(publish).toBeEnabled()
  expect(PRODUCTS_COPY).toContainEqual({ kind: 'help', key: 'products:publish.sendsTheAppsText' })
})

test('when Publish is blocked, the line comes after the reason', async () => {
  renderPin({ can_publish: false, publish_blocked_by: 'not_tested', status: null }, undefined, {
    sendsTheAppsText: true,
  })

  expect(await screen.findByRole('button', { name: 'Publish' })).toBeDisabled()
  const reason = screen.getByText(/Test it first to see how it looks/)
  expect(follows(reason, screen.getByText(APPS_TEXT_LINE))).toBe(true)
})

test('after a failed tap, the line stays before the refusal', async () => {
  renderPin(
    { can_publish: true, publish_blocked_by: null, status: UP_TO_DATE },
    (url, init) =>
      url === '/pinned-catalog/publish' && init?.method === 'POST'
        ? jsonResponse(422, { detail: 'refused', code: 'pinned_catalog.bot_cannot_post' })
        : undefined,
    { sendsTheAppsText: true },
  )

  await userEvent.click(await screen.findByRole('button', { name: 'Publish' }))

  const refusal = await screen.findByRole('alert')
  expect(follows(screen.getByText(APPS_TEXT_LINE), refusal)).toBe(true)
})

const READY_PIN = { can_publish: true, publish_blocked_by: null, status: UP_TO_DATE }
const refused = () => jsonResponse(422, { detail: 'refused', code: 'pinned_catalog.bot_cannot_post' })

/** Renders a ready pin whose Publish POST answers what `answer` says, then fakes the clock. */
async function renderReadyOnAFakedClock(answer: () => Response | Promise<Response>) {
  renderPin(READY_PIN, (url, init) =>
    url === '/pinned-catalog/publish' && init?.method === 'POST' ? answer() : undefined,
  )
  const publish = await screen.findByRole('button', { name: 'Publish' })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  return async () => {
    fireEvent.click(publish)
    await flush()
  }
}

test('the toast leaves 3000 ms after the first success even when a second lands inside', async () => {
  const tap = await renderReadyOnAFakedClock(() => jsonResponse(200, READY_PIN))

  await tap()
  expect(screen.getByText('Catalog published')).toBeInTheDocument()
  await advance(2000)
  await tap()

  await advance(999)
  expect(screen.getByText('Catalog published')).toBeInTheDocument()
  await advance(1)
  expect(screen.queryByText('Catalog published')).not.toBeInTheDocument()
})

test('a new tap clears the refusal but not a running toast, and a new refusal joins it', async () => {
  let answer: () => Response | Promise<Response> = () => jsonResponse(200, READY_PIN)
  const tap = await renderReadyOnAFakedClock(() => answer())
  await tap()
  answer = refused
  await tap()
  expect(screen.getByRole('alert')).toBeInTheDocument()

  let release: (response: Response) => void = () => undefined
  answer = () => new Promise<Response>((resolve) => (release = resolve))
  await tap()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText('Catalog published')).toBeInTheDocument()

  release(refused())
  await flush()
  expect(screen.getByRole('alert')).toHaveTextContent('The bot cannot post in the channel')
  expect(screen.getByText('Catalog published')).toBeInTheDocument()
})
