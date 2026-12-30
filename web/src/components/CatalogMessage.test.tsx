/**
 * `CatalogMessage` through a small stateful host, as a screen would hold it: the host owns the draft
 * and the editing state, and drops the draft when the original text is typed back.
 */

import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState, type Ref } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import css from '../styles/app.css?raw'
import CatalogMessage from './CatalogMessage'

const LABEL = "Today's message"
const MARKED = 'Hi\n**Honey** 1 kg'
const PLAIN = 'Hi\nHoney 1 kg'

interface HostProps {
  marked?: string | null
  plain?: string | null
  initialDraft?: string | null
  initialEditing?: boolean
  disabled?: boolean
  previewRef?: Ref<HTMLButtonElement>
  /** The screen stops the editing on its own, as `Catalogo` does when a read brings no text. */
  closedByScreen?: boolean
  /** The screen ignores the end of the editing, so the field stays on screen after a blur. */
  keptOnBlur?: boolean
}

function Host({
  marked = MARKED,
  plain = PLAIN,
  initialDraft = null,
  initialEditing = false,
  disabled = false,
  previewRef,
  closedByScreen = false,
  keptOnBlur = false,
}: HostProps) {
  const [draft, setDraft] = useState(initialDraft)
  const [editing, setEditing] = useState(initialEditing)
  return (
    <>
      <span id="message-label">{LABEL}</span>
      <CatalogMessage
        marked={marked}
        plain={plain}
        draft={draft}
        editing={editing && !closedByScreen}
        onEditingChange={(next) => setEditing(keptOnBlur || next)}
        onChange={(next) => setDraft(next === plain ? null : next)}
        disabled={disabled}
        labelId="message-label"
        previewRef={previewRef}
      />
      <button type="button">Elsewhere</button>
    </>
  )
}

const preview = () => screen.getByRole('button', { name: LABEL })
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: LABEL })
const noPreview = () => expect(screen.queryByRole('button', { name: LABEL })).not.toBeInTheDocument()
const noField = () => expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

describe('what shows', () => {
  test.each([
    ['no draft, not editing', {}, null],
    ['editing with no draft', { initialEditing: true }, PLAIN],
    ['a draft', { initialDraft: 'Changed' }, 'Changed'],
    ['an empty draft', { initialDraft: '' }, ''],
    ['editing with no text at all', { initialEditing: true, marked: null, plain: null }, ''],
  ] as const)('%s', (_case, props, value) => {
    render(<Host {...props} />)

    if (value === null) {
      expect(preview()).toHaveAttribute('type', 'button')
      noField()
    } else {
      expect(field().value).toBe(value)
      noPreview()
    }
  })
})

describe('names, description and bold', () => {
  test('the preview is named by the label, described by its own message, and shows bold in strong', () => {
    const ref = createRef<HTMLButtonElement>()
    render(<Host previewRef={ref} />)

    expect(preview()).toHaveAccessibleName(LABEL)
    expect(preview()).toHaveAccessibleDescription(PLAIN)
    expect(screen.getByText('Honey').tagName).toBe('STRONG')
    expect(ref.current).toBe(preview())
    const describedBy = preview().getAttribute('aria-describedby') ?? ''
    expect(preview()).toContainElement(document.getElementById(describedBy))
  })

  test('the field is named by the label, without autocomplete, placeholder or an Edit label', async () => {
    render(<Host />)
    const describedBy = preview().getAttribute('aria-describedby') ?? ''

    await userEvent.click(preview())

    expect(field()).toHaveAccessibleName(LABEL)
    expect(field()).toHaveAttribute('autocomplete', 'off')
    expect(field()).toHaveAttribute('rows', '1')
    expect(field()).not.toHaveAttribute('placeholder')
    expect(screen.queryByText(/edit/i)).not.toBeInTheDocument()
    expect(document.getElementById(describedBy)).toBeNull()
  })

  test('both texts null give an empty preview, with no invented words', () => {
    render(<Host marked={null} plain={null} />)

    expect(preview().textContent).toBe('')
  })
})

