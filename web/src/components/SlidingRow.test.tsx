/**
 * `SlidingRow` at the component seam: what the row holds and in which order, what it leaves as
 * the caller wrote it and what its source may not reach for. jsdom lays nothing out and has no
 * finger, so this file says nothing about how the row moves or where it stops.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { SALES } from '../routes'
import Boton from './Boton'
import BotonLink from './BotonLink'
import SlidingRow, { LIST_ROW_ATTRIBUTE, SLIDING_ROW_ACTION_CLASS } from './SlidingRow'
import source from './SlidingRow.tsx?raw'

test('the actions are drawn in the order given, and both are accessible while the row is closed', () => {
  render(
    <SlidingRow
      actions={[
        <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS}>
          Remind
        </button>,
        <button key="collect" type="button" className={SLIDING_ROW_ACTION_CLASS}>
          Collect
        </button>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )

  const remind = screen.getByRole('button', { name: 'Remind' })
  const collect = screen.getByRole('button', { name: 'Collect' })
  expect(screen.getAllByRole('button')).toEqual([remind, collect])
})

test('the row holds the strip, the content and the actions group, in that order, and carries the marker', () => {
  render(
    <SlidingRow
      actions={[
        <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS}>
          Remind
        </button>,
        <button key="collect" type="button" className={SLIDING_ROW_ACTION_CLASS}>
          Collect
        </button>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )

  const link = screen.getByRole('link', { name: 'Ana' })
  const remind = screen.getByRole('button', { name: 'Remind' })
  const collect = screen.getByRole('button', { name: 'Collect' })
  const content = link.parentElement
  const group = remind.parentElement
  const row = content?.parentElement
  const strip = row?.firstElementChild
  expect([...(row?.children ?? [])]).toEqual([strip, content, group])
  expect(row).toHaveClass('sliding-row')
  expect(strip).toHaveClass('sliding-row__strip')
  expect(strip).toBeEmptyDOMElement()
  expect(content).toHaveClass('sliding-row__content')
  expect(group).toHaveClass('sliding-row__actions')
  expect([...(group?.children ?? [])]).toEqual([remind, collect])
  expect(row).toHaveAttribute(LIST_ROW_ATTRIBUTE, '')
  expect(LIST_ROW_ATTRIBUTE).toBe('data-list-row')
  expect(SLIDING_ROW_ACTION_CLASS).toBe('sliding-row__action')
})

test('a slide activates neither the row link nor an action', () => {
  const openRow = vi.fn()
  const remind = vi.fn()
  render(
    <SlidingRow
      actions={[
        <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS} onClick={remind}>
          Remind
        </button>,
      ]}
    >
      <a href="#ana" onClick={openRow}>
        Ana
      </a>
    </SlidingRow>,
  )

  const row = screen.getByRole('link', { name: 'Ana' }).parentElement?.parentElement
  if (!row) throw new Error('the link has no row')
  row.scrollLeft = 160
  fireEvent.scroll(row)

  expect(openRow).not.toHaveBeenCalled()
  expect(remind).not.toHaveBeenCalled()
})

test('a link with a word and a disabled icon button keep the action class next to their own', () => {
  render(
    <MemoryRouter>
      <SlidingRow
        actions={[
          <BotonLink key="sales" to={SALES} variant="secondary" icon="agregar" className={SLIDING_ROW_ACTION_CLASS}>
            Collect
          </BotonLink>,
          <Boton key="delete" variant="icon" action="delete" ariaLabel="Delete" disabled className={SLIDING_ROW_ACTION_CLASS} />,
        ]}
      >
        <span>Ana</span>
      </SlidingRow>
    </MemoryRouter>,
  )

  expect(screen.getByRole('link', { name: 'Collect' })).toHaveClass('boton', 'boton--suave', SLIDING_ROW_ACTION_CLASS)
  const remove = screen.getByRole('button', { name: 'Delete' })
  expect(remove).toHaveClass('boton-icono', SLIDING_ROW_ACTION_CLASS)
  expect(remove).toBeDisabled()
})

const rowOf = (element: Element): Element => {
  const row = element.closest(`[${LIST_ROW_ATTRIBUTE}]`)
  if (!row) throw new Error('the element has no row')
  return row
}

/** Two sliding rows, a marked row that does not slide and a control outside them all. */
function renderList() {
  const spies = {
    openAna: vi.fn(),
    openBeto: vi.fn(),
    openCarla: vi.fn(),
    remind: vi.fn(),
    collect: vi.fn(),
    outside: vi.fn(),
  }
  const view = render(
    <div data-testid="pane">
      <SlidingRow
        actions={[
          <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS} onClick={spies.remind}>
            Remind
          </button>,
        ]}
      >
        <a href="#ana" onClick={spies.openAna}>
          Ana
        </a>
      </SlidingRow>
      <SlidingRow
        actions={[
          <button key="collect" type="button" className={SLIDING_ROW_ACTION_CLASS} onClick={spies.collect}>
            Collect
          </button>,
        ]}
      >
        <a href="#beto" onClick={spies.openBeto}>
          Beto
        </a>
      </SlidingRow>
      <div {...{ [LIST_ROW_ATTRIBUTE]: '' }}>
        <a href="#carla" onClick={spies.openCarla}>
          Carla
        </a>
      </div>
      <button type="button" onClick={spies.outside}>
        Outside
      </button>
    </div>,
  )
  const link = (name: string) => screen.getByRole('link', { name })
  return {
    ...view,
    spies,
    link,
    ana: rowOf(link('Ana')),
    beto: rowOf(link('Beto')),
    outside: screen.getByRole('button', { name: 'Outside' }),
  }
}

