import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { shapeOf } from '../test/sizerShape'
import SinConexion, { SinConexionSizer } from './SinConexion'

test('the sizer has the notice elements and classes, holds its words in data-sizer and says nothing', () => {
  render(<SinConexion />)
  const notice = screen.getByRole('status')
  const { container } = render(<SinConexionSizer />)
  const sizer = container.firstElementChild as HTMLElement

  expect(sizer).toHaveAttribute('aria-hidden', 'true')
  expect(sizer).toHaveClass('text-sizer')
  expect([...sizer.children].map(shapeOf)).toEqual([shapeOf(notice)])

  const words = [...sizer.querySelectorAll<HTMLElement>('[data-sizer]')]
  expect(words.map((span) => span.dataset.sizer)).toEqual([
    screen.getByText("You're offline").textContent,
    screen.getByText('apostrophe needs a connection.').textContent,
  ])
  // Only an element with `data-sizer` draws the words, and each one must also carry the class that draws them.
  for (const span of words) expect(span).toHaveClass('text-sizer')

  expect(sizer.textContent).toBe('')
  expect(sizer.querySelectorAll('[role], [id]')).toHaveLength(0)
})
