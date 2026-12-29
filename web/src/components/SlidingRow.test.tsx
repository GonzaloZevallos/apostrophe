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

/** What the component's source reaches for and may not, as a list of problems. */
function sourceProblems(code: string): string[] {
  const problems: string[] = []
  for (const match of code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](?:[^'"]*\/)?(screens|api|copy)(?:\/[^'"]*)?['"]/g)) {
    problems.push(`imports from ${match[1] ?? ''}/`)
  }
  if (/touchmove/i.test(code)) problems.push('handles touchmove')
  if (/pointermove/i.test(code)) problems.push('handles pointermove')
  if (/preventDefault/.test(code)) problems.push('calls preventDefault')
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
  ['onScroll={(event) => event.preventDefault()}', 'calls preventDefault'],
])('the source check refuses %s', (line, problem) => {
  expect(sourceProblems(`${source}\n${line}`)).toEqual([problem])
})
