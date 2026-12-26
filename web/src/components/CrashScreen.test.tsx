/** The crash card drawn bare: no router, query client or provider around it. */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ANALYSIS, EXPENSES, HOME, INVITATION, LOGIN, ONBOARDING, RESET, pathTo } from '../routes'
import CrashScreen from './CrashScreen'
import Icono, { type NombreIcono } from './Icono'
import { reloadPage } from './reloadPage'

vi.mock('./reloadPage', () => ({ reloadPage: vi.fn() }))

/** The drawing `Icono` makes for `nombre`, to tell one glyph from another. */
function drawingOf(nombre: NombreIcono): string | undefined {
  const { container, unmount } = render(<Icono nombre={nombre} />)
  const drawing = container.querySelector('svg')?.innerHTML
  unmount()
  return drawing
}

function follows(first: Element, second: Element): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

/** Draws the card with the app at `address`. */
function renderAt(address: string): void {
  window.history.replaceState(null, '', address)
  render(<CrashScreen />)
}

describe('CrashScreen', () => {
  beforeEach(() => {
    vi.mocked(reloadPage).mockClear()
  })

  afterEach(() => {
    window.history.replaceState(null, '', HOME)
  })

  test('renders bare, as a main with the card classes and one alert', () => {
    render(<CrashScreen />)
    expect(screen.getByRole('main')).toHaveClass('pantalla', 'crash-screen')
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toHaveTextContent(/^Something went wrong\.$/)
  })

  test('shows the attention icon, the sentence and Reload in that order, with decorative icons', () => {
    render(<CrashScreen />)
    const sentence = screen.getByRole('alert')
    const button = screen.getByRole('button', { name: 'Reload' })
    const icons = [...screen.getByRole('main').querySelectorAll('svg')]
    expect(icons.map((icon) => icon.innerHTML)).toEqual([drawingOf('atencion'), drawingOf('recargar')])
    const [attention, reload] = icons as [SVGSVGElement, SVGSVGElement]
    expect(attention.parentElement).toBe(sentence.parentElement)
    expect(follows(attention, sentence)).toBe(true)
    expect(follows(sentence, button)).toBe(true)
    expect(button).toContainElement(reload)
    for (const icon of icons) {
      expect(icon).toHaveAttribute('aria-hidden', 'true')
      expect(icon).not.toHaveAccessibleName()
    }
  })

  test('one tap on Reload reloads the page exactly once', async () => {
    const user = userEvent.setup()
    render(<CrashScreen />)
    expect(reloadPage).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['Home', HOME],
    ['Sign in', LOGIN],
    ['an Invitation', pathTo(INVITATION, { token: 'abc' })],
    ['a Reset link', pathTo(RESET, { token: 'abc' })],
  ])('at %s offers Reload alone', (_, address) => {
    renderAt(address)
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Reload'])
    expect(screen.queryAllByRole('link')).toEqual([])
  })

  test.each([
    ['a screen', EXPENSES],
    ['Analysis', ANALYSIS],
    ['an Onboarding address', ONBOARDING],
    ['an unknown address', '/no-such-screen'],
    ['a screen with a trailing slash', `${EXPENSES}/`],
  ])('at %s offers Reload and Go to Home', (_, address) => {
    renderAt(address)
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Reload'])
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAccessibleName('Go to Home')
    expect(links[0]).toHaveAttribute('href', HOME)
  })

  test('draws Go to Home after the card and outside it, with a decorative icon', () => {
    renderAt(EXPENSES)
    const card = screen.getByRole('alert').parentElement as HTMLElement
    const link = screen.getByRole('link', { name: 'Go to Home' })
    expect(card).toContainElement(screen.getByRole('button', { name: 'Reload' }))
    expect(card).not.toContainElement(link)
    expect(follows(card, link)).toBe(true)
    const icons = [...link.querySelectorAll('svg')]
    expect(icons.map((icon) => icon.innerHTML)).toEqual([drawingOf('inicio')])
    expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
  })
})
