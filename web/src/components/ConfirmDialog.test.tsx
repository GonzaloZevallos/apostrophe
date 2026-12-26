import { act, fireEvent, render as renderBare, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactElement, type ReactNode, useMemo } from 'react'
import { createMemoryRouter, RouterProvider, useBlocker, useNavigate } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { useLeaveQuestion } from '../screens/ventas/leaveQuestion'
import { flipViewport, stubViewport } from '../test-viewport'
import ConfirmDialog from './ConfirmDialog'
import ConfirmLayer from './ConfirmLayer'
import LeaveConfirm from './LeaveConfirm'
import { HOME, SETTINGS } from '../routes'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'

function Business({ children }: { children: ReactNode }) {
  return <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>{children}</MoneyFormatProvider>
}

/** Rendered for a "$"/0-decimals business, the one the strings below were written for. */
function render(ui: ReactElement) {
  return renderBare(ui, { wrapper: Business })
}

test('shows the title and detail, and confirms or cancels through its callbacks', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(
    <ConfirmDialog
      title="¿Borrás el precio from 25/09?"
      detail="Back to $ 9.000 x g from 12/09"
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  )

  expect(screen.getByText('¿Borrás el precio from 25/09?')).toBeInTheDocument()
  expect(screen.getByText('Back to $ 9.000 x g from 12/09')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'No, keep it' }))
  expect(onCancel).toHaveBeenCalledOnce()
  expect(onConfirm).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Yes, delete it' }))
  expect(onConfirm).toHaveBeenCalledOnce()
})

test('an attention line shows its sentence after the detail with its icon hidden from assistive tech', () => {
  render(
    <ConfirmDialog
      title="Delete the entry?"
      detail="This can't be undone."
      attention="Quantity can't be shown"
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />,
  )

  const sentence = screen.getByText("Quantity can't be shown")
  const icon = sentence.querySelector('svg')
  expect(icon).not.toBeNull()
  expect(icon).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByText("This can't be undone.").compareDocumentPosition(sentence)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
})

test('without an attention line nothing extra shows, no sentence and no icon', () => {
  render(
    <ConfirmDialog
      title="Delete the entry?"
      detail="This can't be undone."
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />,
  )

  expect(screen.queryByText("Quantity can't be shown")).toBeNull()
  expect(screen.getByRole('alertdialog').querySelector('svg')).toBeNull()
})

/** What stands under the title, each element's text in order; each must be a detail line. */
function linesUnder(title: string): (string | null)[] {
  const heading = screen.getByText(title)
  const lines = Array.from(heading.parentElement?.children ?? []).slice(1)
  for (const line of lines) {
    expect(line.tagName).toBe('SPAN')
    expect(line).toHaveClass('confirmacion__detalle', { exact: true })
  }
  return lines.map((line) => line.textContent)
}

test.each([
  ['a string as one line', 'Back to $ 9.000 from 12/09', ['Back to $\u00a09.000 from 12/09']],
  [
    'a list as one line each, keeping every symbol beside its figure',
    ['Its payment of $ 5.000 (Cash) is deleted too.', 'Back to $ 9.000 from 12/09'],
    ['Its payment of $\u00a05.000 (Cash) is deleted too.', 'Back to $\u00a09.000 from 12/09'],
  ],
])('the detail shows %s', (_name, detail, expected) => {
  render(
    <ConfirmDialog
      title="Delete the sale?"
      detail={detail}
      confirmText="Yes, void"
      cancelText="No, keep it"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />,
  )

  expect(linesUnder('Delete the sale?')).toEqual(expected)
})

test('a string detail that changes its words stays the same element', () => {
  const dialog = (detail: string) => (
    <ConfirmDialog
      title="Delete the price?"
      detail={detail}
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />
  )
  const { rerender } = render(dialog('Back to the price from 12/09'))
  const line = screen.getByText('Back to the price from 12/09')

  rerender(dialog('Back to the price from 13/09'))

  expect(screen.getByText('Back to the price from 13/09')).toBe(line)
})

function Opener({ answers }: { answers?: { onConfirm: () => void; onCancel: () => void } }) {
  return (
    <ConfirmDialog
      title="Delete the sale?"
      detail="It cannot be undone"
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      onConfirm={answers?.onConfirm ?? (() => undefined)}
      onCancel={answers?.onCancel ?? (() => undefined)}
    />
  )
}

