/**
 * `NewSaleSheetHost` choosing the register by width, at the plan's seam: Testing Library over a memory data
 * router with `fetch` faked, widths only from `test-viewport.ts`. Layout, Collect, the line detail, Escape
 * and the inert covering.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { SALE_NEW } from '../../routes'
import { renderWithViewport } from '../../test-viewport'
import { addLine, type Harness, json, mountHost, saleQuestion } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mountComputer = (options: Parameters<typeof mountHost>[0] = {}): Harness =>
  renderWithViewport('computer', () => mountHost(options))

const register = () => screen.getByRole('region', { name: 'Sale in progress' })
const frame = () => register().closest('main') as HTMLElement
const dialogs = () => screen.queryAllByRole('dialog')
const typeahead = () => screen.getByRole('combobox', { name: 'Customer' })

async function chooseCustomer(h: Harness, name: string): Promise<void> {
  await h.user.click(typeahead())
  await h.user.click(await screen.findByRole('option', { name: new RegExp(`^${name}`) }))
}

/** Opens Collect and picks Cash, the dialog it answers in. */
async function openCollectPaying(h: Harness): Promise<HTMLElement> {
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
  await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
  const cash = screen.queryByRole('option', { name: 'Cash' }) ?? (await screen.findByRole('button', { name: 'Cash' }))
  await h.user.click(cash)
  return dialog
}

describe('layout', () => {
  test('the register at computer width, the Sheet at phone width', async () => {
    mountComputer()
    expect(await screen.findByRole('group', { name: 'Products' })).toBeInTheDocument()
    expect(dialogs()).toHaveLength(0)
    cleanup()
    renderWithViewport('phone', () => mountHost())
    expect(await screen.findByRole('dialog', { name: 'New sale' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Products' })).toBeNull()
  })

  test('a two-Product sale shows no dialog until Collect, then exactly one', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
    await chooseCustomer(h, 'Ana')
    expect(dialogs()).toHaveLength(0)
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    expect(await screen.findAllByRole('dialog')).toHaveLength(1)
  })
})

describe('Collect', () => {
  test('a refused save keeps the lines; the retry sends exactly one sale, with no Received or Change', async () => {
    let refuse = true
    const h = mountComputer({
      serve: (url, init) => (url === '/sales' && init?.method === 'POST' && refuse ? json(500, {}) : undefined),
    })
    await addLine(h)
    await chooseCustomer(h, 'Ana')
    const dialog = await openCollectPaying(h)
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    expect(await within(dialog).findByText(/The sale was not saved/)).toBeInTheDocument()
    expect(h.saves).toHaveLength(0)
    refuse = false
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(h.saves).toHaveLength(1))
    const body = h.saves[0] as Record<string, unknown>
    expect(Object.keys(body)).toEqual(['date', 'customer_id', 'shipping_charged', 'note', 'payment', 'lines'])
    expect(body.customer_id).toBe(5)
    expect(JSON.stringify(body)).not.toMatch(/received|change/i)
  })

  test('a network failure keeps Collect open with the not-saved text', async () => {
    const h = mountComputer({
      serve: (url, init) =>
        url === '/sales' && init?.method === 'POST' ? (Promise.reject(new TypeError('offline')) as never) : undefined,
    })
    await addLine(h)
    const dialog = await openCollectPaying(h)
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    expect(await within(dialog).findByText(/The sale was not saved/)).toBeInTheDocument()
  })

  test('Owes it is not offered without a Customer, and nothing is sent', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    await screen.findByRole('dialog', { name: /^The sale/ })
    expect(screen.queryByRole('button', { name: 'Owes it' })).toBeNull()
    expect(h.saves).toHaveLength(0)
  })
})

describe('the line detail', () => {
  test('opens on click, and closing it keeps every line and asks nothing', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'Rosa' })
    await h.user.click(within(detail).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(dialogs()).toHaveLength(0))
    expect(screen.getByRole('button', { name: 'Edit Rosa' })).toBeInTheDocument()
    expect(saleQuestion()).toBeNull()
  })
})

describe('Escape', () => {
  test('with the list open it closes only the list; then, with lines, it asks "Discard the sale?"', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(typeahead())
    expect(typeahead()).toHaveAttribute('aria-expanded', 'true')
    await h.user.keyboard('{Escape}')
    expect(typeahead()).toHaveAttribute('aria-expanded', 'false')
    expect(saleQuestion()).toBeNull()
    await h.user.keyboard('{Escape}')
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
  })

  test('Close with no lines leaves at once', async () => {
    const h = mountComputer()
    await screen.findByRole('button', { name: 'Add Rosa' })
    await h.user.click(within(register()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(h.router.state.location.pathname).not.toBe(SALE_NEW))
    expect(saleQuestion()).toBeNull()
  })
})

describe('inert', () => {
  test('the frame is inert while Collect is open, the dialog is outside it, and Add works once closed', async () => {
    const h = mountComputer()
    await addLine(h)
    expect(frame()).not.toHaveAttribute('inert')
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
    expect(frame()).toHaveAttribute('inert')
    expect(frame().contains(dialog)).toBe(false)
    await h.user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(frame()).not.toHaveAttribute('inert'))
    await h.user.click(screen.getByRole('button', { name: 'Add Árbol' }))
    expect(await screen.findByRole('button', { name: 'Edit Árbol' })).toBeInTheDocument()
  })

  test('the leave question covers the register too', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(within(register()).getByRole('button', { name: 'Close' }))
    await screen.findByText('Discard the sale?')
    expect(frame()).toHaveAttribute('inert')
  })
})
