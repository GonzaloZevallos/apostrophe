/**
 * `SlidingRow` at the component seam: what the row holds and in which order, what it leaves as
 * the caller wrote it, which one row of the page is open, what closes it, what a tap does meanwhile
 * and what its source may not reach for. jsdom lays nothing out and has no finger, so this file
 * says nothing about how the row moves or where it stops: a slide here is `scrollLeft` set by hand
 * and its `scroll` event, and a tap is the three events a browser sends.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { MemoryRouter } from 'react-router'
import { expect, expectTypeOf, test, vi } from 'vitest'
import { SALES } from '../routes'
import Boton from './Boton'
import BotonLink from './BotonLink'
import SlidingRow, { LIST_ROW_ATTRIBUTE, SLIDING_ROW_ACTION_CLASS } from './SlidingRow'
import source from './SlidingRow.tsx?raw'
import fullSlideSource from './slidingRowFullSlide.ts?raw'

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

test('the scroll of a row slid back to 0 releases it, before any press', () => {
  const removed = vi.spyOn(document, 'removeEventListener')
  const { ana } = renderList()
  slide(ana, 160)
  expect(removed).not.toHaveBeenCalled()

  slide(ana, 0)

  expect(removed).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)
  removed.mockRestore()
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

/** One open row, `Ana`, with the actions given. */
function renderOpenRow(...actions: [ReactElement, ...ReactElement[]]) {
  render(
    <SlidingRow actions={actions}>
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )
  const row = rowOf(screen.getByRole('link', { name: 'Ana' }))
  slide(row, 160)
  return row
}

test('a tap on an action of the open row runs it and closes the row, and its click is not prevented', () => {
  const { ana, spies } = renderList()
  slide(ana, 160)
  const remind = screen.getByRole('button', { name: 'Remind' })

  press(remind)
  lift(remind)
  // The lift alone closes nothing: only the action's click does.
  expect(ana.scrollLeft).toBe(160)
  expect(click(remind)).toBe(true)

  expect(spies.remind).toHaveBeenCalledOnce()
  expect(ana.scrollLeft).toBe(0)
})

test('a keyboard click on an action runs it and leaves the row open', () => {
  const { ana, spies } = renderList()
  slide(ana, 160)

  click(screen.getByRole('button', { name: 'Remind' }), 0)

  expect(spies.remind).toHaveBeenCalledOnce()
  expect(ana.scrollLeft).toBe(160)
})

test('an action that stops propagation still closes the row', () => {
  const row = renderOpenRow(
    <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS} onClick={(event) => event.stopPropagation()}>
      Remind
    </button>,
  )

  tap(screen.getByRole('button', { name: 'Remind' }))

  expect(row.scrollLeft).toBe(0)
})

test.each([
  ['disabled', { disabled: true }],
  ['aria-disabled', { 'aria-disabled': true }],
])('a tap on a %s action leaves the row open', (_, unavailable) => {
  const row = renderOpenRow(
    <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS} {...unavailable}>
      <span>Remind</span>
    </button>,
  )

  tap(screen.getByText('Remind'))

  expect(row.scrollLeft).toBe(160)
})

test('an action marked aria-disabled="false" is available', () => {
  const row = renderOpenRow(
    <button key="remind" type="button" className={SLIDING_ROW_ACTION_CLASS} aria-disabled="false">
      Remind
    </button>,
  )

  tap(screen.getByRole('button', { name: 'Remind' }))

  expect(row.scrollLeft).toBe(0)
})

test('a click in a child that an action renders through a portal does not count as the action', () => {
  const row = renderOpenRow(
    <div key="remind" className={SLIDING_ROW_ACTION_CLASS}>
      {createPortal(<button type="button">Confirm</button>, document.body)}
    </div>,
  )

  click(screen.getByRole('button', { name: 'Confirm' }))

  expect(row.scrollLeft).toBe(160)
})

test.each([
  ['the page', () => document],
  ['a pane that holds the row', () => screen.getByTestId('pane')],
])('a scroll of %s closes the open row', (_, scrolled) => {
  const { ana } = renderList()
  slide(ana, 160)

  fireEvent.scroll(scrolled())

  expect(ana.scrollLeft).toBe(0)
})

test('a scroll of something that does not hold the open row leaves it open', () => {
  const { ana, outside } = renderList()
  slide(ana, 160)

  fireEvent.scroll(outside)

  expect(ana.scrollLeft).toBe(160)
})

test('a tap that started with a row open is swallowed even if a page scroll closed the row under it', () => {
  const { ana, link } = renderList()
  slide(ana, 160)

  press(link('Beto'))
  fireEvent.scroll(document)
  lift(link('Beto'))

  expect(click(link('Beto'))).toBe(false)
})

test('a lift never closes a row opened after its press', () => {
  const { ana, beto, outside } = renderList()
  slide(ana, 160)

  press(outside)
  slide(beto, 160)
  lift(outside)

  expect(beto.scrollLeft).toBe(160)
})

/** The types of one set of `document` listeners, in alphabetical order. */
const types = ['click', 'focusin', 'focusout', 'keydown', 'pointercancel', 'pointerdown', 'pointerup', 'scroll']

test('however many rows are mounted there is at most one set of document listeners, and none when idle', () => {
  const added = vi.spyOn(document, 'addEventListener')
  const removed = vi.spyOn(document, 'removeEventListener')
  /** By type, how many listeners are on `document` since the rows were mounted. */
  const live = () =>
    types.map(
      (type) =>
        added.mock.calls.filter((call) => call[0] === type).length - removed.mock.calls.filter((call) => call[0] === type).length,
    )
  const none = types.map(() => 0)
  const oneSet = types.map(() => 1)
  const { ana, beto, link, outside } = renderList()
  added.mockClear()
  removed.mockClear()

  expect(live()).toEqual(none)
  slide(ana, 160)
  expect(live()).toEqual(oneSet)
  slide(beto, 160)
  expect(live()).toEqual(oneSet)
  tap(link('Beto'))
  expect(live()).toEqual(none)

  slide(beto, 0)
  slide(beto, 160)
  tap(outside)
  expect(live()).toEqual(none)
  added.mockRestore()
  removed.mockRestore()
})

