/**
 * The withdrawal detail screen (route `/withdrawals/:id`) through Testing Library, `fetch`
 * faked with the withdrawal fixture: its chrome, what it shows, "Edit" opening the
 * filled form with a confirmed save, "Delete" with its fixed text and toast, and both
 * "That is gone." forms (`stock.md`, "A withdrawal's detail").
 */

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import WITHDRAWAL from '../../api/fixtures/withdrawal.json'
import type { Withdrawal } from '../../api/stock'
import { STOCK_TEXT } from '../../copy/stock'
import { WITHDRAWAL_LONG, WITHDRAWAL_MIXED, WITHDRAWAL_UNREADABLE } from '../../mobile-standard/withdrawalMixed'
import {
  VARIETIES as VARIETIES_PATH,
  WITHDRAWAL as WITHDRAWAL_PATH,
  WITHDRAWAL_EDIT,
  pathTo,
} from '../../routes'
import { behindPane, expectBehindPane } from '../../test/behindPane'
import { jsonResponse, reasonField, renderWithdrawals, type FetchImpl } from './renderWithdrawals'
import { LIMITS } from '../../copy/limits'
import { expectIconAndTextRule } from '../../test/iconAndTextRule'

const ONE = pathTo(WITHDRAWAL_PATH, { id: 1 })

afterEach(() => {
  vi.unstubAllGlobals()
})

// A name only this business gave: no screen holds it, so it can only come from the API.
const SAMPLES = {
  ...WITHDRAWAL,
  reason_id: 7,
  reason_name: 'Samples for friends',
  total_quantity: 12.5,
  total_quantity_by_unit: [{ unit: 'gram', quantity: 12.5 }],
  lines: [{ product_id: 1, product_name: 'Zkittlez', unit: 'gram', quantity: 12.5 }],
  note: null,
}

/** The mobile-standard literals stay in step with the API type: tsc refuses a shape that drifts. */
const TYPED: Withdrawal[] = [WITHDRAWAL_MIXED, WITHDRAWAL_LONG]

/** The Total row: the `retiro__dato` whose label is "Total". */
function totalRow(): HTMLElement {
  const row = screen.getByText(STOCK_TEXT.withdrawalTotalLabel, { selector: 'dt' }).parentElement
  if (row === null) throw new Error('the Total row has no parent')
  return row
}

/** A figure that cannot be read shows the shared sentence with the Attention icon, never 0 or a gram. */
function expectCantBeShown(container: HTMLElement): void {
  expect(container).toHaveTextContent(STOCK_TEXT.quantityCantBeShown)
  expect(container.querySelector('svg')).not.toBeNull()
  expect(container.textContent).not.toMatch(/\b0\b|\bg\b/)
}

function serving(body: unknown, extra?: FetchImpl): FetchImpl {
  return async (url, init) => {
    if (url === '/stock/withdrawals/1' && (init?.method === undefined || init.method === 'GET')) {
      return jsonResponse(200, body)
    }
    return extra === undefined ? jsonResponse(404, {}) : extra(url, init)
  }
}

test('shows the date, the reason by word, every line and the note, with the bar and its + (Vender)', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving(WITHDRAWAL))

  expect(await screen.findByText('Zkittlez')).toBeInTheDocument()
  expect(screen.getByText('Marketing')).toBeInTheDocument()
  expect(screen.queryByText(/Promotion/)).toBeNull()
  expect(screen.getByText('02/10')).toBeInTheDocument()
  // The one line and the Total row both read 5,5 g, each in its own place.
  expect(within(screen.getByRole('list', { name: 'Products' })).getByText('5,5 g')).toBeInTheDocument()
  expect(totalRow()).toHaveTextContent('5,5 g')
  expect(screen.getByText('Para la fiesta')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Edit' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Vender' })).toBeInTheDocument()
  expect(document.querySelector('.bar-inferior')).not.toBeNull()
})

test('the "‹" back goes to the page it was opened from', async () => {
  const { router } = renderWithdrawals([VARIETIES_PATH, ONE], serving(WITHDRAWAL))

  await userEvent.click(await screen.findByRole('button', { name: '‹ Products' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(VARIETIES_PATH))
})

test('with no history, back goes to Variedades', async () => {
  const { router } = renderWithdrawals([ONE], serving(WITHDRAWAL))

  await userEvent.click(await screen.findByRole('button', { name: '‹ Products' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(VARIETIES_PATH))
})

test('Delete names the reason, the date and the total; confirming deletes and toasts "Withdrawal deleted"', async () => {
  const deletes = vi.fn()
  const { router } = renderWithdrawals(
    [VARIETIES_PATH, ONE],
    serving(WITHDRAWAL, async (url, init) => {
      if (url === '/stock/withdrawals/1' && init?.method === 'DELETE') {
        deletes()
        return new Response(null, { status: 204 })
      }
      return jsonResponse(404, {})
    }),
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))

  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(dialog).toHaveTextContent('Delete the Marketing withdrawal from 02/10? 5,5 g go back to stock.')
  await userEvent.click(within(dialog).getByRole('button', { name: 'No, keep it' }))
  expect(deletes).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Yes, delete it' }),
  )

  expect(await screen.findByText('Withdrawal deleted')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(VARIETIES_PATH)
  expect(deletes).toHaveBeenCalledTimes(1)
})

test('shows the reason by the name the API answers, and Delete names it with the total as the formatter writes it', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving(SAMPLES))

  expect(await screen.findByText('Samples for friends')).toBeInTheDocument()
  expect(screen.queryByText('Marketing')).toBeNull()

  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))

  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    'Delete the Samples for friends withdrawal from 02/10? 12,5 g go back to stock.',
  )
})