describe('opening', () => {
  test('a tap opens the field with the text, focused with the caret at the start', async () => {
    render(<Host />)

    await userEvent.click(preview())

    expect(field()).toHaveFocus()
    expect(field().value).toBe(PLAIN)
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 0])
  })

  test('the field is focused inside the tap itself', async () => {
    render(<Host />)
    let focusedInTap: Element | null = null
    const record = () => {
      focusedInTap = document.activeElement
    }
    document.addEventListener('click', record)

    await userEvent.click(preview())
    document.removeEventListener('click', record)

    expect(focusedInTap).toBe(field())
  })

  test('a disabled preview does not open', async () => {
    render(<Host disabled />)

    expect(preview()).toBeDisabled()
    await userEvent.click(preview())

    noField()
  })

  test.each([
    ['a draft', { initialDraft: 'Changed' }],
    ['editing and no draft', { initialEditing: true }],
  ] as const)('disabled with %s leaves the field enabled', (_case, props) => {
    render(<Host disabled {...props} />)

    expect(field()).toBeEnabled()
  })

  test('the plain-text sizer follows the text, and an untouched field keeps the bold sizer', async () => {
    render(<Host />)
    await userEvent.click(preview())

    expect(field().parentElement).toHaveAttribute('data-text', PLAIN)
    expect(screen.getByText('Honey').closest('[aria-hidden="true"]')).not.toBeNull()

    await userEvent.type(field(), '!')

    expect(field().parentElement).toHaveAttribute('data-text', `${PLAIN}!`)
    expect(screen.queryByText('Honey')).not.toBeInTheDocument()
  })
})

const added: [object, string][] = []

/** Adds what a browser has and jsdom lacks, until the test ends. */
function fake(target: object, name: string, value: unknown) {
  Object.defineProperty(target, name, { configurable: true, value })
  added.push([target, name])
}

afterEach(() => {
  for (const [target, name] of added.splice(0)) Reflect.deleteProperty(target, name)
  vi.restoreAllMocks()
})

/** A tap or a click: `fireEvent` leaves `detail` at 0, which is what a keyboard makes. */
const tap = (detail = 1) => fireEvent.click(preview(), { detail, clientX: 20, clientY: 600 })
const caret = () => [field().selectionStart, field().selectionEnd]
/** The text node after the bold one: ` 1 kg`. */
const afterBold = () => screen.getByText('Honey').nextSibling as Text
const IN_THE_KILO = 'Hi\nHoney 1'.length

describe('the caret goes to the tapped spot', () => {
  test('as caretPositionFromPoint reports it, asked at the point of the tap', () => {
    const read = vi.fn(() => ({ offsetNode: afterBold(), offset: 2 }))
    fake(document, 'caretPositionFromPoint', read)
    render(<Host />)

    tap()

    expect(read).toHaveBeenCalledWith(20, 600)
    expect(field()).toHaveFocus()
    expect(caret()).toEqual([IN_THE_KILO, IN_THE_KILO])
  })

  test('as caretRangeFromPoint reports it, where the browser has only that one', () => {
    fake(document, 'caretRangeFromPoint', () => ({ startContainer: afterBold(), startOffset: 2 }))
    render(<Host />)

    tap()

    expect(caret()).toEqual([IN_THE_KILO, IN_THE_KILO])
  })

  test('a keyboard opening goes to the start and asks for no spot', () => {
    const read = vi.fn(() => ({ offsetNode: afterBold(), offset: 2 }))
    fake(document, 'caretPositionFromPoint', read)
    render(<Host />)

    tap(0)

    expect(read).not.toHaveBeenCalled()
    expect(caret()).toEqual([0, 0])
  })

  test.each([
    ['caretPositionFromPoint reports nothing', 'caretPositionFromPoint', () => null],
    ['caretRangeFromPoint reports nothing', 'caretRangeFromPoint', () => null],
    ['the spot is outside the message', 'caretPositionFromPoint', () => ({ offsetNode: document.body, offset: 1 })],
  ])('to the start when %s', (_case, name, read) => {
    fake(document, name, read)
    render(<Host />)

    tap()

    expect(caret()).toEqual([0, 0])
  })

  const SELECTION = ['user-select', '-webkit-user-select']
  const inline = (element: HTMLElement) => SELECTION.map((name) => element.style.getPropertyValue(name))

  test('the preview can be selected only while the spot is read', () => {
    render(<Host />)
    const button = preview()
    let during: string[] = []
    fake(document, 'caretPositionFromPoint', () => {
      during = inline(button)
      return null
    })

    tap()

    expect(during).toEqual(['text', 'text'])
    expect(inline(button)).toEqual(['', ''])
  })

  test('a read that throws leaves the preview as it was', () => {
    render(<Host />)
    const button = preview()
    let thrown = ''
    const swallow = (event: ErrorEvent) => {
      thrown = String(event.message)
      event.preventDefault()
    }
    window.addEventListener('error', swallow)
    fake(document, 'caretPositionFromPoint', () => {
      throw new Error('no spot')
    })

    tap()
    window.removeEventListener('error', swallow)

    expect(thrown).toContain('no spot')
    expect(inline(button)).toEqual(['', ''])
  })
})

