/**
 * `CatalogMessage` through a small stateful host, as a screen would hold it: the host owns the draft
 * and the editing state, and drops the draft when the original text is typed back.
 */

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState, type Ref } from 'react'
import { describe, expect, test } from 'vitest'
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
}

function Host({
  marked = MARKED,
  plain = PLAIN,
  initialDraft = null,
  initialEditing = false,
  disabled = false,
  previewRef,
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
        editing={editing}
        onEditingChange={setEditing}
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