test.each([
  ['open', () => {}],
  ['pressed', (link: Element) => press(link)],
  ['waiting to swallow a click', (link: Element) => (press(link), lift(link))],
])('unmounting while a row is %s removes the document listeners', (_, leave) => {
  const added = vi.spyOn(document, 'addEventListener')
  const removed = vi.spyOn(document, 'removeEventListener')
  const { ana, link, unmount } = renderList()
  added.mockClear()
  removed.mockClear()
  slide(ana, 160)
  leave(link('Beto'))

  unmount()

  const pairs = (calls: typeof added.mock.calls) => calls.map(([type, listener]) => [type, listener])
  expect(pairs(removed.mock.calls)).toEqual(expect.arrayContaining(pairs(added.mock.calls)))
  expect(removed.mock.calls.length).toBeGreaterThanOrEqual(added.mock.calls.length)
  added.mockRestore()
  removed.mockRestore()
})

/** Two sliding rows and a control outside them, where either row can be taken off the screen. */
function Removable({ ana, beto }: { ana: boolean; beto: boolean }) {
  const action = [<button key="act" type="button">Act</button>] as const
  return (
    <>
      {ana && (
        <SlidingRow key="ana" actions={action}>
          <a href="#ana">Ana</a>
        </SlidingRow>
      )}
      {beto && (
        <SlidingRow key="beto" actions={action}>
          <a href="#beto">Beto</a>
        </SlidingRow>
      )}
      <button type="button">Outside</button>
    </>
  )
}

test('removing the open row frees its place and leaves the next tap alone', () => {
  const view = render(<Removable ana beto />)
  slide(rowOf(screen.getByRole('link', { name: 'Ana' })), 160)

  view.rerender(<Removable ana={false} beto />)

  expect(tap(screen.getByRole('link', { name: 'Beto' }))).toBe(true)
})

test('removing the open row during a press outside every row drops that press', () => {
  const removed = vi.spyOn(document, 'removeEventListener')
  const view = render(<Removable ana beto />)
  slide(rowOf(screen.getByRole('link', { name: 'Ana' })), 160)
  press(screen.getByRole('button', { name: 'Outside' }))
  expect(removed).not.toHaveBeenCalled()

  view.rerender(<Removable ana={false} beto />)

  expect(removed).toHaveBeenCalledWith('pointerup', expect.any(Function), true)
  removed.mockRestore()
})

test('removing the open row during a press on another row still swallows that click, and only that one', () => {
  const view = render(<Removable ana beto />)
  slide(rowOf(screen.getByRole('link', { name: 'Ana' })), 160)
  const beto = screen.getByRole('link', { name: 'Beto' })
  press(beto)

  view.rerender(<Removable ana={false} beto />)
  lift(beto)

  expect(click(beto)).toBe(false)
  expect(tap(beto)).toBe(true)
})

test('removing the pressed row drops its press, so the row stays as it was', () => {
  const view = render(<Removable ana beto />)
  const ana = rowOf(screen.getByRole('link', { name: 'Ana' }))
  slide(ana, 160)
  const beto = screen.getByRole('link', { name: 'Beto' })
  press(beto)

  view.rerender(<Removable ana beto={false} />)
  lift(screen.getByRole('button', { name: 'Outside' }))

  expect(ana.scrollLeft).toBe(160)
})

test('removing the row that waits for a click drops the swallow', () => {
  const removed = vi.spyOn(document, 'removeEventListener')
  const view = render(<Removable ana beto />)
  slide(rowOf(screen.getByRole('link', { name: 'Ana' })), 160)
  const beto = screen.getByRole('link', { name: 'Beto' })
  press(beto)
  lift(beto)
  removed.mockClear()

  view.rerender(<Removable ana beto={false} />)

  expect(removed).toHaveBeenCalledWith('click', expect.any(Function), true)
  removed.mockRestore()
})

/** Two rows with focusable actions: `Ana` with `Remind` and the unavailable `Later`, and `Beto`
 * with `Collect`; a pane that takes focus around them. Both rows open at `160`. */
interface FocusListProps {
  /** A new one replaces the `Remind` button. */
  remindId?: string
  remindDisabled?: boolean
  onRemind?: (event: MouseEvent) => void
}

function FocusList({ remindId = 'remind', remindDisabled = false, onRemind }: FocusListProps) {
  return (
    <div data-testid="pane" tabIndex={-1}>
      <SlidingRow
        actions={[
          <button
            key={remindId}
            type="button"
            className={SLIDING_ROW_ACTION_CLASS}
            disabled={remindDisabled}
            onClick={(event) => onRemind?.(event.nativeEvent)}
          >
            Remind
          </button>,
          <button key="later" type="button" className={SLIDING_ROW_ACTION_CLASS} aria-disabled="true">
            Later
          </button>,
        ]}
      >
        <a href="#ana">Ana</a>
      </SlidingRow>
      <SlidingRow
        actions={[
          <button key="collect" type="button" className={SLIDING_ROW_ACTION_CLASS}>
            Collect
          </button>,
        ]}
      >
        <a href="#beto">Beto</a>
      </SlidingRow>
      <button type="button">Outside</button>
    </div>
  )
}

/** jsdom lays nothing out: the row is given the widths that put its open position at `160`. */
function measure(row: Element) {
  Object.defineProperty(row, 'scrollWidth', { configurable: true, value: 540 })
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: 380 })
}

