/**
 * `TodayDateRow`, the first slot of the new phone Today's header, through the same memory data router
 * `HomeLayoutView` is mounted in: the Business day from the session is the date line whatever the
 * phone's clock says, the line is plain text, and the avatar is the row's only control.
 */

import { cleanup, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Me } from '../../../api/me'
import { HOME } from '../../../routes'
import { screenRoute } from '../../../test/screenRoute'
import { SHOWN_EN } from '../../../test/shownLanguage'
import { stubViewport } from '../../../test-viewport'
import HomeLayoutView from '../HomeLayoutView'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-29', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

async function mountRow() {
  stubViewport('phone')
  const router = createMemoryRouter(
    [{ element: <Outlet context={ME} />, children: [{ element: <HomeLayoutView newTodayPhone />, children: [screenRoute('home', <span />)] }] }],
    { initialEntries: [HOME] },
  )
  render(<RouterProvider router={router} />)
  const date = await screen.findByText('Thursday 29 October')
  const row = date.parentElement as HTMLElement
  return { date, row }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the date row', () => {
  test('shows the Business day from the session even when the phone\'s clock says another day', async () => {
    vi.setSystemTime(new Date('2027-03-15T12:00:00Z'))

    const { date } = await mountRow()

    expect(date).toHaveTextContent('Thursday 29 October')
    expect(screen.queryByText(/March|Monday/)).not.toBeInTheDocument()
  })

  test('the date line is not a heading: the one h1 is the hidden Home', async () => {
    const { row } = await mountRow()

    expect(within(row).queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Home')
  })

  test('the row holds the date, then the avatar, and nothing else, in the header every phone view shares', async () => {
    const { row, date } = await mountRow()

    expect([...row.children]).toEqual([date, within(row).getByRole('link', { name: 'Settings' })])
    expect(row.parentElement).toHaveClass('inicio-cabecera')
  })

  test('the avatar is the row\'s only interactive element', async () => {
    const { row } = await mountRow()

    const avatar = within(row).getByRole('link', { name: 'Settings' })
    expect([...row.querySelectorAll('a, button, input, select, textarea, [tabindex]')]).toEqual([avatar])
  })
})
