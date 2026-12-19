import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { UNITS } from './fixedSets'
import UnitIntroSlot from './UnitIntroSlot'

const line = (unit: string) => <p>{`intro ${unit}`}</p>

function children(): HTMLElement[] {
  const slot = screen.getAllByText(/^intro /)[0]?.parentElement?.parentElement
  return slot === null || slot === undefined ? [] : Array.from(slot.children).filter((child): child is HTMLElement => child instanceof HTMLElement)
}

test('one child per Unit, and only the ready Unit\'s is exposed', () => {
  render(<UnitIntroSlot unit="liter" render={line} />)

  expect(children()).toHaveLength(UNITS.length)
  const open = children().filter((child) => child.getAttribute('aria-hidden') !== 'true')
  expect(open).toHaveLength(1)
  expect(open[0]).toHaveTextContent('intro liter')
  expect(screen.getByText('intro liter')).toBeVisible()
})

test('with no ready Unit every child is aria-hidden', () => {
  render(<UnitIntroSlot unit={null} render={line} />)

  expect(children()).toHaveLength(UNITS.length)
  expect(children().every((child) => child.getAttribute('aria-hidden') === 'true')).toBe(true)
})