/** `window.visualViewport`, which jsdom lacks: it resizes when a test says so. */
class FakeViewport extends EventTarget {
  height = 844
  offsetTop = 0

  resizeTo(height: number) {
    this.height = height
    this.dispatchEvent(new Event('resize'))
  }
}

describe('the tapped line comes to the middle of what the keyboard leaves', () => {
  /** jsdom has no `scrollIntoView`; the mock keeps the element each call was made on. */
  function recordScrolls() {
    const scroll = vi.fn<Element['scrollIntoView']>()
    fake(Element.prototype, 'scrollIntoView', scroll)
    return scroll
  }

  /** A phone: a viewport that can shrink, and elements that record their scrolls. */
  function phone() {
    const viewport = new FakeViewport()
    fake(window, 'visualViewport', viewport)
    return { viewport, scroll: recordScrolls() }
  }

  /** Where the message sits on the screen; the preview's parent is the box that stays. */
  function placeMessage(top: number) {
    const message = preview().parentElement as HTMLElement
    const rect = vi.spyOn(message, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect)
    expect(rect).not.toHaveBeenCalled()
  }

  test('once, on the first shrink, centring the height of the tap', () => {
    const { viewport, scroll } = phone()
    render(<Host />)
    placeMessage(100)
    tap()
    expect(scroll).not.toHaveBeenCalled()

    viewport.resizeTo(500)
    viewport.resizeTo(400)

    expect(scroll.mock.calls).toEqual([[{ block: 'center' }]])
    // The tap was 500 px under the message's top, and what is scrolled to is out of the way.
    const marker = scroll.mock.contexts[0] as HTMLElement
    expect(marker.style.top).toBe('500px')
    expect(marker.style.position).toBe('absolute')
    expect(marker).toHaveAttribute('aria-hidden', 'true')
    expect(marker).toBeEmptyDOMElement()
    expect(marker.parentElement).toBe(field().parentElement)
  })

  test('also when the browser reports no spot: the tap still has a line', () => {
    const { viewport, scroll } = phone()
    fake(document, 'caretPositionFromPoint', () => null)
    render(<Host />)
    tap()

    viewport.resizeTo(500)

    expect(scroll).toHaveBeenCalledTimes(1)
  })

  test('a change that does not shrink moves nothing and leaves the one time for later', () => {
    const { viewport, scroll } = phone()
    render(<Host />)
    tap()

    viewport.resizeTo(844)
    viewport.resizeTo(900)
    expect(scroll).not.toHaveBeenCalled()
    viewport.resizeTo(500)

    expect(scroll).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['typing', () => fireEvent.change(field(), { target: { value: 'Typed' } })],
    ['losing focus', () => act(() => field().blur())],
  ])('not after %s', (_case, leave) => {
    const { viewport, scroll } = phone()
    // The field stays open, so only the typing or the blur itself can stop the watching.
    render(<Host keptOnBlur />)
    tap()

    leave()
    expect(field()).toBeInTheDocument()
    viewport.resizeTo(500)

    expect(scroll).not.toHaveBeenCalled()
  })

  test('not after the message is gone from the screen', () => {
    const { viewport, scroll } = phone()
    const { unmount } = render(<Host />)
    tap()

    unmount()
    viewport.resizeTo(500)

    expect(scroll).not.toHaveBeenCalled()
  })

  test('not after the screen closes the field itself', () => {
    const { viewport, scroll } = phone()
    const { rerender } = render(<Host />)
    tap()

    rerender(<Host closedByScreen />)
    noField()
    viewport.resizeTo(500)

    expect(scroll).not.toHaveBeenCalled()
  })

  test('once for two taps, when the screen leaves the preview up after the first', () => {
    const { viewport, scroll } = phone()
    render(<Host closedByScreen />)
    tap()
    tap()

    viewport.resizeTo(500)

    expect(scroll).toHaveBeenCalledTimes(1)
  })

  test('not for a keyboard opening, which has no tapped line', () => {
    const { viewport, scroll } = phone()
    render(<Host />)
    tap(0)

    viewport.resizeTo(500)

    expect(scroll).not.toHaveBeenCalled()
  })

  test('not where the browser cannot report changes to the visible area: the field still opens', () => {
    fake(window, 'visualViewport', null)
    const scroll = recordScrolls()
    render(<Host />)

    tap()
    fireEvent.resize(window)

    expect(field()).toHaveFocus()
    expect(scroll).not.toHaveBeenCalled()
  })
})

