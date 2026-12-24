/**
 * Settings navigation on the real router (`App` with `fetch` faked): Expense categories lives
 * only in Payments and expenses, as its second row, and a Settings group's "Close" with nothing
 * in history goes to the group's own parent in the route list, never to a fixed screen.
 */

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createRef } from 'react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import App from '../../App'
import { testT } from '../../i18n/testing'
import { queryClient } from '../../queryClient'
import { router } from '../../router'
import {
  EXPENSE_CATEGORIES,
  HOME,
  SETTINGS,
  SETTINGS_CUSTOMER_TYPES,
  SETTINGS_PAYMENTS,
  SETTINGS_PAYMENT_METHODS,
  SETTINGS_PAYMENT_METHODS_ARCHIVED,
  type Viewport,
} from '../../routes'
import { stubViewport } from '../../test-viewport'
import { SETTINGS_ROWS, type SettingsRow } from './settingsRows'
import SettingsSearch from './SettingsSearch'
import type { SettingsSearchState } from './useSettingsSearch'

function rowByKey(key: SettingsRow['key']): SettingsRow {
  const found = SETTINGS_ROWS.find((candidate) => candidate.key === key)
  if (found === undefined) throw new Error(`no row ${key}`)
  return found
}

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }

const BUSINESS = { name: 'La Huerta', language: 'en', selectable_languages: ['en'], users: [] }

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function serve() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const path = String(input)
      if (path.includes('/auth/me')) return Promise.resolve(json(ME))
      if (path.endsWith('/business')) return Promise.resolve(json(BUSINESS))
      return Promise.resolve(json([]))
    }),
  )
}

async function open(path: string, viewport: Viewport = 'phone') {
  serve()
  stubViewport(viewport)
  await act(() => router.navigate(path))
  render(<App />)
  await screen.findByRole('main')
}

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  queryClient.clear()
  await act(() => router.navigate(HOME))
})

test('Payments and expenses lists Payment methods, then Expense categories, and the second opens its screen', async () => {
  await open(SETTINGS_PAYMENTS)

  const group = await screen.findByRole('navigation', { name: 'Payments and expenses' })
  const links = within(group).getAllByRole('link')
  expect(links.map((link) => link.textContent)).toEqual([expect.stringContaining('Payment methods'), expect.stringContaining('Expense categories')])

  await userEvent.click(within(group).getByRole('link', { name: /^Expense categories/ }))

  await waitFor(() => expect(router.state.location.pathname).toBe(EXPENSE_CATEGORIES))
})

test('Close on Expense categories, opened with nothing in history, lands on Payments and expenses', async () => {
  await open(EXPENSE_CATEGORIES)

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(SETTINGS_PAYMENTS))
})

test('Close on Expense categories, opened from the group, goes back through history to the group', async () => {
  await open(SETTINGS_PAYMENTS)
  const group = await screen.findByRole('navigation', { name: 'Payments and expenses' })
  await userEvent.click(within(group).getByRole('link', { name: /^Expense categories/ }))
  await waitFor(() => expect(router.state.location.pathname).toBe(EXPENSE_CATEGORIES))

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(SETTINGS_PAYMENTS))
})

test('Close on Customer types, with nothing in history, lands on Settings', async () => {
  await open(SETTINGS_CUSTOMER_TYPES)

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(SETTINGS))
})

test('Close on Archived payment methods, with nothing in history, lands on Payment methods', async () => {
  await open(SETTINGS_PAYMENT_METHODS_ARCHIVED)

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(SETTINGS_PAYMENT_METHODS))
})

