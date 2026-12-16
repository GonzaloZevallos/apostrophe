/**
 * `Sheet`'s `inert` prop at its own seam: it reaches the frame only on a computer, only when true, and
 * never as `inert="false"`. On a phone the frame holds the dialog body, so it is ignored there.
 */

import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderWithViewport } from '../test-viewport'
import Sheet from './Sheet'

afterEach(() => {
  vi.unstubAllGlobals()
})

function sheet(computer: boolean, inert?: boolean) {
  return (
    <Sheet
      computer={computer}
      computerClass="pantalla cobro-modal"
      computerDialog
      label="A form"
      touched={false}
      onClose={() => undefined}
      inert={inert}
    >
      <form aria-label="the form">
        <input aria-label="field" />
      </form>
    </Sheet>
  )
}

function frame(): HTMLElement {
  const main = document.querySelector('main')
  if (main === null) throw new Error('no main')
  return main
}

describe('on a computer', () => {
  test('without the prop the frame has no inert attribute', () => {
    renderWithViewport('computer', () => render(sheet(true)))
    expect(frame()).not.toHaveAttribute('inert')
  })

  test('inert false leaves no attribute either', () => {
    renderWithViewport('computer', () => render(sheet(true, false)))
    expect(frame()).not.toHaveAttribute('inert')
  })

  test('inert true puts the attribute on the frame', () => {
    renderWithViewport('computer', () => render(sheet(true, true)))
    expect(frame()).toHaveAttribute('inert')
  })
})

describe('on a phone', () => {
  test('inert true is ignored: the frame has no attribute and the first control takes focus', () => {
    renderWithViewport('phone', () => render(sheet(false, true)))
    expect(frame()).toHaveClass('sheet')
    expect(frame()).not.toHaveAttribute('inert')
    expect(screen.getByLabelText('field')).toHaveFocus()
  })
})
