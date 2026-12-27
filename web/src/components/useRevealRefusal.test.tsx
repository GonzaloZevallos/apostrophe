/** `useRevealRefusal` at the hook seam: a new field refusal is scrolled into view on the phone only. */

import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stubViewport } from '../test-viewport'
import { useRevealRefusal } from './useRevealRefusal'

let scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')

beforeEach(() => {
  scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

interface Props {
  refusal: { message: string } | null
  enabled?: boolean
}

function Field({ refusal, enabled }: Props) {
  const ref = useRevealRefusal<HTMLSpanElement>(refusal, enabled)
  return (
    <>
      <input aria-label="Name" />
      {refusal !== null && (
        <span ref={ref} role="alert">
          {refusal.message}
        </span>
      )}
    </>
  )
}

test('on the phone a new refusal is scrolled into view, once', () => {
  stubViewport('phone')
  const { rerender } = render(<Field refusal={null} />)
  expect(scrollIntoView).not.toHaveBeenCalled()

  const refusal = { message: 'Too long' }
  rerender(<Field refusal={refusal} />)
  rerender(<Field refusal={refusal} />)

  expect(scrollIntoView).toHaveBeenCalledTimes(1)
  expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest' })
  expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('alert'))
})

test('one refusal object replacing another is revealed again, and focus stays where it was', () => {
  stubViewport('phone')
  const { rerender } = render(<Field refusal={null} />)
  screen.getByRole('textbox', { name: 'Name' }).focus()

  rerender(<Field refusal={{ message: 'Too long' }} />)
  rerender(<Field refusal={{ message: 'Too long' }} />)

  expect(scrollIntoView).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
})

test('nothing is scrolled on the computer', () => {
  stubViewport('computer')
  render(<Field refusal={{ message: 'Too long' }} />)

  expect(scrollIntoView).not.toHaveBeenCalled()
})

test('nothing is scrolled when disabled', () => {
  stubViewport('phone')
  render(<Field refusal={{ message: 'Too long' }} enabled={false} />)

  expect(scrollIntoView).not.toHaveBeenCalled()
})
