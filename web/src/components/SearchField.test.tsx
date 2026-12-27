import { createRef, type FormEvent, useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { SearchField, type SearchFieldProps } from './SearchField'

type Extra = Omit<SearchFieldProps, 'label' | 'clearLabel' | 'value' | 'onChange'>

function Controlled({ initial = '', ...extra }: { initial?: string } & Extra) {
  const [value, setValue] = useState(initial)
  return (
    <SearchField
      label="Search products"
      placeholder="Search products"
      {...extra}
      clearLabel="Clear"
      value={value}
      onChange={setValue}
    />
  )
}

describe('SearchField', () => {
  test('the input is a searchbox named by the hidden label', () => {
    render(<Controlled />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    expect(input).toHaveAttribute('placeholder', 'Search products')
  })

  test('the input asks the phone keyboard for search', () => {
    render(<Controlled />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    expect(input).toHaveAttribute('type', 'search')
    expect(input).toHaveAttribute('autocomplete', 'off')
    expect(input).toHaveAttribute('enterkeyhint', 'search')
    expect(input).toHaveAttribute('inputmode', 'search')
  })

  test('the magnifier is hidden from assistive technology', () => {
    const { container } = render(<Controlled />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })

  test('there is no Clear button while the value is empty', () => {
    render(<Controlled />)
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })

  test('the field shows only what value says', () => {
    render(<Controlled initial="rose" />)
    expect(screen.getByRole('searchbox', { name: 'Search products' })).toHaveValue('rose')
    expect(screen.getByRole('button', { name: 'Clear' })).toHaveAttribute('type', 'button')
  })

  test('Clear empties the field, keeps the focus in the input and goes away', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    await user.type(input, 'rose')
    expect(input).toHaveValue('rose')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input).toHaveValue('')
    expect(document.activeElement).toBe(input)
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })

  test('the input works with no placeholder', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SearchField label="Search products" clearLabel="Clear" value="" onChange={onChange} />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    expect(input).not.toHaveAttribute('placeholder')
    await user.type(input, 'r')
    expect(onChange).toHaveBeenCalledWith('r')
  })

  test('an object inputRef gets the input, and Clear still focuses it', async () => {
    const user = userEvent.setup()
    const inputRef = createRef<HTMLInputElement>()
    render(<Controlled initial="rose" inputRef={inputRef} />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    expect(inputRef.current).toBe(input)
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
  })

  test('a callback inputRef is handed the input once, not on every keystroke, and Clear still focuses it', async () => {
    const user = userEvent.setup()
    const inputRef = vi.fn()
    render(<Controlled inputRef={inputRef} />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    await user.type(input, 'rose')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(inputRef.mock.calls).toEqual([[input]])
  })

  test('describedBy describes the input', () => {
    render(
      <>
        <p id="hint">By name</p>
        <Controlled describedBy="hint" />
      </>,
    )
    expect(screen.getByRole('searchbox', { name: 'Search products' })).toHaveAccessibleDescription('By name')
  })

  test('activeDescendant names the active option on the input', () => {
    render(<Controlled activeDescendant="option-2" />)
    expect(screen.getByRole('searchbox', { name: 'Search products' })).toHaveAttribute('aria-activedescendant', 'option-2')
  })

  test('onKeyDown hears the keys typed in the input', async () => {
    const user = userEvent.setup()
    const onKeyDown = vi.fn()
    render(<Controlled onKeyDown={onKeyDown} />)
    await user.type(screen.getByRole('searchbox', { name: 'Search products' }), '{ArrowDown}')
    expect(onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'ArrowDown' }))
  })

  test('onFocus and onBlur follow the input', async () => {
    const user = userEvent.setup()
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    render(<Controlled onFocus={onFocus} onBlur={onBlur} />)
    await user.click(screen.getByRole('searchbox', { name: 'Search products' }))
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).not.toHaveBeenCalled()
    await user.tab()
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  test('onClickCapture hears a click on the input', async () => {
    const user = userEvent.setup()
    const onClickCapture = vi.fn()
    render(<Controlled onClickCapture={onClickCapture} />)
    await user.click(screen.getByRole('searchbox', { name: 'Search products' }))
    expect(onClickCapture).toHaveBeenCalledTimes(1)
  })

  test('a pointer clear keeps the focus in the input, which never blurs', async () => {
    const user = userEvent.setup()
    const onBlur = vi.fn()
    render(<Controlled onBlur={onBlur} />)
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    await user.type(input, 'rose')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(onBlur).not.toHaveBeenCalled()
  })

  test('Enter on Clear clears and does not reach a parent onKeyDown', async () => {
    const user = userEvent.setup()
    const onParentKeyDown = vi.fn()
    render(
      <div onKeyDown={onParentKeyDown}>
        <Controlled initial="rose" />
      </div>,
    )
    screen.getByRole('button', { name: 'Clear' }).focus()
    await user.keyboard('{Enter}')
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(onParentKeyDown).not.toHaveBeenCalled()
  })

  test('Escape on Clear still reaches a parent onKeyDown', async () => {
    const user = userEvent.setup()
    const onParentKeyDown = vi.fn()
    render(
      <div onKeyDown={onParentKeyDown}>
        <Controlled initial="rose" />
      </div>,
    )
    screen.getByRole('button', { name: 'Clear' }).focus()
    await user.keyboard('{Escape}')
    expect(onParentKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Escape' }))
    expect(screen.getByRole('searchbox', { name: 'Search products' })).toHaveValue('rose')
  })

  test('Enter held on Clear reaches no handler and submits nothing', async () => {
    const user = userEvent.setup()
    const onKeyDown = vi.fn()
    const onParentKeyDown = vi.fn()
    const onSubmit = vi.fn((event: FormEvent) => {
      event.preventDefault()
    })
    render(
      <form onSubmit={onSubmit}>
        <div onKeyDown={onParentKeyDown}>
          <Controlled initial="rose" onKeyDown={onKeyDown} />
        </div>
      </form>,
    )
    screen.getByRole('button', { name: 'Clear' }).focus()
    await user.keyboard('{Enter>3/}')
    const input = screen.getByRole('searchbox', { name: 'Search products' })
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(onKeyDown).not.toHaveBeenCalled()
    expect(onParentKeyDown).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  test('a single Enter in the input reaches onKeyDown and the parent', async () => {
    const user = userEvent.setup()
    const onKeyDown = vi.fn()
    const onParentKeyDown = vi.fn()
    render(
      <div onKeyDown={onParentKeyDown}>
        <Controlled onKeyDown={onKeyDown} />
      </div>,
    )
    await user.type(screen.getByRole('searchbox', { name: 'Search products' }), '{Enter}')
    expect(onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }))
    expect(onParentKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter' }))
  })
})