test('on close, focus goes to the named target rather than the element focused when it opened', async () => {
  const target = createRef<HTMLButtonElement>()
  const dialog = (
    <ConfirmDialog
      title="Delete the sale?"
      detail="It cannot be undone"
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      returnFocusTo={target}
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />
  )
  const page = (open: boolean) => (
    <>
      <button ref={target}>Ask</button>
      <button>Elsewhere</button>
      {open && dialog}
    </>
  )
  const { rerender } = render(page(false))
  screen.getByRole('button', { name: 'Elsewhere' }).focus()
  rerender(page(true))
  // "No" takes focus in a microtask.
  await act(async () => undefined)
  expect(screen.getByRole('button', { name: 'No, keep it' })).toHaveFocus()

  rerender(page(false))

  expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus()
})

const locked = () => document.documentElement.classList.contains('html--confirmando')

describe('ConfirmDialog under ConfirmLayer', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.className = ''
  })

  test('on the phone it is drawn in the layer, its texts in the text block, and unmounting releases all', () => {
    stubViewport('phone')
    const { unmount } = render(
      <ConfirmLayer>
        <section aria-label="Screen">
          <Opener />
        </section>
      </ConfirmLayer>,
    )
    const layer = document.querySelector('.confirm-layer')
    const dialog = screen.getByRole('alertdialog', { name: 'Delete the sale?' })
    expect(layer).toContainElement(dialog)
    const texts = dialog.querySelector('.confirmacion__texto')
    expect(texts).toContainElement(screen.getByText('Delete the sale?'))
    expect(texts).toContainElement(screen.getByText('It cannot be undone'))
    expect(texts).not.toContainElement(screen.getByRole('button', { name: 'No, keep it' }))
    expect(layer).toHaveAttribute('data-open')
    expect(layer).not.toHaveAttribute('inert')
    expect(screen.getByRole('region', { name: 'Screen', hidden: true }).parentElement).toHaveAttribute('inert')
    expect(locked()).toBe(true)

    unmount()
    expect(locked()).toBe(false)
  })

  test('the answers still answer from the layer', async () => {
    stubViewport('phone')
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmLayer>
        <Opener answers={{ onConfirm, onCancel }} />
      </ConfirmLayer>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Yes, delete it' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onCancel).not.toHaveBeenCalled()
  })

  test('removing the dialog releases the lock while the layer stays', () => {
    stubViewport('phone')
    function Toggle({ shown }: { shown: boolean }) {
      return <ConfirmLayer>{shown ? <Opener /> : <p>Nothing asked</p>}</ConfirmLayer>
    }
    const { rerender } = render(<Toggle shown />)
    expect(locked()).toBe(true)
    rerender(<Toggle shown={false} />)
    expect(locked()).toBe(false)
    expect(document.querySelector('.confirm-layer')).not.toHaveAttribute('data-open')
    expect(screen.getByText('Nothing asked').parentElement).not.toHaveAttribute('inert')
  })

  test('on the computer it renders in place with no lock and no inert', () => {
    stubViewport('computer')
    render(
      <ConfirmLayer>
        <section aria-label="Screen">
          <Opener />
        </section>
      </ConfirmLayer>,
    )
    const dialog = screen.getByRole('alertdialog')
    expect(screen.getByRole('region', { name: 'Screen', hidden: true })).toContainElement(dialog)
    expect(document.querySelector('.confirm-layer')).not.toContainElement(dialog)
    expect(locked()).toBe(false)
    expect(screen.getByRole('region', { name: 'Screen', hidden: true }).parentElement).not.toHaveAttribute('inert')
  })

  test('on the phone with no provider it renders in place with no lock', () => {
    stubViewport('phone')
    render(
      <section aria-label="Screen">
        <Opener />
      </section>,
    )
    expect(screen.getByRole('region', { name: 'Screen', hidden: true })).toContainElement(screen.getByRole('alertdialog'))
    expect(locked()).toBe(false)
  })

  test('crossing 900 px with it open keeps it open and registered on both; the DOM writes follow the viewport', () => {
    stubViewport('phone')
    render(
      <ConfirmLayer>
        <section aria-label="Screen">
          <Opener />
        </section>
      </ConfirmLayer>,
    )
    expect(locked()).toBe(true)

    flipViewport('computer')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Screen', hidden: true })).toContainElement(screen.getByRole('alertdialog'))
    expect(locked()).toBe(false)
    expect(screen.getByRole('region', { name: 'Screen', hidden: true }).parentElement).not.toHaveAttribute('inert')

    flipViewport('phone')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(document.querySelector('.confirm-layer')).toContainElement(screen.getByRole('alertdialog'))
    expect(locked()).toBe(true)
  })

  test('App mounts the layer around the router', async () => {
    stubViewport('phone')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))
    const { default: App } = await import('../App')
    render(<App />)
    expect(document.querySelector('.confirm-layer')).not.toBeNull()
  })
})

