/**
 * `HomeLayoutView`, the body of the layout route, through a memory data router: a parent route
 * supplies the session through `<Outlet context={me} />`, the children carry `handle.screen`, and
 * their bodies are stubs drawn through `ContentArea`. The flag is the prop, so both trees are
 * reachable here though the shipped constant is false. What `HomeLayout.test.tsx` shows through
 * `<App />` is that the constant keeps the old tree.
 */

import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Me } from '../../api/me'
import ContentArea from '../../components/ContentArea'
import { ANALYSIS, HOME, type Viewport } from '../../routes'
import { screenRoute } from '../../test/screenRoute'
import { SHOWN_EN } from '../../test/shownLanguage'
import { stubViewport } from '../../test-viewport'
import HomeLayoutView from './HomeLayoutView'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function Body({ name }: { name: string }) {
  return (
    <ContentArea as="main" className="pantalla">
      <p>{name}</p>
    </ContentArea>
  )
}

function mount(path: string, viewport: Viewport, newTodayPhone: boolean) {
  stubViewport(viewport)
  const router = createMemoryRouter(
    [
      {
        element: <Outlet context={ME} />,
        children: [
          {
            element: <HomeLayoutView newTodayPhone={newTodayPhone} />,
            children: [screenRoute('home', <Body name="old home body" />), screenRoute('analysis', <Body name="analysis body" />)],
          },
        ],
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const OLD_DATE_LINE = 'Saturday, October 3'
const NEW_DATE_LINE = 'Saturday 3 October'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('with the flag on, on the phone', () => {
  test('Home mounts the new tree: the Business day, an empty grid and no Outlet body', async () => {
    mount(HOME, 'phone', true)

    expect(await screen.findByText(NEW_DATE_LINE)).toBeInTheDocument()
    expect(screen.queryByText(OLD_DATE_LINE)).not.toBeInTheDocument()
    expect(screen.queryByText('old home body')).not.toBeInTheDocument()
    expect(screen.getByRole('main').textContent).toBe('')
  })

  test.each([
    [HOME, 'Home'],
    [ANALYSIS, 'Analysis'],
  ])('%s has exactly one h1, hidden, and exactly one main', async (path, title) => {
    mount(path, 'phone', true)

    const h1 = await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(h1).toHaveTextContent(title)
    expect(h1).toHaveClass('visualmente-oculto')
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  test('Analysis keeps the old tree and its own body', async () => {
    mount(ANALYSIS, 'phone', true)

    expect(await screen.findByText(OLD_DATE_LINE)).toBeInTheDocument()
    expect(screen.queryByText(NEW_DATE_LINE)).not.toBeInTheDocument()
    expect(screen.getByText('analysis body')).toBeInTheDocument()
  })

  test('the only interactive elements of the header are the avatar and the two switch links', async () => {
    mount(HOME, 'phone', true)

    const h1 = await screen.findByRole('heading', { level: 1 })
    const header = h1.parentElement as HTMLElement
    const interactive = header.querySelectorAll('a, button, input, select, textarea, summary, [tabindex], [role="button"]')
    expect([...interactive].map((element) => element.getAttribute('aria-label') ?? element.textContent)).toEqual(['Settings', 'Home', 'Analysis'])
    expect(header.tagName).toBe('DIV')
  })

  test.each([
    [HOME, 'Analysis', ANALYSIS],
    [ANALYSIS, 'Home', HOME],
  ])('a switch tap from %s keeps the focused link as the same node', async (path, name, target) => {
    const router = mount(path, 'phone', true)
    await screen.findByRole('heading', { level: 1 })
    const group = screen.getByRole('group', { name: 'Home view' })
    const link = within(group).getByRole('link', { name })

    await userEvent.click(link)

    expect(router.state.location.pathname).toBe(target)
    expect(within(screen.getByRole('group', { name: 'Home view' })).getByRole('link', { name })).toBe(link)
    expect(link.isConnected).toBe(true)
    expect(link).toHaveFocus()
  })
})

describe.each([
  { why: 'the flag is off', viewport: 'phone', flag: false },
  { why: 'the viewport is the computer', viewport: 'computer', flag: true },
] as const)('when $why', ({ viewport, flag }) => {
  test('Home keeps the old tree and the Outlet body, with one h1 and one main', async () => {
    mount(HOME, viewport, flag)

    expect(await screen.findByText('old home body')).toBeInTheDocument()
    expect(screen.queryByText(NEW_DATE_LINE)).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getAllByRole('main')).toHaveLength(1)
    if (viewport === 'phone') expect(screen.getByText(OLD_DATE_LINE)).toBeInTheDocument()
    else expect(screen.getByText('La Huerta')).toBeInTheDocument()
  })
})

describe('with the flag off, on the phone', () => {
  test('a switch tap keeps the focused link as the same node', async () => {
    const router = mount(HOME, 'phone', false)
    await screen.findByText('old home body')
    const link = screen.getByRole('link', { name: 'Analysis' })

    await userEvent.click(link)

    expect(router.state.location.pathname).toBe(ANALYSIS)
    expect(screen.getByRole('link', { name: 'Analysis' })).toBe(link)
    expect(link).toHaveFocus()
  })
})