function renderFocusList(props: FocusListProps = {}) {
  const view = render(<FocusList {...props} />)
  const link = (name: string) => screen.getByRole('link', { name })
  const button = (name: string) => screen.getByRole('button', { name })
  const ana = rowOf(link('Ana'))
  const beto = rowOf(link('Beto'))
  measure(ana)
  measure(beto)
  return {
    ...view,
    ana,
    beto,
    link,
    remind: button('Remind'),
    later: button('Later'),
    collect: button('Collect'),
    outside: button('Outside'),
    pane: screen.getByTestId('pane'),
    replaceRemind: () => view.rerender(<FocusList {...props} remindId="another" />),
    disableRemind: (disabled: boolean) => view.rerender(<FocusList {...props} remindDisabled={disabled} />),
  }
}

type FocusView = ReturnType<typeof renderFocusList>

/** The page moving under the rows: it closes the open one, unless focus holds it. */
const scrollPage = () => fireEvent.scroll(document)

/** Every position written to the row from here on. */
function writesTo(row: Element): number[] {
  const writes: number[] = []
  let left = row.scrollLeft
  Object.defineProperty(row, 'scrollLeft', {
    configurable: true,
    get: () => left,
    set: (value: number) => {
      left = value
      writes.push(value)
    },
  })
  return writes
}

test('focusing an action reveals its row and closes another', () => {
  const { ana, beto, remind, collect } = renderFocusList()

  remind.focus()
  expect(ana.scrollLeft).toBe(160)

  collect.focus()
  expect(ana.scrollLeft).toBe(0)
  expect(beto.scrollLeft).toBe(160)
})

test('focus between two actions of a row never sends it back', () => {
  const { ana, remind, later } = renderFocusList()
  const writes = writesTo(ana)

  remind.focus()
  later.focus()

  expect(writes).toEqual([160, 160])
})

test.each([
  ["the row's own link", (view: FocusView) => view.link('Ana')],
  ['a control outside', (view: FocusView) => view.outside],
])('focus leaving the actions for %s closes the row before that element hears of it', (_, to) => {
  const view = renderFocusList()
  view.remind.focus()
  const seen: number[] = []
  to(view).addEventListener('focus', () => seen.push(view.ana.scrollLeft))

  to(view).focus()

  expect(seen).toEqual([0])
})

test('a keyboard activation has a detail of 0, runs the action once and keeps the row open', async () => {
  const details: number[] = []
  const { ana, remind } = renderFocusList({ onRemind: (event) => details.push(event.detail) })
  remind.focus()

  await userEvent.keyboard('{Enter}')

  expect(details).toEqual([0])
  expect(ana.scrollLeft).toBe(160)
})

test('a page scroll keeps the row that holds the focus, until a tap has cleared that hold', () => {
  const { ana, remind, later } = renderFocusList()
  remind.focus()

  scrollPage()
  expect(ana.scrollLeft).toBe(160)

  tap(later)
  scrollPage()
  expect(ana.scrollLeft).toBe(0)
})

test('a row closed by opening another does not stay held by focus when it is slid open again', () => {
  const { ana, beto, remind } = renderFocusList()
  remind.focus()
  slide(beto, 160)
  slide(ana, 0)
  slide(ana, 160)

  scrollPage()

  expect(ana.scrollLeft).toBe(0)
})

test('a row still closing whose action takes focus is open again', () => {
  const { ana, beto, outside, remind } = renderFocusList()
  slide(ana, 160)
  tap(outside)
  remind.focus()

  // A smooth scroll has not moved the row yet when another one is opened over it.
  ana.scrollLeft = 0
  slide(beto, 40)
  slide(ana, 90)

  expect(beto.scrollLeft).toBe(0)
})

test('a portalled child that takes the focus closes the row and works, and focus back reveals it', () => {
  const confirm = vi.fn()
  const row = renderOpenRow(
    <div key="remind" className={SLIDING_ROW_ACTION_CLASS}>
      <button type="button">Remind</button>
      {createPortal(
        <button type="button" onClick={confirm}>
          Confirm
        </button>,
        document.body,
      )}
    </div>,
  )
  measure(row)
  const remind = screen.getByRole('button', { name: 'Remind' })
  const inDialog = screen.getByRole('button', { name: 'Confirm' })
  remind.focus()

  inDialog.focus()
  expect(row.scrollLeft).toBe(0)
  tap(inDialog)
  expect(confirm).toHaveBeenCalledOnce()

  remind.focus()
  expect(row.scrollLeft).toBe(160)
})

test('a slid row closes when focus lands outside its actions', () => {
  const { ana, outside } = renderFocusList()
  slide(ana, 160)

  outside.focus()

  expect(ana.scrollLeft).toBe(0)
})

test.each([
  ['a page scroll', () => scrollPage()],
  ['focus on a control outside', (view: FocusView) => view.outside.focus()],
])('a replaced action leaves its row open until %s', (_, next) => {
  const view = renderFocusList()
  view.remind.focus()

  view.replaceRemind()
  expect(view.ana.scrollLeft).toBe(160)

  next(view)
  expect(view.ana.scrollLeft).toBe(0)
})

test('a mouse press on another row that moves the focus before the lift is still swallowed', () => {
  const { ana, link, remind } = renderFocusList()
  remind.focus()

  press(link('Beto'))
  link('Beto').focus()
  lift(link('Beto'))

  expect(click(link('Beto'))).toBe(false)
  expect(ana.scrollLeft).toBe(0)
})

test('a tap on another row is swallowed even if the row opened by focus has not moved yet', () => {
  const { ana, link, remind } = renderFocusList()
  remind.focus()
  ana.scrollLeft = 0

  expect(tap(link('Beto'))).toBe(false)
})

test('a row held by focus is not released by its own scroll at 0', () => {
  const { ana, link, remind } = renderFocusList()
  remind.focus()

  slide(ana, 0)
  scrollPage()

  // Still the open row: a tap on another one only closes it.
  expect(tap(link('Beto'))).toBe(false)
})

