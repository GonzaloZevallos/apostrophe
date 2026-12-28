import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { shapeOf } from '../test/sizerShape'
import FieldRefusal, { FieldRefusalSizer } from './FieldRefusal'

test('the refusal is an alert whose name is the sentence, with a hidden Attention icon beside it', () => {
  render(<FieldRefusal id="refusal">Choose how they paid.</FieldRefusal>)
  const alert = screen.getByRole('alert')
  expect(alert).toHaveTextContent('Choose how they paid.')
  expect(alert).toHaveAttribute('id', 'refusal')
  expect(alert.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('the sizer is the refusal with one empty words leaf in place of the text, and says nothing', () => {
  const words = 'Choose how they paid.'
  render(<FieldRefusal id="refusal">{words}</FieldRefusal>)
  const alert = screen.getByRole('alert')
  const { container } = render(<FieldRefusalSizer words={words} />)
  const sizer = container.firstElementChild as HTMLElement

  expect(sizer).toHaveAttribute('aria-hidden', 'true')
  expect(sizer).toHaveClass('text-sizer')

  // The one difference from the real form: a leaf where its bare text node is.
  const real = shapeOf(alert)
  const column = real.children.at(-1)
  expect(column?.children).toEqual([])
  column?.children.push({ tag: 'span', classes: [], children: [] })
  expect([...sizer.children].map(shapeOf)).toEqual([real])

  const leaves = [...sizer.querySelectorAll<HTMLElement>('[data-sizer]')]
  expect(leaves.map((leaf) => leaf.dataset.sizer)).toEqual([words])
  expect(leaves[0]).toHaveClass('text-sizer')

  expect(sizer.textContent).toBe('')
  expect(sizer.querySelectorAll('[role], [id]')).toHaveLength(0)
})