/** A slide, as far as jsdom goes: the row's scroll position and the event that announces it. */
function slide(row: Element, left: number) {
  row.scrollLeft = left
  fireEvent.scroll(row)
}

// jsdom's `PointerEvent` is not primary unless told, and the row ignores a second finger.
const press = (element: Element) => fireEvent.pointerDown(element, { isPrimary: true })
const lift = (element: Element) => fireEvent.pointerUp(element, { isPrimary: true })
const click = (element: Element, detail = 1) => fireEvent.click(element, { detail })

/** A whole tap. Returns whether the click went through: `false` when it was swallowed. */
function tap(element: Element): boolean {
  press(element)
  lift(element)
  return click(element)
}

test('a second row closes the first, whose own scroll on the way never marks it open again', () => {
  const { ana, beto } = renderList()

  slide(ana, 60)
  slide(ana, 160)
  expect(ana.scrollLeft).toBe(160)

  slide(beto, 40)
  expect(ana.scrollLeft).toBe(0)

  slide(ana, 90)
  expect(beto.scrollLeft).toBe(40)
  slide(beto, 160)
  expect(beto.scrollLeft).toBe(160)
})

test('a row caught halfway while closing can open again', () => {
  const { ana, beto } = renderList()
  slide(ana, 160)
  slide(beto, 160)

  press(ana)
  slide(ana, 90)

  expect(beto.scrollLeft).toBe(0)
})

test('a tap elsewhere closes the open row, and the control there works on that same tap', () => {
  const { ana, outside, spies } = renderList()
  slide(ana, 160)

  expect(tap(outside)).toBe(true)

  expect(ana.scrollLeft).toBe(0)
  expect(spies.outside).toHaveBeenCalledOnce()
})

test.each([
  ['another sliding row', 'Beto', 'openBeto'],
  ["the open row's own content", 'Ana', 'openAna'],
  ['a marked row that does not slide', 'Carla', 'openCarla'],
] as const)('with a row open, a tap on %s only closes it', (_, name, opened) => {
  const { ana, link, spies } = renderList()
  slide(ana, 160)

  expect(tap(link(name))).toBe(false)

  expect(ana.scrollLeft).toBe(0)
  expect(spies[opened]).not.toHaveBeenCalled()
  // The next tap is a tap like any other.
  expect(tap(link(name))).toBe(true)
  expect(spies[opened]).toHaveBeenCalledOnce()
})

test('the pointer events of a swallowed tap are not prevented, nor is the click after it', () => {
  const { ana, link } = renderList()
  slide(ana, 160)

  expect(press(link('Beto'))).toBe(true)
  expect(lift(link('Beto'))).toBe(true)
  expect(click(link('Beto'))).toBe(false)
  expect(click(link('Beto'))).toBe(true)
})

test.each([
  ['a keyboard click', (beto: Element) => click(beto, 0)],
  ['a click on another row', () => click(screen.getByRole('link', { name: 'Carla' }))],
])('the swallow never takes %s', (_, other) => {
  const { ana, link } = renderList()
  slide(ana, 160)
  press(link('Beto'))
  lift(link('Beto'))

  expect(other(link('Beto'))).toBe(true)
  // And it was one shot.
  expect(click(link('Beto'))).toBe(true)
})

test.each([
  ['a key press', (element: Element) => fireEvent.keyDown(element, { key: 'Enter' })],
  ['the next press', press],
])('%s disarms a swallow that got no click', (_, next) => {
  const { ana, link } = renderList()
  slide(ana, 160)
  press(link('Beto'))
  lift(link('Beto'))

  next(link('Beto'))

  expect(click(link('Beto'))).toBe(true)
})