test('both answers carry data-answer, with their names unchanged', () => {
  render(
    <ConfirmDialog
      title="Delete the sale?"
      detail="It cannot be undone"
      confirmText="Yes, delete it"
      cancelText="No, keep it"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />,
  )
  expect(screen.getByRole('button', { name: 'No, keep it' })).toHaveAttribute('data-answer')
  expect(screen.getByRole('button', { name: 'Yes, delete it' })).toHaveAttribute('data-answer')
})

function Named({ title, onCancel }: { title: string; onCancel: () => void }) {
  return (
    <ConfirmDialog
      title={title}
      detail="It cannot be undone"
      confirmText={`Yes, ${title}`}
      cancelText={`No, ${title}`}
      onConfirm={() => undefined}
      onCancel={onCancel}
    />
  )
}

/** From the page, as a real key press: it travels window capture, document, then window bubble. */
const escape = (init: KeyboardEventInit = {}) => fireEvent.keyDown(document.body, { key: 'Escape', ...init })

describe('Escape', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.className = ''
  })

  test.each(['phone', 'computer'] as const)('%s: with two stacked dialogs it cancels only the top one', (viewport) => {
    stubViewport(viewport)
    const lower = vi.fn()
    const upper = vi.fn()
    render(
      <ConfirmLayer>
        <Named title="Lower" onCancel={lower} />
        <Named title="Upper" onCancel={upper} />
      </ConfirmLayer>,
    )
    escape()
    expect(upper).toHaveBeenCalledOnce()
    expect(lower).not.toHaveBeenCalled()
  })

  test('a repeat Escape on two stacked dialogs answers none and reaches no document listener; a plain one answers the top', () => {
    stubViewport('phone')
    const lower = vi.fn()
    const upper = vi.fn()
    const onDocument = vi.fn()
    document.addEventListener('keydown', onDocument)
    try {
      render(
        <ConfirmLayer>
          <Named title="Lower" onCancel={lower} />
          <Named title="Upper" onCancel={upper} />
        </ConfirmLayer>,
      )
      escape({ repeat: true })
      expect(upper).not.toHaveBeenCalled()
      expect(lower).not.toHaveBeenCalled()
      expect(onDocument).not.toHaveBeenCalled()

      escape()
      expect(upper).toHaveBeenCalledOnce()
      expect(lower).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('keydown', onDocument)
    }
  })

  test.each(['No', 'body'])(
    'with focus on %s it cancels once and reaches no host listener on document or window',
    async (where) => {
      const onCancel = vi.fn()
      const onDocument = vi.fn()
      const onWindow = vi.fn()
      const inCapture = vi.fn()
      document.addEventListener('keydown', onDocument)
      window.addEventListener('keydown', onWindow)
      window.addEventListener('keydown', inCapture, true)
      try {
        render(<Named title="Delete" onCancel={onCancel} />)
        await settle()
        const target = where === 'No' ? screen.getByRole('button', { name: 'No, Delete' }) : document.body
        if (where === 'body') (document.activeElement as HTMLElement).blur()
        else expect(target).toHaveFocus()
        fireEvent.keyDown(target, { key: 'Escape' })
        expect(onCancel).toHaveBeenCalledOnce()
        expect(onDocument).not.toHaveBeenCalled()
        expect(onWindow).not.toHaveBeenCalled()
        expect(inCapture).toHaveBeenCalledOnce()
      } finally {
        document.removeEventListener('keydown', onDocument)
        window.removeEventListener('keydown', onWindow)
        window.removeEventListener('keydown', inCapture, true)
      }
    },
  )

  test('Escape with a modifier, composing, or already handled answers nothing; any other key too', () => {
    const onCancel = vi.fn()
    let handled = false
    const handledEarlier = (event: Event) => {
      if (handled) event.preventDefault()
    }
    window.addEventListener('keydown', handledEarlier, true)
    try {
      render(<Named title="Delete" onCancel={onCancel} />)
      for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { isComposing: true }]) {
        escape(init)
      }
      fireEvent.keyDown(document.body, { key: 'Enter' })
      expect(onCancel).not.toHaveBeenCalled()

      handled = true
      escape()
      expect(onCancel).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', handledEarlier, true)
    }
  })

  test('on the computer, inside a host with its own window Escape listener, only the dialog answers', () => {
    stubViewport('computer')
    const onCancel = vi.fn()
    const hostEscape = vi.fn()
    window.addEventListener('keydown', hostEscape)
    try {
      render(
        <ConfirmLayer>
          <Named title="Delete" onCancel={onCancel} />
        </ConfirmLayer>,
      )
      fireEvent.keyDown(screen.getByRole('button', { name: 'No, Delete' }), { key: 'Escape' })
      expect(onCancel).toHaveBeenCalledOnce()
      expect(hostEscape).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', hostEscape)
    }
  })

  test('a re-render with a new onCancel answers with the newest one only', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<Named title="Delete" onCancel={first} />)
    rerender(<Named title="Delete" onCancel={second} />)
    escape()
    expect(second).toHaveBeenCalledOnce()
    expect(first).not.toHaveBeenCalled()
  })

  test('after it unmounts, Escape reaches the host again', () => {
    const onCancel = vi.fn()
    const onDocument = vi.fn()
    document.addEventListener('keydown', onDocument)
    try {
      const { unmount } = render(<Named title="Delete" onCancel={onCancel} />)
      unmount()
      escape()
      expect(onCancel).not.toHaveBeenCalled()
      expect(onDocument).toHaveBeenCalledOnce()
    } finally {
      document.removeEventListener('keydown', onDocument)
    }
  })

  test('a useLeaveQuestion host with its LeaveConfirm open: Escape resets the blocker once', async () => {
    stubViewport('phone')
    const resets = vi.fn()
    const onDocument = vi.fn()
    function Host() {
      const navigate = useNavigate()
      const blocker = useBlocker(true)
      const counted = useMemo(
        () => (blocker.state === 'blocked' ? { ...blocker, reset: () => (resets(), blocker.reset()) } : blocker),
        [blocker],
      )
      const words = useLeaveQuestion(counted, { touched: true, strip: false, onTop: 'expense' })
      return (
        <div>
          <button type="button" onClick={() => void navigate(SETTINGS)}>
            Salir
          </button>
          {words && counted.state === 'blocked' && (
            <LeaveConfirm blocker={counted} question={words.question} detail={words.detail} keepLabel="No, stay" discardLabel="Yes, leave" />
          )}
        </div>
      )
    }
    const router = createMemoryRouter(
      [
        { path: HOME, element: <Host /> },
        { path: SETTINGS, element: <h1>Afuera</h1> },
      ],
      { initialEntries: [HOME] },
    )
    document.addEventListener('keydown', onDocument)
    try {
      render(
        <ConfirmLayer>
          <RouterProvider router={router} />
        </ConfirmLayer>,
      )
      await userEvent.setup().click(screen.getByRole('button', { name: 'Salir' }))
      expect(await screen.findByRole('alertdialog')).toBeInTheDocument()

      escape()
      expect(resets).toHaveBeenCalledOnce()
      expect(onDocument).not.toHaveBeenCalled()
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(router.state.location.pathname).toBe(HOME)
    } finally {
      document.removeEventListener('keydown', onDocument)
    }
  })
})