test('after a press elsewhere the own scroll at 0 releases the row, and the press is still swallowed', () => {
  const { ana, link, remind } = renderFocusList()
  remind.focus()
  press(link('Beto'))
  slide(ana, 0)
  ana.scrollLeft = 90

  scrollPage()
  expect(ana.scrollLeft).toBe(90)

  lift(link('Beto'))
  expect(click(link('Beto'))).toBe(false)
})

test.each([
  ['before the lift', true],
  ['after the lift', false],
])('the focus of a press on an action, arriving %s, does not leave the row held by focus', (_, early) => {
  const { ana, later } = renderFocusList()
  slide(ana, 160)

  press(later)
  if (early) later.focus()
  lift(later)
  if (!early) later.focus()
  click(later)
  expect(ana.scrollLeft).toBe(160)

  scrollPage()
  expect(ana.scrollLeft).toBe(0)
})

test('the focus of a press on an action of a closed row does not open it', () => {
  const { ana, remind } = renderFocusList()

  press(remind)
  remind.focus()

  expect(ana.scrollLeft).toBe(0)
})

test.each([
  ['a key press', (view: FocusView) => fireEvent.keyDown(view.remind, { key: 'Tab' })],
  ['a cancelled press', (view: FocusView) => fireEvent.pointerCancel(view.remind, { isPrimary: true })],
  ['the next press', (view: FocusView) => press(view.outside)],
])('after %s, focus on the pressed action reveals the row again', (_, next) => {
  const view = renderFocusList()
  press(view.remind)

  next(view)
  view.remind.focus()

  expect(view.ana.scrollLeft).toBe(160)
})

test.each([
  ['a second finger on an action', (view: FocusView) => fireEvent.pointerDown(view.remind, { isPrimary: false })],
  ["a press on the row's content", (view: FocusView) => press(view.link('Ana'))],
])('%s does not keep the focus from revealing the row', (_, before) => {
  const view = renderFocusList()

  before(view)
  view.remind.focus()

  expect(view.ana.scrollLeft).toBe(160)
})

test('after a tap on an action, a key press and focus on another one holds the row again', () => {
  const { ana, remind, later } = renderFocusList()
  slide(ana, 160)
  tap(later)

  fireEvent.keyDown(later, { key: 'Tab' })
  remind.focus()
  scrollPage()

  expect(ana.scrollLeft).toBe(160)
})

test('an action whose handler moves the focus away and back reveals its row again', () => {
  const button = (name: string) => screen.getByRole('button', { name })
  const { ana, remind } = renderFocusList({
    onRemind: () => {
      button('Outside').focus()
      button('Remind').focus()
    },
  })
  slide(ana, 160)

  tap(remind)

  expect(ana.scrollLeft).toBe(160)
})

test('focus that code moves to another row during a press on an action opens that row', () => {
  const { ana, beto, remind, collect } = renderFocusList()
  slide(ana, 160)

  press(remind)
  collect.focus()

  expect(ana.scrollLeft).toBe(0)
  expect(beto.scrollLeft).toBe(160)
})

test('a press on an action that moves the focus to what holds the rows leaves the row open', () => {
  const { ana, later, pane } = renderFocusList()
  slide(ana, 160)

  press(later)
  pane.focus()

  expect(ana.scrollLeft).toBe(160)
})

test('a second tap that reopens a closing row still does not leave it held by focus', () => {
  const { ana, remind, later } = renderFocusList()
  slide(ana, 160)
  tap(remind)
  ana.scrollLeft = 90

  press(later)
  fireEvent.scroll(ana)
  lift(later)
  later.focus()
  click(later)
  scrollPage()

  expect(ana.scrollLeft).toBe(0)
})

/** Lets what a `focusout` with no `relatedTarget` left for later run. */
const settle = () => Promise.resolve()

test('focus that leaves the actions for nowhere closes the row', async () => {
  const { ana, remind } = renderFocusList()
  remind.focus()

  remind.blur()
  await settle()

  expect(ana.scrollLeft).toBe(0)
})

test('an action replaced as it loses the focus leaves its row to the next page scroll', async () => {
  const { ana, remind, replaceRemind } = renderFocusList()
  remind.focus()

  remind.blur()
  replaceRemind()
  await settle()
  expect(ana.scrollLeft).toBe(160)

  scrollPage()
  expect(ana.scrollLeft).toBe(0)
})

test('focus that comes back to the action at once keeps the row open and held', async () => {
  const { ana, remind } = renderFocusList()
  remind.focus()

  remind.blur()
  remind.focus()
  await settle()
  scrollPage()

  expect(ana.scrollLeft).toBe(160)
})

test('an action disabled as it loses the focus leaves its row open, and holds it again once enabled', async () => {
  const { ana, remind, disableRemind } = renderFocusList()
  remind.focus()

  // In this order: jsdom ignores `blur()` on a button that is already disabled.
  remind.blur()
  disableRemind(true)
  await settle()
  expect(ana.scrollLeft).toBe(160)
  scrollPage()
  expect(ana.scrollLeft).toBe(0)

  disableRemind(false)
  remind.focus()
  scrollPage()
  expect(ana.scrollLeft).toBe(160)
})

test('a press on an unavailable action that takes the focus from another one leaves the row open', async () => {
  const { ana, remind, later } = renderFocusList()
  remind.focus()

  press(later)
  remind.blur()
  lift(later)
  await settle()
  click(later)

  expect(ana.scrollLeft).toBe(160)
})

/** What a browser sends the focused element when its window loses the focus and gets it back. */
function switchWindow(element: Element) {
  fireEvent.focusOut(element)
  fireEvent.focusIn(element)
}

/** `Remind` keeps the focus and its row is closed: what a tap on it leaves. */
function tapAndKeepFocus(view: FocusView) {
  view.remind.focus()
  tap(view.remind)
}