test('after a pointerup with no click, a normal tap works and so does a keyboard click', () => {
  const { ana, link, spies } = renderList()
  slide(ana, 160)
  press(link('Beto'))
  lift(link('Beto'))
  expect(ana.scrollLeft).toBe(0)
  expect(tap(link('Beto'))).toBe(true)

  slide(ana, 160)
  press(link('Beto'))
  lift(link('Beto'))
  expect(click(link('Beto'), 0)).toBe(true)

  expect(spies.openBeto).toHaveBeenCalledTimes(2)
})

test('a cancelled press closes nothing and swallows nothing', () => {
  const { ana, link } = renderList()
  slide(ana, 160)

  press(link('Beto'))
  fireEvent.pointerCancel(link('Beto'), { isPrimary: true })
  lift(link('Beto'))

  expect(ana.scrollLeft).toBe(160)
  expect(click(link('Beto'))).toBe(true)
})

test('with no row open a tap on a link is never swallowed', () => {
  const { link, spies } = renderList()

  expect(tap(link('Ana'))).toBe(true)
  expect(spies.openAna).toHaveBeenCalledOnce()
})

test('a row the browser already reset to 0 does not cost the next tap', () => {
  const { ana, link, spies } = renderList()
  slide(ana, 160)
  ana.scrollLeft = 0

  expect(tap(link('Beto'))).toBe(true)
  expect(spies.openBeto).toHaveBeenCalledOnce()

  // It was released without being left as closing: it opens again.
  slide(ana, 160)
  expect(tap(link('Beto'))).toBe(false)
})

test('a row slid back can be slid again, and so can one closed while already at 0', () => {
  const { ana, link, outside } = renderList()
  slide(ana, 160)
  slide(ana, 0)
  expect(tap(link('Beto'))).toBe(true)

  // At 0 by the time the lift closes it, with no scroll event to say so.
  slide(ana, 160)
  press(outside)
  ana.scrollLeft = 0
  lift(outside)
  slide(ana, 160)

  expect(tap(link('Beto'))).toBe(false)
})

test('a row closed by a tap can be slid again once it reaches 0', () => {
  const { ana, link, outside } = renderList()
  slide(ana, 160)
  tap(outside)
  slide(ana, 0)
  slide(ana, 160)

  expect(tap(link('Beto'))).toBe(false)
})

test('a child that stops the pointer events does not keep the row open', () => {
  const { ana, outside } = renderList()
  outside.addEventListener('pointerdown', (event) => event.stopPropagation())
  outside.addEventListener('pointerup', (event) => event.stopPropagation())
  slide(ana, 160)

  tap(outside)

  expect(ana.scrollLeft).toBe(0)
})

test('a second finger does not replace the press of the first one', () => {
  const { ana, link, outside, spies } = renderList()
  slide(ana, 160)

  press(link('Beto'))
  fireEvent.pointerDown(outside, { isPrimary: false })
  fireEvent.pointerUp(outside, { isPrimary: false })
  fireEvent.pointerCancel(outside, { isPrimary: false })
  expect(ana.scrollLeft).toBe(160)
  lift(link('Beto'))

  expect(click(link('Beto'))).toBe(false)
  expect(spies.openBeto).not.toHaveBeenCalled()
})

/** What the component's source reaches for and may not, as a list of problems. */
function sourceProblems(code: string): string[] {
  const problems: string[] = []
  for (const match of code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](?:[^'"]*\/)?(screens|api|copy)(?:\/[^'"]*)?['"]/g)) {
    problems.push(`imports from ${match[1] ?? ''}/`)
  }
  if (/touchmove/i.test(code)) problems.push('handles touchmove')
  if (/pointermove/i.test(code)) problems.push('handles pointermove')
  return problems
}

test('the source imports nothing from screens, api or copy and follows no finger', () => {
  expect(sourceProblems(source)).toEqual([])
})

test.each([
  ["import DebtorRow from '../screens/clientes/DebtorRow'", 'imports from screens/'],
  ["import type { Sale } from '../api/sales'", 'imports from api/'],
  ["import { copy } from '../copy'", 'imports from copy/'],
  ["import '../copy/es'", 'imports from copy/'],
  ["const load = () => import('../api/sales')", 'imports from api/'],
  ['<div onTouchMove={follow} />', 'handles touchmove'],
  ["row.addEventListener('pointermove', follow)", 'handles pointermove'],
])('the source check refuses %s', (line, problem) => {
  expect(sourceProblems(`${source}\n${line}`)).toEqual([problem])
})