/** "No" takes focus in a microtask after the commit: let it run. */
const settle = () => act(async () => undefined)

describe('Focus', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.className = ''
  })

  function Screen({ shown, opener = true }: { shown: boolean; opener?: boolean }) {
    return (
      <ConfirmLayer>
        {opener && <button type="button">Open</button>}
        {shown && <Named title="Delete" onCancel={() => undefined} />}
      </ConfirmLayer>
    )
  }

  test('"No" has focus on mount and the opener gets it back at unmount, after the layer is released', async () => {
    stubViewport('phone')
    const { rerender } = render(<Screen shown={false} />)
    const opener = screen.getByRole('button', { name: 'Open' })
    opener.focus()
    const seen: { inert: boolean; options: unknown }[] = []
    const real = opener.focus.bind(opener)
    vi.spyOn(opener, 'focus').mockImplementation((options) => {
      seen.push({ inert: document.querySelector('.confirm-app')?.hasAttribute('inert') ?? false, options })
      real(options)
    })

    rerender(<Screen shown />)
    await settle()
    expect(screen.getByRole('button', { name: 'No, Delete' })).toHaveFocus()

    rerender(<Screen shown={false} />)
    expect(opener).toHaveFocus()
    expect(seen).toEqual([{ inert: false, options: { preventScroll: true } }])
  })

  test('with no provider: "No" has focus at mount and the opener gets it back', async () => {
    const { rerender } = render(<button type="button">Open</button>)
    screen.getByRole('button', { name: 'Open' }).focus()
    rerender(
      <>
        <button type="button">Open</button>
        <Named title="Delete" onCancel={() => undefined} />
      </>,
    )
    await settle()
    expect(screen.getByRole('button', { name: 'No, Delete' })).toHaveFocus()
    rerender(<button type="button">Open</button>)
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })

  test('"No" is focused without scrolling', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    try {
      render(<Named title="Delete" onCancel={() => undefined} />)
      await settle()
      expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    } finally {
      focus.mockRestore()
    }
  })

  test('the host settling and the viewport crossing keep focus on "No" and never focus the opener', async () => {
    stubViewport('phone')
    const { rerender } = render(<Screen shown={false} />)
    const opener = screen.getByRole('button', { name: 'Open' })
    opener.focus()
    const focusOpener = vi.spyOn(opener, 'focus')

    rerender(<Screen shown />)
    await settle()
    expect(screen.getByRole('button', { name: 'No, Delete' })).toHaveFocus()
    flipViewport('computer')
    await settle()
    expect(screen.getByRole('button', { name: 'No, Delete' })).toHaveFocus()
    flipViewport('phone')
    await settle()
    expect(screen.getByRole('button', { name: 'No, Delete' })).toHaveFocus()
    expect(focusOpener).not.toHaveBeenCalled()
  })

  function Two({ lower, upper }: { lower: boolean; upper: boolean }) {
    return (
      <ConfirmLayer>
        <button type="button">Open</button>
        {lower && <Named title="Lower" onCancel={() => undefined} />}
        {upper && <Named title="Upper" onCancel={() => undefined} />}
      </ConfirmLayer>
    )
  }

  test('the lower one unmounting first leaves focus on the top "No"', async () => {
    stubViewport('phone')
    const { rerender } = render(<Two lower upper={false} />)
    await settle()
    rerender(<Two lower upper />)
    await settle()
    expect(screen.getByRole('button', { name: 'No, Upper' })).toHaveFocus()

    rerender(<Two lower={false} upper />)
    await settle()
    expect(screen.getByRole('button', { name: 'No, Upper' })).toHaveFocus()
  })

  test('the top dialog closing hands focus to the lower "No"', async () => {
    stubViewport('phone')
    const { rerender } = render(<Two lower upper={false} />)
    await settle()
    expect(screen.getByRole('button', { name: 'No, Lower' })).toHaveFocus()
    rerender(<Two lower upper />)
    await settle()
    expect(screen.getByRole('button', { name: 'No, Upper' })).toHaveFocus()

    rerender(<Two lower upper={false} />)
    expect(screen.getByRole('button', { name: 'No, Lower' })).toHaveFocus()
  })

  test('an opener that was removed moves nothing and throws nothing', async () => {
    stubViewport('phone')
    const { rerender } = render(<Screen shown={false} />)
    screen.getByRole('button', { name: 'Open' }).focus()
    rerender(<Screen shown />)
    await settle()
    expect(() => rerender(<Screen shown={false} opener={false} />)).not.toThrow()
    expect(document.body).toHaveFocus()
  })
})