test('Editar opens the form filled in; saving is confirmed first and toasts "Withdrawal saved"', async () => {
  const puts: unknown[] = []
  const { router } = renderWithdrawals(
    [VARIETIES_PATH, ONE],
    serving(WITHDRAWAL, async (url, init) => {
      if (url === '/stock/withdrawals/1' && init?.method === 'PUT') {
        puts.push(JSON.parse(String(init.body)))
        return jsonResponse(200, WITHDRAWAL)
      }
      return jsonResponse(404, {})
    }),
  )
  await userEvent.click(await screen.findByRole('link', { name: 'Edit' }))

  expect(await screen.findByLabelText('Grams 1')).toHaveValue('5.5')
  expect(screen.getByLabelText('Note')).toHaveValue('Para la fiesta')
  expect(await reasonField()).toHaveTextContent('Marketing')
  await userEvent.clear(screen.getByLabelText('Grams 1'))
  await userEvent.type(screen.getByLabelText('Grams 1'), '6')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(puts).toEqual([])

  await userEvent.click(
    within(await screen.findByRole('alertdialog', { name: 'Save the changes?' })).getByRole(
      'button',
      { name: 'Yes, save' },
    ),
  )

  expect(await screen.findByText('Withdrawal saved')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(ONE)
  expect(puts).toEqual([
    {
      reason_id: 1,
      date: '2026-10-02',
      lines: [{ product_id: 1, quantity: '6' }],
      note: 'Para la fiesta',
    },
  ])
})

test('opening a withdrawal that is gone shows "That is gone." and "Back to Products"', async () => {
  renderWithdrawals([ONE], async () => jsonResponse(404, { code: 'stock.withdrawal_not_found' }))

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Products' })).toHaveAttribute('href', VARIETIES_PATH)
})

test('deleting a withdrawal that is gone goes to Variedades with "That is gone. The list is up to date."', async () => {
  const { router } = renderWithdrawals(
    [VARIETIES_PATH, ONE],
    serving(WITHDRAWAL, async (url, init) =>
      url === '/stock/withdrawals/1' && init?.method === 'DELETE'
        ? jsonResponse(404, { code: 'stock.withdrawal_not_found' })
        : jsonResponse(404, {}),
    ),
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Yes, delete it' }),
  )

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(VARIETIES_PATH)
})

test('the detail keeps the icon and text rule: Delete carries its icon and word, the back keeps its name', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving(WITHDRAWAL))

  const borrar = await screen.findByRole('button', { name: 'Delete' })
  expect(borrar.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByRole('button', { name: '‹ Products' })).toBeInTheDocument()
  expectIconAndTextRule(screen.getByRole('main'), { limits: LIMITS })
})

test('a kilogram line and a unit line read in their own Unit, and the Total reads "3 u · 2 kg" in the server order', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving(WITHDRAWAL_MIXED))

  const lines = within(await screen.findByRole('list', { name: 'Products' })).getAllByRole('listitem')
  expect(lines[0]).toHaveTextContent('Zkittlez2 kg')
  expect(lines[1]).toHaveTextContent('Gelato3 u')
  expect(totalRow()).toHaveTextContent('Total3 u · 2 kg')
  expect(screen.queryByText(STOCK_TEXT.quantityCantBeShown)).toBeNull()
  // No gram line, so no gram figure anywhere on the screen.
  expect(screen.getByRole('main').textContent).not.toMatch(/\dg\b|\d\u00a0g\b/)
})

test('a single-Unit total reads as that one Unit, and a one-line withdrawal still shows the Total row', async () => {
  const single = {
    ...WITHDRAWAL_MIXED,
    total_quantity_by_unit: [{ unit: 'kilogram', quantity: 2 }],
    lines: [WITHDRAWAL_MIXED.lines[0]],
  }
  renderWithdrawals([VARIETIES_PATH, ONE], serving(single))

  await screen.findByText('Zkittlez')
  expect(totalRow()).toHaveTextContent('Total2 kg')
})

test('the confirmation names the same total text as the Total row', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving(WITHDRAWAL_MIXED))
  await screen.findByText('Zkittlez')
  const total = within(totalRow()).getByText(/u · /).textContent

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

  expect(total).toBe('3\u00a0u · 2\u00a0kg')
  expect(await screen.findByRole('alertdialog', { name: 'Before deleting' })).toHaveTextContent(
    `Delete the Marketing withdrawal from 02/10? ${total?.replace(/\u00a0/g, ' ')} go back to stock.`,
  )
})

