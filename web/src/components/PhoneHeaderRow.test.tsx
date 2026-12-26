/**
 * `PhoneHeaderRow` at the component seam: what the row holds and in which order, the class each
 * look carries, the element it draws, the avatar and the ref. jsdom lays nothing out, so positions
 * are asserted by the Products and Customers header specs in the browser.
 */

import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stubViewport } from '../test-viewport'
import PhoneHeaderRow from './PhoneHeaderRow'

beforeEach(() => {
  stubViewport('phone')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('the title look is a title in an h1, a direct child of the one row, before the avatar', () => {
  render(
    <MemoryRouter>
      <PhoneHeaderRow text="Products" look="title" as="h1" />
    </MemoryRouter>,
  )

  const title = screen.getByRole('heading', { level: 1, name: 'Products' })
  const avatar = screen.getByRole('link', { name: 'Settings' })
  expect(title).toHaveClass('encabezado__titulo')
  expect(title.parentElement).toHaveClass('phone-header-row')
  expect([...(title.parentElement?.children ?? [])]).toEqual([title, avatar])
})

test('the date look is drawn in a span with its own class, never the class of a screen title', () => {
  render(
    <MemoryRouter>
      <PhoneHeaderRow text="Wednesday, September 30" look="date" as="span" />
    </MemoryRouter>,
  )

  const date = screen.getByText('Wednesday, September 30')
  expect(date.tagName).toBe('SPAN')
  expect(date).toHaveClass('phone-header-row__date')
  expect(date).not.toHaveClass('encabezado__titulo')
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
})

test('actions sit between the text and the avatar as direct children of the row, with no wrapper', () => {
  render(
    <MemoryRouter>
      <PhoneHeaderRow text="Products" look="title" as="h1" actions={<><button>Add</button><button>Share</button></>} />
    </MemoryRouter>,
  )

  const title = screen.getByRole('heading', { name: 'Products' })
  expect([...(title.parentElement?.children ?? [])]).toEqual([
    title,
    screen.getByRole('button', { name: 'Add' }),
    screen.getByRole('button', { name: 'Share' }),
    screen.getByRole('link', { name: 'Settings' }),
  ])
})

test('with avatar false the row holds only the text and the actions', () => {
  render(
    <MemoryRouter>
      <PhoneHeaderRow text="Customers" look="title" as="span" actions={<button>Add</button>} avatar={false} />
    </MemoryRouter>,
  )

  const title = screen.getByText('Customers')
  expect([...(title.parentElement?.children ?? [])]).toEqual([title, screen.getByRole('button', { name: 'Add' })])
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
})

test('the ref points at the row', () => {
  const row = createRef<HTMLDivElement>()
  render(
    <MemoryRouter>
      <PhoneHeaderRow ref={row} text="Products" look="title" as="h1" />
    </MemoryRouter>,
  )

  expect(row.current).toBe(screen.getByRole('heading', { name: 'Products' }).parentElement)
})