describe('blur', () => {
  test.each([
    ['with no draft, returns to the preview', {}, false],
    ['with a draft, keeps the field', { initialDraft: 'Changed' }, true],
    ['with an empty draft, keeps the field', { initialDraft: '' }, true],
  ] as const)('%s and moves no focus', (_case, props, stays) => {
    render(<Host initialEditing {...props} />)
    act(() => field().focus())

    act(() => field().blur())

    expect(document.body).toHaveFocus()
    if (stays) noPreview()
    else noField()
  })

  test('tabbing away does not pull focus back to the preview', async () => {
    render(<Host />)
    await userEvent.click(preview())

    await userEvent.tab()

    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
    expect(preview()).not.toHaveFocus()
  })

  test('focusing a field that shows a draft sets editing: typing the original back keeps it', async () => {
    render(<Host initialDraft={`${PLAIN}!`} />)

    await userEvent.type(field(), '{Backspace}')

    expect(field().value).toBe(PLAIN)
    expect(field()).toHaveFocus()
    noPreview()
  })
})

const SHARED = [
  '.catalog-message__preview',
  '.catalog-message__field',
  '.catalog-message__sizer',
  '.catalog-message::after',
]

/** What the message's rules in `app.css` fail to say (jsdom lays nothing out, so they are read as text). */
function cssProblems(source: string): string[] {
  const rules = [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => ({
    selectors: (rule[1] ?? '').split(',').map((part) => part.trim()),
    body: (rule[2] ?? '').replace(/\s+/g, ' '),
  }))
  const bodyOf = (selector: string) =>
    rules
      .filter((rule) => rule.selectors.includes(selector))
      .map((rule) => rule.body)
      .join(' ')
  const problems: string[] = []

  const shared = rules.find((rule) => SHARED.every((selector) => rule.selectors.includes(selector)))?.body ?? ''
  for (const declaration of [
    'font: inherit;',
    'font-size: 16px;',
    'line-height: 1.6;',
    'padding: 14px;',
    'border: 0;',
    'width: 100%;',
    'box-sizing: border-box;',
    'white-space: pre-wrap;',
    'overflow-wrap: anywhere;',
  ]) {
    if (!shared.includes(declaration)) problems.push(`the shared rule lacks ${declaration}`)
  }
  if (shared.indexOf('font: inherit') > shared.indexOf('font-size')) {
    problems.push('the font shorthand comes after font-size and resets it')
  }

  for (const [selector, declaration] of [
    ['.catalog-message', 'display: grid;'],
    ['.catalog-message > *', 'grid-area: 1 / 1;'],
    ['.catalog-message::after', 'grid-area: 1 / 1;'],
    ['.catalog-message::after', "content: attr(data-text) ' ';"],
    ['.catalog-message::after', 'visibility: hidden;'],
    ['.catalog-message__sizer', 'visibility: hidden;'],
    ['.catalog-message__preview', 'touch-action: manipulation;'],
    ['.catalog-message__preview', 'text-align: start;'],
    ['.catalog-message__field', 'overflow: hidden;'],
    ['.catalog-message__field', 'resize: none;'],
    ['.catalog-message__field', 'display: block;'],
    ['.catalog-message__field', 'height: 100%;'],
    ['.catalog-message__preview:focus-visible', 'outline: 2px solid var(--acento);'],
    ['.catalog-message__field:focus-visible', 'outline: 2px solid var(--acento);'],
  ] as const) {
    if (!bodyOf(selector).includes(declaration)) problems.push(`${selector} lacks ${declaration}`)
  }

  for (const rule of rules) {
    for (const selector of rule.selectors.filter((each) => each.includes('.catalog-message'))) {
      if (/min-height|field-sizing/.test(rule.body)) problems.push(`${selector} sets min-height or field-sizing`)
      if (/(?<!:not\():disabled/.test(selector) || /opacity:/.test(rule.body)) {
        problems.push(`${selector} changes the look of a disabled preview`)
      }
      const blockOrField = /\.catalog-message(__field)?(?![\w-])/.test(selector)
      if (blockOrField && /user-select: none/.test(rule.body)) problems.push(`${selector} sets user-select: none`)
      const pressed = rule.selectors.some((each) => each.includes(':active'))
      if (/\.catalog-message(?![\w-])/.test(selector) && pressed) {
        problems.push(`${selector} presses the whole block`)
      }
    }
  }
  return problems
}

describe('the rules in app.css', () => {
  test('one grid cell stacks preview, field and sizers with one set of text metrics', () => {
    expect(cssProblems(css)).toEqual([])
  })

  test.each([
    ['.catalog-message__field { min-height: 40px; }', '.catalog-message__field sets min-height or field-sizing'],
    ['.catalog-message__field { field-sizing: content; }', '.catalog-message__field sets min-height or field-sizing'],
    ['.catalog-message__field { user-select: none; }', '.catalog-message__field sets user-select: none'],
    [':is(.boton, .catalog-message) { user-select: none; }', '.catalog-message) sets user-select: none'],
    [':is(.catalog-message, .boton):active { color: red; }', ':is(.catalog-message presses the whole block'],
    [
      '.catalog-message__preview:disabled { color: red; }',
      '.catalog-message__preview:disabled changes the look of a disabled preview',
    ],
  ])('rejects %s', (rule, problem) => {
    expect(cssProblems(`${css}\n${rule}`)).toContain(problem)
  })

  test.each([
    '.catalog-message__preview:focus-visible lacks outline: 2px solid var(--acento);',
    '.catalog-message__field:focus-visible lacks outline: 2px solid var(--acento);',
    '.catalog-message__field lacks height: 100%;',
  ])('rejects a sheet where %s', (problem) => {
    expect(cssProblems('')).toContain(problem)
  })

  test('rejects a sheet without the rules, or with font-size before the shorthand', () => {
    expect(cssProblems('')).toContain('the shared rule lacks font-size: 16px;')
    expect(cssProblems('')).toContain('.catalog-message__preview lacks touch-action: manipulation;')
    const swapped = `${SHARED.join(', ')} { font-size: 16px; font: inherit; }`
    expect(cssProblems(swapped)).toContain('the font shorthand comes after font-size and resets it')
  })
})