test('nine-digit quantities in three Units and a 60-character name stay whole in the lines and the Total', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving(WITHDRAWAL_LONG))

  const lines = within(await screen.findByRole('list', { name: 'Products' })).getAllByRole('listitem')
  expect(lines[0]).toHaveTextContent(WITHDRAWAL_LONG.lines[0]?.product_name ?? '')
  expect(lines[0]).toHaveTextContent('345.678.901,23 kg')
  expect(totalRow().textContent).toBe('Total123.456.789\u00a0u · 234.567.890,12\u00a0g · 345.678.901,23\u00a0kg')
})

test.each([
  ['undefined', undefined],
  ['stone', 'stone'],
  ['constructor', 'constructor'],
])('a line whose Unit is %s shows the sentence in place of its figure, the other line stays', async (_name, unit) => {
  const body = {
    ...WITHDRAWAL_UNREADABLE,
    total_quantity_by_unit: [{ unit: 'unit', quantity: 3 }],
    lines: [
      { product_id: 1, product_name: 'Zkittlez', unit, quantity: 5 },
      { product_id: 2, product_name: 'Gelato', unit: 'unit', quantity: 3 },
    ],
  }
  renderWithdrawals([VARIETIES_PATH, ONE], serving(body))

  const lines = within(await screen.findByRole('list', { name: 'Products' })).getAllByRole('listitem')
  expectCantBeShown(lines[0] as HTMLElement)
  expect(lines[0]).toHaveClass('retiro__linea--sin-cifra')
  expect(lines[1]).toHaveTextContent('Gelato3 u')
  expect(lines[1]).not.toHaveClass('retiro__linea--sin-cifra')
  // The Total stands alone: it is read from the total, not worked out from the lines.
  expect(totalRow()).toHaveTextContent('Total3 u')
})

test.each([
  ['undefined', undefined],
  ['stone', 'stone'],
  ['constructor', 'constructor'],
])('a total entry whose Unit is %s shows the sentence in the Total row, and the confirmation has no figure', async (_name, unit) => {
  const body = {
    ...WITHDRAWAL_MIXED,
    total_quantity_by_unit: [
      { unit: 'unit', quantity: 3 },
      { unit, quantity: 2 },
    ],
  }
  renderWithdrawals([VARIETIES_PATH, ONE], serving(body))

  await screen.findByText('Zkittlez')
  expectCantBeShown(totalRow())
  // The lines are not filled in from the total, nor the total from the lines.
  expect(screen.getByText('2 kg')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(dialog).toHaveTextContent('Delete the Marketing withdrawal from 02/10? What it took goes back to stock.')
  expect(dialog).toHaveTextContent(STOCK_TEXT.quantityCantBeShown)
  expect(dialog.querySelector('.confirmacion__atencion svg')).not.toBeNull()
  expect(dialog.textContent).not.toMatch(/\d\s?(g|kg|u)\b|grams/i)
})

test.each([
  ['an empty list', []],
  ['an all-zero list', [{ unit: 'gram', quantity: 0 }]],
])('%s as the total shows the sentence, the confirmation has no figure and Delete still deletes', async (_name, totals) => {
  const deletes = vi.fn()
  const { router } = renderWithdrawals(
    [VARIETIES_PATH, ONE],
    serving({ ...WITHDRAWAL_MIXED, total_quantity_by_unit: totals }, async (url, init) => {
      if (url === '/stock/withdrawals/1' && init?.method === 'DELETE') {
        deletes()
        return new Response(null, { status: 204 })
      }
      return jsonResponse(404, {})
    }),
  )
  await screen.findByText('Zkittlez')
  expectCantBeShown(totalRow())

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(dialog).toHaveTextContent('Delete the Marketing withdrawal from 02/10? What it took goes back to stock.')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText('Withdrawal deleted')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(VARIETIES_PATH)
  expect(deletes).toHaveBeenCalledTimes(1)
})

test('a total that is not a list at all shows the sentence and never throws', async () => {
  renderWithdrawals([VARIETIES_PATH, ONE], serving({ ...WITHDRAWAL_MIXED, total_quantity_by_unit: null }))

  await screen.findByText('Zkittlez')
  expectCantBeShown(totalRow())
})

test('the picture behind the edit sheet shows the same lines and Total in each Unit', async () => {
  renderWithdrawals([pathTo(WITHDRAWAL_EDIT, { id: 1 })], serving(WITHDRAWAL_MIXED))

  const pane = await waitFor(() => behindPane())
  await waitFor(() => expect(pane).toHaveTextContent('Zkittlez'))
  expectBehindPane(pane)
  expect(pane).toHaveTextContent('2 kg')
  expect(pane).toHaveTextContent('3 u')
  expect(pane).toHaveTextContent('Total3 u · 2 kg')
})

test('the shared mixed withdrawals have the API shape and write the total in the server order', () => {
  expect(TYPED.map((withdrawal) => withdrawal.total_quantity_by_unit.map((entry) => entry.unit))).toEqual([
    ['unit', 'kilogram'],
    ['unit', 'gram', 'kilogram'],
  ])
})
