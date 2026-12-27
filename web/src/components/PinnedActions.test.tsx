/**
 * `PinnedActions` at the component seam: the row's container and the measured
 * `--pinned-actions-height` on the phone, nothing but the children on the computer. jsdom lays
 * nothing out, so the row's height is faked; where it lands is proved in `e2e/settings.spec.ts`.
 */

import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { flipViewport, stubViewport } from '../test-viewport'
import PinnedActions from './PinnedActions'

const height = () => document.documentElement.style.getPropertyValue('--pinned-actions-height')

let rowHeight = 0

beforeEach(() => {
  rowHeight = 68.2
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ height: rowHeight }) as DOMRect,
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const draw = () =>
  render(
    <form aria-label="Business">
      <PinnedActions>
        <button type="submit">Save</button>
      </PinnedActions>
    </form>,
  )

test('on the phone the children sit in the pinned row, inside the form, and its height is published rounded up', () => {
  stubViewport('phone')
  draw()

  const row = screen.getByRole('button', { name: 'Save' }).parentElement
  expect(row).toHaveClass('pinned-actions__row')
  expect(row?.parentElement).toHaveClass('pinned-actions')
  expect(row?.parentElement?.parentElement).toBe(screen.getByRole('form', { name: 'Business' }))
  expect(height()).toBe('69px')
})

test('unmounting removes the published height', () => {
  stubViewport('phone')
  const { unmount } = draw()

  unmount()

  expect(height()).toBe('')
})

test('on the computer only the children are drawn and no height is published', () => {
  stubViewport('computer')
  draw()

  expect(screen.getByRole('button', { name: 'Save' }).parentElement).toBe(screen.getByRole('form', { name: 'Business' }))
  expect(height()).toBe('')
})

test('crossing to 900 px removes the height, and crossing back publishes it again', () => {
  stubViewport('phone')
  draw()

  flipViewport('computer')
  expect(height()).toBe('')

  flipViewport('phone')
  expect(height()).toBe('69px')
})

test('where the browser has a ResizeObserver, a taller row republishes its height', () => {
  const observed: { element: Element; resize: () => void }[] = []
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly resize: () => void
      constructor(resize: () => void) {
        this.resize = resize
      }
      observe(element: Element): void {
        observed.push({ element, resize: this.resize })
      }
      disconnect = disconnect
    },
  )
  stubViewport('phone')
  const { unmount } = draw()
  expect(observed.map((entry) => entry.element)).toEqual([screen.getByRole('button', { name: 'Save' }).parentElement])

  rowHeight = 120
  observed[0]?.resize()
  expect(height()).toBe('120px')

  unmount()
  expect(disconnect).toHaveBeenCalled()
})