test('coming back from another window does not reopen a row closed with its action focused', () => {
  const view = renderFocusList()
  tapAndKeepFocus(view)

  switchWindow(view.remind)

  expect(view.ana.scrollLeft).toBe(0)
})

test('coming back from another window leaves a row held by focus open and held', async () => {
  const { ana, remind } = renderFocusList()
  remind.focus()

  switchWindow(remind)
  await settle()
  scrollPage()

  expect(ana.scrollLeft).toBe(160)
})

test.each([
  [
    'the focus leaves and returns',
    (view: FocusView) => {
      view.remind.blur()
      view.remind.focus()
    },
  ],
  [
    'the focus arrives from somewhere',
    (view: FocusView) => {
      fireEvent.focusOut(view.remind)
      fireEvent.focusIn(view.remind, { relatedTarget: view.outside })
    },
  ],
])('after a window switch, the row is revealed again when %s', (_, comeBack) => {
  const view = renderFocusList()
  tapAndKeepFocus(view)
  switchWindow(view.remind)

  comeBack(view)

  expect(view.ana.scrollLeft).toBe(160)
})

test.each([
  ['an action of another row', (view: FocusView) => view.remind],
  ['a control outside the rows', (view: FocusView) => view.outside],
])('coming back to %s closes no row slid open meanwhile', (_, focusedOn) => {
  const view = renderFocusList()
  const focused = focusedOn(view)
  focused.focus()
  slide(view.beto, 160)

  switchWindow(focused)

  expect(view.beto.scrollLeft).toBe(160)
  expect(view.ana.scrollLeft).toBe(0)
})

test('what a window switch remembered is forgotten once the focus lands elsewhere', () => {
  const { ana, remind, outside, replaceRemind } = renderFocusList()
  outside.focus()
  slide(ana, 160)
  fireEvent.focusOut(outside)
  // With no row open nothing hears the focus leave the control.
  slide(ana, 0)
  remind.focus()
  replaceRemind()

  outside.focus()

  expect(ana.scrollLeft).toBe(0)
})

test('a press on an action with no row open puts the listeners on, and its click takes them off', () => {
  const added = vi.spyOn(document, 'addEventListener')
  const removed = vi.spyOn(document, 'removeEventListener')
  const { remind } = renderFocusList()
  added.mockClear()
  removed.mockClear()

  press(remind)
  expect(added.mock.calls.map(([type]) => type).sort()).toEqual(types)
  expect(removed).not.toHaveBeenCalled()

  click(remind)
  expect(removed.mock.calls.length).toBe(added.mock.calls.length)
  added.mockRestore()
  removed.mockRestore()
})