describe('Settings search on the phone home', () => {
  const CANCEL = testT('common:cancel')
  const isOpen = () => (router.state.location.state as { settingsSearch?: boolean } | null)?.settingsSearch === true

  test('a tap and then typing, in one act or apart, push one history entry; Cancel and back each return to the groups', async () => {
    await open(SETTINGS)
    const field = await screen.findByRole('searchbox')
    const before = window.history.length

    await act(async () => {
      fireEvent.click(field)
      fireEvent.change(field, { target: { value: 'b' } })
      fireEvent.change(field, { target: { value: 'bu' } })
    })
    await userEvent.type(field, 's')

    expect(window.history.length).toBe(before + 1)
    expect(isOpen()).toBe(true)
    expect(field).toHaveValue('bus')

    await userEvent.click(screen.getByRole('button', { name: CANCEL }))
    await waitFor(() => expect(field).toHaveValue(''))
    expect(isOpen()).toBe(false)
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0)

    await userEvent.type(field, 'x')
    expect(isOpen()).toBe(true)
    await act(() => router.navigate(-1))
    await waitFor(() => expect(field).toHaveValue(''))
    expect(isOpen()).toBe(false)
    expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument()
  })

  test('Clear empties the field, keeps search open with focus in the field and adds no history entry', async () => {
    await open(SETTINGS)
    const field = await screen.findByRole('searchbox', { name: testT('settings:search.label') })
    await userEvent.type(field, 'bus')
    const entries = window.history.length

    await userEvent.click(screen.getByRole('button', { name: testT('settings:search.clear') }))

    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
    expect(screen.getByRole('button', { name: CANCEL })).toBeInTheDocument()
    expect(isOpen()).toBe(true)
    expect(window.history.length).toBe(entries)
  })

  test('the field is the same node before opening, while search is open and after Cancel', async () => {
    await open(SETTINGS)
    const field = await screen.findByRole('searchbox')
    expect(isOpen()).toBe(false)

    await userEvent.type(field, 'bus')
    expect(isOpen()).toBe(true)
    expect(screen.getByRole('searchbox')).toBe(field)

    await userEvent.click(screen.getByRole('button', { name: CANCEL }))
    await waitFor(() => expect(isOpen()).toBe(false))
    expect(screen.getByRole('searchbox')).toBe(field)
  })

  test('type, Cancel, then forward: the groups show, the field is empty and one more Cancel closes search', async () => {
    await open(SETTINGS)
    const field = await screen.findByRole('searchbox')
    await userEvent.type(field, 'bus')
    await userEvent.click(screen.getByRole('button', { name: CANCEL }))
    await waitFor(() => expect(field).toHaveValue(''))

    await act(() => router.navigate(1))

    expect(await screen.findByRole('button', { name: CANCEL })).toBeInTheDocument()
    expect(field).toHaveValue('')
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: CANCEL }))
    await waitFor(() => expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument())
    expect(isOpen()).toBe(false)
  })

  test('a result opens its page in place of the search entry, and back lands on the groups with search closed', async () => {
    await open(SETTINGS)
    const field = await screen.findByRole('searchbox')
    const row = rowByKey('paymentMethods')
    await userEvent.type(field, testT(row.labelKey))
    const entries = window.history.length

    await userEvent.click(await screen.findByRole('link', { name: new RegExp(`^${testT(row.labelKey)}, `) }))

    await waitFor(() => expect(router.state.location.pathname).toBe(row.to))
    expect((router.state.location.state as { enteredFrom?: string } | null)?.enteredFrom).toBe('settings')
    expect(window.history.length).toBe(entries)

    await act(() => router.navigate(-1))

    await waitFor(() => expect(router.state.location.pathname).toBe(SETTINGS))
    expect(isOpen()).toBe(false)
    expect(await screen.findByRole('searchbox')).toHaveValue('')
    expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument()
    expect((await screen.findAllByRole('heading', { level: 2 })).length).toBeGreaterThan(0)
  })

  test('a reload on a search entry shows the groups with search closed', async () => {
    await act(() => router.navigate(SETTINGS, { state: { settingsSearch: true } }))
    serve()
    stubViewport('phone')
    render(<App />)
    await screen.findByRole('main')

    await waitFor(() => expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument())
    expect(isOpen()).toBe(false)
    expect((await screen.findAllByRole('heading', { level: 2 })).length).toBeGreaterThan(0)
  })

  describe('focus return', () => {
    const FIELD = testT('settings:search.label')

    test('after Cancel from a search opened here, search is closed, the field is empty and focus is on the field', async () => {
      await open(SETTINGS)
      const field = await screen.findByRole('searchbox', { name: FIELD })
      await userEvent.type(field, 'bus')

      await userEvent.click(screen.getByRole('button', { name: CANCEL }))

      await waitFor(() => expect(field).toHaveFocus())
      expect(isOpen()).toBe(false)
      expect(field).toHaveValue('')
      expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument()
      expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0)
    })

    test('after back from a search opened here, focus is on the field and search stays closed', async () => {
      await open(SETTINGS)
      const field = await screen.findByRole('searchbox', { name: FIELD })
      await userEvent.type(field, 'bus')
      await userEvent.click(screen.getByRole('button', { name: CANCEL }))
      await waitFor(() => expect(field).toHaveFocus())
      field.blur()
      await userEvent.type(field, 'x')
      expect(isOpen()).toBe(true)

      await act(() => router.navigate(-1))

      await waitFor(() => expect(field).toHaveFocus())
      expect(isOpen()).toBe(false)
      expect(field).toHaveValue('')
      expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument()
    })

    test('when the field cannot take focus, focus lands on the page title', async () => {
      await open(SETTINGS)
      const field = await screen.findByRole('searchbox', { name: FIELD })
      await userEvent.type(field, 'bus')
      vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(() => undefined)

      try {
        await userEvent.click(screen.getByRole('button', { name: CANCEL }))
        const title = screen.getByRole('heading', { level: 1, name: testT('settings:home.title') })

        await waitFor(() => expect(title).toHaveFocus())
        expect(isOpen()).toBe(false)
        expect(title).toHaveAttribute('tabindex', '-1')
      } finally {
        vi.restoreAllMocks()
      }
    })

    test('a reload on a search entry moves focus to neither the field nor the title', async () => {
      await act(() => router.navigate(SETTINGS, { state: { settingsSearch: true } }))
      serve()
      stubViewport('phone')
      render(<App />)
      await screen.findByRole('main')
      await waitFor(() => expect(screen.queryByRole('button', { name: CANCEL })).not.toBeInTheDocument())
      expect(isOpen()).toBe(false)

      expect(screen.getByRole('searchbox', { name: FIELD })).not.toHaveFocus()
      expect(screen.getByRole('heading', { level: 1 })).not.toHaveFocus()
    })

    test('a remount of the field after a close does not move focus', async () => {
      const titleRef = createRef<HTMLHeadingElement>()
      const closed = (focusReturn: number): SettingsSearchState => ({
        isOpen: false,
        text: '',
        setText: () => undefined,
        open: () => undefined,
        close: () => undefined,
        isSearching: false,
        focusReturn,
      })
      const ctx = { selectableLanguages: undefined, isCustomerTypesOn: undefined }
      const harness = (key: string) => (
        <div>
          <h1 ref={titleRef} tabIndex={-1}>
            Title
          </h1>
          <button type="button">Elsewhere</button>
          <SettingsSearch key={key} search={closed(1)} ctx={ctx} isSettled titleRef={titleRef} />
        </div>
      )
      const { rerender } = render(harness('first'))
      const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
      expect(screen.getByRole('searchbox', { name: FIELD })).not.toHaveFocus()

      elsewhere.focus()
      rerender(harness('second'))

      expect(elsewhere).toHaveFocus()
    })
  })
})