test.each([
  ['holding the focus', (view: FocusView) => view.remind.focus()],
  ['with a press pending on its actions', (view: FocusView) => press(view.remind)],
])('unmounting a row %s removes the document listeners', (_, leave) => {
  const added = vi.spyOn(document, 'addEventListener')
  const removed = vi.spyOn(document, 'removeEventListener')
  const view = renderFocusList()
  added.mockClear()
  removed.mockClear()
  leave(view)

  view.unmount()

  expect(removed.mock.calls.length).toBeGreaterThanOrEqual(added.mock.calls.length)
  expect(added.mock.calls.length).toBeGreaterThan(0)
  // Nor does the row still hear its own actions.
  const writes = writesTo(view.ana)
  fireEvent.focusIn(view.remind)
  fireEvent.focusOut(view.remind, { relatedTarget: document.body })
  expect(writes).toEqual([])
  added.mockRestore()
  removed.mockRestore()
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

test.each([
  ['SlidingRow.tsx', source],
  ['slidingRowFullSlide.ts', fullSlideSource],
])('the source of %s imports nothing from screens, api or copy and follows no finger', (_, code) => {
  expect(sourceProblems(code)).toEqual([])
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
  expect(sourceProblems(`${fullSlideSource}\n${line}`)).toEqual([problem])
})

/** The row of the renderOpenRow kind, closed, with two children a finger can land on. */
function renderSlidable() {
  const view = render(
    <>
      <SlidingRow actions={[<button key="collect" type="button">Collect</button>]}>
        <a href="#ana">Ana</a>
      </SlidingRow>
      <button type="button">Outside</button>
    </>,
  )
  const link = screen.getByRole('link', { name: 'Ana' })
  return {
    ...view,
    link,
    row: rowOf(link),
    action: screen.getByRole('button', { name: 'Collect' }),
    outside: screen.getByRole('button', { name: 'Outside' }),
  }
}

test.each([
  ['to the left', 90],
  ['past its start', -12],
])('a row that scrolls %s is marked as slid', (_, left) => {
  const { row } = renderSlidable()
  expect(row).not.toHaveAttribute('data-slid')

  slide(row, left)

  expect(row).toHaveAttribute('data-slid')
})

/** What a touch event carries: every finger still on the screen, by what it landed on, and as
 * `changedTouches` the last of them, which a `touchstart` reads as the one that just landed. */
const fingers = (...targets: Element[]) => {
  const touches = targets.map((target, identifier) => ({ identifier, target }))
  return { touches, changedTouches: touches.slice(-1) }
}

test('back at 0 with the finger down the row stays marked, and the lift clears it', () => {
  const { row, link } = renderSlidable()
  fireEvent.touchStart(link, fingers(link))
  slide(row, 90)

  slide(row, 0)
  expect(row).toHaveAttribute('data-slid')

  fireEvent.touchEnd(link, fingers())
  expect(row).not.toHaveAttribute('data-slid')
})

test('a cancelled touch counts as a lifted finger', () => {
  const { row, link } = renderSlidable()
  fireEvent.touchStart(link, fingers(link))
  slide(row, 90)
  slide(row, 0)

  fireEvent.touchCancel(link, fingers())

  expect(row).not.toHaveAttribute('data-slid')
})

test('a row lifted while away from 0 stays marked until it is back', () => {
  const { row, link } = renderSlidable()
  fireEvent.touchStart(link, fingers(link))
  slide(row, 90)

  fireEvent.touchEnd(link, fingers())
  expect(row).toHaveAttribute('data-slid')

  slide(row, 0)
  expect(row).not.toHaveAttribute('data-slid')
})

test('with fingers on two children the mark stays until both have lifted', () => {
  const { row, link, action } = renderSlidable()
  fireEvent.touchStart(link, fingers(link))
  fireEvent.touchStart(action, fingers(link, action))
  slide(row, 90)
  slide(row, 0)

  fireEvent.touchEnd(link, fingers(action))
  expect(row).toHaveAttribute('data-slid')

  fireEvent.touchEnd(action, fingers())
  expect(row).not.toHaveAttribute('data-slid')
})

test('a finger outside the row does not count as a finger on it', () => {
  const { row, link, outside } = renderSlidable()
  fireEvent.touchStart(link, fingers(outside, link))
  slide(row, 90)
  slide(row, 0)

  fireEvent.touchEnd(link, fingers(outside))

  expect(row).not.toHaveAttribute('data-slid')
})

/** The row's own touch listeners, kept apart from the `document` inventory above. */
const touchTypes = ['touchcancel', 'touchend', 'touchstart']

test('the row has one passive listener per touch type, and unmounting removes those same ones', () => {
  const added = vi.spyOn(EventTarget.prototype, 'addEventListener')
  const removed = vi.spyOn(EventTarget.prototype, 'removeEventListener')
  const { row, unmount } = renderSlidable()
  const touchOn = (spy: typeof added | typeof removed) =>
    spy.mock.calls
      .map((call, index) => ({ target: spy.mock.contexts[index], call }))
      .filter(({ target, call }) => target === row && touchTypes.includes(call[0]))
      .map(({ call }) => call)
      .sort(([one], [other]) => one.localeCompare(other))
  const registered = touchOn(added)
  expect(registered.map(([type, , options]) => [type, options])).toEqual(touchTypes.map((type) => [type, { passive: true }]))

  unmount()

  const pairs = (calls: typeof registered) => calls.map(([type, listener]) => [type, listener])
  expect(pairs(touchOn(removed))).toEqual(pairs(registered))
  added.mockRestore()
  removed.mockRestore()
})

test.each([
  ['a scroll', (row: Element) => slide(row, 90), false],
  ['a lift', (row: Element) => fireEvent.touchEnd(row, fingers()), true],
])('after unmounting, %s sent to the detached row changes nothing on it', (_, send, slid) => {
  const { row, link, unmount } = renderSlidable()
  if (slid) {
    fireEvent.touchStart(link, fingers(link))
    slide(row, 90)
    row.scrollLeft = 0
  }
  unmount()

  send(row)

  expect(row.hasAttribute('data-slid')).toBe(slid)
})

const ROW_WIDTH = 390
/** A position past both points of the row: 60 % (234) and 55 % (214.5). */
const PAST = 260

/** A row with the option, laid out as `ROW_WIDTH` wide, and its one action. */
function renderFullSlide(width = ROW_WIDTH) {
  const run = vi.fn()
  const view = render(
    <SlidingRow
      fullSlide
      actions={[
        <button key="collect" type="button" className={SLIDING_ROW_ACTION_CLASS} onClick={run}>
          Collect
        </button>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )
  const link = screen.getByRole('link', { name: 'Ana' })
  const row = rowOf(link)
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: width })
  return { ...view, link, row, run, action: screen.getByRole('button', { name: 'Collect' }) }
}

const touchStart = (element: Element) => fireEvent.touchStart(element, fingers(element))
const touchEnd = (element: Element) => fireEvent.touchEnd(element, fingers())

/** One finger down on the content, sliding the row to each position in turn. */
function drag(view: { link: Element; row: Element }, ...positions: number[]) {
  touchStart(view.link)
  for (const left of positions) slide(view.row, left)
}

test('a release past the point runs the action once and closes the row', () => {
  const view = renderFullSlide()

  drag(view, PAST)
  expect(view.row).toHaveAttribute('data-full-slide')
  touchEnd(view.link)

  expect(view.run).toHaveBeenCalledOnce()
  expect(view.row.scrollLeft).toBe(0)
  expect(view.row).not.toHaveAttribute('data-full-slide')
})

/** A tap as a browser with touch sends it, the finger still. */
function still(element: Element) {
  press(element)
  touchStart(element)
  lift(element)
  touchEnd(element)
}

/** A full slide that ran, with the row still on its way back at `position`. */
function returning(position = 300) {
  const view = renderFullSlide()
  drag(view, PAST)
  touchEnd(view.link)
  view.row.scrollLeft = position
  view.run.mockClear()
  return view
}

test('a still tap on a row that is returning past the point runs nothing and shows no sign', () => {
  const view = returning()

  still(view.link)

  expect(view.run).not.toHaveBeenCalled()
  expect(view.row).not.toHaveAttribute('data-full-slide')
})

test('a still tap on the content of a held row past the point runs nothing', () => {
  const view = renderFullSlide()
  slide(view.row, 300)

  press(view.link)
  touchStart(view.link)
  expect(view.row).not.toHaveAttribute('data-full-slide')
  lift(view.link)
  touchEnd(view.link)

  expect(view.run).not.toHaveBeenCalled()
})

test('a vertical scroll that starts on a returning row runs nothing', () => {
  const view = returning()

  press(view.link)
  touchStart(view.link)
  fireEvent.pointerCancel(view.link, { isPrimary: true })
  slide(view.row, 270)
  touchEnd(view.link)

  expect(view.run).not.toHaveBeenCalled()
})

test.each([
  ['slid left again', [340]],
  ['taken back and then slid past the point', [120, PAST]],
])('a returning row caught and %s runs once', (_, positions) => {
  const view = returning()

  drag(view, ...positions)
  touchEnd(view.link)

  expect(view.run).toHaveBeenCalledOnce()
})

test.each([
  ['past the point runs once', 220, 1],
  ['short of the point runs nothing', 200, 0],
])('a touch that slid left once stays able to run: caught at 250, to 300, back, lift %s', (_, end, runs) => {
  const view = renderFullSlide()
  view.row.scrollLeft = 250

  drag(view, 300, end)
  expect(view.row.hasAttribute('data-full-slide')).toBe(runs === 1)
  touchEnd(view.link)

  expect(view.run).toHaveBeenCalledTimes(runs)
})

test('the slide may show only at the release: its position is read there', () => {
  const view = renderFullSlide()
  touchStart(view.link)
  view.row.scrollLeft = PAST

  touchEnd(view.link)

  expect(view.run).toHaveBeenCalledOnce()
})

test('movement with no finger on the row shows no sign and runs nothing', () => {
  const view = renderFullSlide()
  drag(view, 100)
  touchEnd(view.link)

  slide(view.row, PAST)

  expect(view.row).not.toHaveAttribute('data-full-slide')
  expect(view.run).not.toHaveBeenCalled()
})

test('the sign turns on at 60 % and off only below 55 %, and a release does what it shows', () => {
  const view = renderFullSlide()
  const shown = () => view.row.hasAttribute('data-full-slide')
  drag(view, 233)
  expect(shown()).toBe(false)
  slide(view.row, 234)
  expect(shown()).toBe(true)
  slide(view.row, 215)
  expect(shown()).toBe(true)
  slide(view.row, 214)
  expect(shown()).toBe(false)
  slide(view.row, 233)
  expect(shown()).toBe(false)

  touchEnd(view.link)

  expect(view.run).not.toHaveBeenCalled()
})

test('between 55 % and 60 % a release runs the action when the sign is on', () => {
  const view = renderFullSlide()
  drag(view, PAST, 215)

  touchEnd(view.link)

  expect(view.run).toHaveBeenCalledOnce()
})

test('a row of no width is never past the point', () => {
  const view = renderFullSlide(0)

  drag(view, PAST)
  expect(view.row).not.toHaveAttribute('data-full-slide')
  touchEnd(view.link)

  expect(view.run).not.toHaveBeenCalled()
})

/** A touch event of a finger of its own: those on the screen, and the one it is about. */
const event = (changed: { identifier: number; target: Element }, ...others: { identifier: number; target: Element }[]) => ({
  touches: [...others, changed],
  changedTouches: [changed],
})
/** The same for a lift or a cancel: the finger it is about is no longer on the screen. */
const gone = (changed: { identifier: number; target: Element }, ...left: { identifier: number; target: Element }[]) => ({
  touches: left,
  changedTouches: [changed],
})

/** Two fingers on the row, on two of its children. */
function twoFingers() {
  const view = renderFullSlide()
  const first = { identifier: 7, target: view.link }
  const second = { identifier: 8, target: view.action }
  return { ...view, first, second }
}

test('with two fingers nothing runs until the last one leaves the row', () => {
  const view = twoFingers()
  fireEvent.touchStart(view.link, event(view.first))
  fireEvent.touchStart(view.action, event(view.second, view.first))
  slide(view.row, PAST)

  fireEvent.touchEnd(view.link, gone(view.first, view.second))
  expect(view.run).not.toHaveBeenCalled()
  expect(view.row).toHaveAttribute('data-full-slide')

  fireEvent.touchEnd(view.action, gone(view.second))
  expect(view.run).toHaveBeenCalledOnce()
})

test('a second finger does not start the touch again: what the first one slid still counts', () => {
  const view = twoFingers()
  fireEvent.touchStart(view.link, event(view.first))
  slide(view.row, PAST)

  fireEvent.touchStart(view.action, event(view.second, view.first))

  expect(view.row).toHaveAttribute('data-full-slide')
})

test('a finger outside the row neither keeps a touch going nor makes the next one old', () => {
  const view = renderFullSlide()
  const outside = { identifier: 1, target: document.body }
  const finger = { identifier: 2, target: view.link }
  view.row.scrollLeft = PAST

  fireEvent.touchStart(view.link, event(finger, outside))
  slide(view.row, PAST + 20)
  fireEvent.touchEnd(view.link, gone(finger, outside))

  expect(view.run).toHaveBeenCalledOnce()
})

test('after a cancel there is no sign and no run until every finger has left and a new touch starts', () => {
  const view = twoFingers()
  const third = { identifier: 9, target: view.link }
  fireEvent.touchStart(view.link, event(view.first))
  fireEvent.touchStart(view.action, event(view.second, view.first))
  slide(view.row, PAST)

  fireEvent.touchCancel(view.link, gone(view.first, view.second))
  expect(view.row).not.toHaveAttribute('data-full-slide')
  fireEvent.touchStart(view.link, event(third, view.second))
  slide(view.row, PAST + 20)
  expect(view.row).not.toHaveAttribute('data-full-slide')
  fireEvent.touchEnd(view.action, gone(view.second, third))
  fireEvent.touchEnd(view.link, gone(third))
  expect(view.run).not.toHaveBeenCalled()

  slide(view.row, 0)
  drag(view, PAST)
  expect(view.row).toHaveAttribute('data-full-slide')
  touchEnd(view.link)
  expect(view.run).toHaveBeenCalledOnce()
})

test('the element under the finger removed mid-touch: that release is lost, and the next full slide runs once', () => {
  const view = renderFullSlide()
  const lost = view.link.appendChild(document.createElement('span'))
  touchStart(lost)
  slide(view.row, PAST)
  lost.remove()
  fireEvent.touchEnd(lost, fingers())
  expect(view.run).not.toHaveBeenCalled()

  // The next touch is a new one: it does not inherit what the lost one had slid.
  touchStart(view.link)
  touchEnd(view.link)
  expect(view.run).not.toHaveBeenCalled()

  slide(view.row, 0)
  drag(view, PAST)
  touchEnd(view.link)

  expect(view.run).toHaveBeenCalledOnce()
})

test('the run closes the row and keeps its marker from snapping until it is touched again or focused', () => {
  const view = renderFullSlide()
  const during: boolean[] = []
  view.run.mockImplementation(() => during.push(view.row.hasAttribute('data-full-slide-closing')))

  drag(view, PAST)
  touchEnd(view.link)
  expect(during).toEqual([true])
  expect(view.row.scrollLeft).toBe(0)

  // Reaching 0 is not yet the end of the gesture: the browser may still snap it.
  slide(view.row, 0)
  expect(view.row).toHaveAttribute('data-full-slide-closing')

  press(view.link)
  expect(view.row).not.toHaveAttribute('data-full-slide-closing')
})

test('an action that takes focus makes the marker of a closed row a snap target again', () => {
  const view = renderFullSlide()
  drag(view, PAST)
  touchEnd(view.link)

  view.action.focus()

  expect(view.row).not.toHaveAttribute('data-full-slide-closing')
})

test('a run that navigates away leaves neither attribute on the row', () => {
  const view = renderFullSlide()
  drag(view, PAST)
  touchEnd(view.link)

  view.unmount()

  expect(view.row).not.toHaveAttribute('data-full-slide-closing')
  expect(view.row).not.toHaveAttribute('data-full-slide')
})

test.each([
  ['disabled', { disabled: true }],
  ['aria-disabled', { 'aria-disabled': true }],
])('a %s action shows no sign and never runs', (_, unavailable) => {
  const run = vi.fn()
  render(
    <SlidingRow
      fullSlide
      actions={[
        <button key="collect" type="button" onClick={run} {...unavailable}>
          Collect
        </button>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )
  const link = screen.getByRole('link', { name: 'Ana' })
  const row = rowOf(link)
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: ROW_WIDTH })
  const click = vi.spyOn(screen.getByRole('button', { name: 'Collect' }), 'click')

  drag({ link, row }, PAST)
  expect(row).not.toHaveAttribute('data-full-slide')
  touchEnd(link)

  expect(click).not.toHaveBeenCalled()
})

test('an action that becomes unavailable while the sign is on, with no scroll, never runs', () => {
  const view = renderFullSlide()
  const click = vi.spyOn(view.action, 'click')
  drag(view, PAST)
  view.action.setAttribute('aria-disabled', 'true')

  touchEnd(view.link)

  expect(click).not.toHaveBeenCalled()
  expect(view.row).not.toHaveAttribute('data-full-slide')
})

test('an action that is not itself a link or a button shows no sign and is not clicked', () => {
  const clicked = vi.fn()
  render(
    <SlidingRow
      fullSlide
      actions={[
        <div key="collect" onClick={clicked}>
          <button type="button">Collect</button>
        </div>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )
  const link = screen.getByRole('link', { name: 'Ana' })
  const row = rowOf(link)
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: ROW_WIDTH })

  drag({ link, row }, PAST)
  expect(row).not.toHaveAttribute('data-full-slide')
  touchEnd(link)

  expect(clicked).not.toHaveBeenCalled()
})

test('with the option the actions group starts with a hidden marker, the one action last', () => {
  const view = renderFullSlide()

  const group = view.action.parentElement
  const marker = group?.firstElementChild
  expect([...(group?.children ?? [])]).toEqual([marker, view.action])
  expect(marker).toBeEmptyDOMElement()
  expect(marker).toHaveAttribute('aria-hidden', 'true')
})

test('without the option a full slide changes nothing on the row and runs nothing', () => {
  const run = vi.fn()
  render(
    <SlidingRow
      actions={[
        <button key="collect" type="button" onClick={run}>
          Collect
        </button>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )
  const link = screen.getByRole('link', { name: 'Ana' })
  const row = rowOf(link)
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: ROW_WIDTH })
  const group = screen.getByRole('button', { name: 'Collect' }).parentElement
  expect([...(group?.children ?? [])]).toEqual([screen.getByRole('button', { name: 'Collect' })])

  drag({ link, row }, PAST)
  expect(row.getAttributeNames().sort()).toEqual(['class', 'data-list-row', 'data-slid'])
  touchEnd(link)

  expect(run).not.toHaveBeenCalled()
  expect(row.scrollLeft).toBe(PAST)
})

test.each([
  ['with the option, to the action own width', true, 80],
  ['without it, to the end of what scrolls', false, 390],
])('focus opens the row %s', (_, fullSlide, open) => {
  render(
    <SlidingRow
      fullSlide={fullSlide}
      actions={[
        <button key="collect" type="button">
          Collect
        </button>,
      ]}
    >
      <a href="#ana">Ana</a>
    </SlidingRow>,
  )
  const row = rowOf(screen.getByRole('link', { name: 'Ana' }))
  const action = screen.getByRole('button', { name: 'Collect' })
  Object.defineProperty(row, 'scrollWidth', { configurable: true, value: 2 * ROW_WIDTH })
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: ROW_WIDTH })
  vi.spyOn(action, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 60))

  action.focus()

  expect(row.scrollLeft).toBe(open)
})

test('two actions cannot take the option, one can', () => {
  type Props = ComponentProps<typeof SlidingRow>
  expectTypeOf<{ children: string; fullSlide: true; actions: [ReactElement] }>().toExtend<Props>()
  expectTypeOf<{ children: string; fullSlide: true; actions: [ReactElement, ReactElement] }>().not.toExtend<Props>()
  expectTypeOf<{ children: string; actions: [ReactElement, ReactElement] }>().toExtend<Props>()
})
