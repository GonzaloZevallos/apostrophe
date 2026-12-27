/**
 * Onboarding's Opening stock step (GH-1649 part 3) at the harness seam (`renderStockForm`, host `step`):
 * the locked Stock entry form shows the Unit intro in a one-cell slot (seven children, one exposed),
 * names the fixed Product, asks the quantity before the read-only date row, never submits on Enter and
 * shows only the notice when the Product is gone. jsdom loads no app.css, so the slot is checked by
 * structure: which children carry `aria-hidden`.
 */

import { onlineManager } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import type { OnboardingProgress, StepSlug, StepState } from '../../api/onboarding'
import type { StockView } from '../../api/stock'
import { UNITS } from '../../components/fixedSets'
import { openingStockIntro } from '../../copy/readers/openingStockIntro'
import type { Unit } from '../../domain/units'
import { formatDate } from '../../format/dates'
import { aProduct } from '../../test/products'
import { readyQuantity, renderStockForm, TODAY } from '../../test/stockEntryFormHarness'

const EGGS = aProduct({ id: 5, name: 'Eggs', unit: 'unit' })
const FLOUR = aProduct({ id: 6, name: 'Flour', unit: 'kilogram' })
const SIR_JACK = aProduct({ id: 3, name: 'Sir Jack', unit: 'gram' })
const STOCK: StockView = { total: 0, products: [], entries: [] }

const GENERIC_ERROR = 'Something went wrong. Try again.'
const OFFLINE_RETRY = "You're offline · Try again"
const WHOLE_UNITS = 'Units take whole numbers only.'
const ABOVE_ZERO = 'Enter a quantity above 0.'
const SAVE = 'Save the entry'
const ANY_INTRO = /^Tell us how many .* you have right now\.$/

/** The step's progress, aimed at `target` whatever the Product lists will say. */
function progressAimedAt(target: { id: number; name: string }): OnboardingProgress {
  const order: StepSlug[] = ['variety', 'stock', 'header_footer', 'bot', 'partner', 'categories']
  const states: StepState[] = ['done', 'pending', 'pending', 'pending', 'pending', 'pending']
  return {
    offered: true,
    over: false,
    count: 1,
    resume: 'stock',
    steps: order.map((step, index) => ({ step, state: states[index] ?? 'pending' })),
    can_skip_rest: false,
    products_count: 1,
    stock_entries_count: 0,
    price_target: null,
    priced_target: null,
    stock_target: target,
  }
}

const intros = () => screen.queryAllByText(ANY_INTRO)
const costField = () => screen.getByLabelText(/^Total cost/)
const alerts = () => screen.queryAllByRole('alert')
const main = () => document.querySelector('main')
const form = () => document.querySelector('form')

/** The children of the intro slot, in DOM order: every intro text is one of them. */
function slotChildren(): HTMLElement[] {
  const slot = intros()[0]?.parentElement?.parentElement
  return slot === null || slot === undefined ? [] : Array.from(slot.children).filter((child): child is HTMLElement => child instanceof HTMLElement)
}

function exposed(children: readonly HTMLElement[]): HTMLElement[] {
  return children.filter((child) => child.getAttribute('aria-hidden') !== 'true')
}

/**
 * The pending field's name: Quantity of the Product, with no Unit named (products:quantityField.nameWithoutUnit).
 * A person decided this (Human, Decision 1): there is no Unit to name yet, so the name invents none; once the Unit
 * is known it reads 'Quantity of {product} in {unit}'.
 */
const pendingQuantity = () => screen.findByRole('textbox', { name: 'Quantity of Eggs' })

describe('the Unit intro', () => {
  test.each<[Unit, ReturnType<typeof aProduct>]>([
    ['kilogram', FLOUR],
    ['gram', SIR_JACK],
  ])('%s: exactly one child of the slot is exposed, with its own text', async (unit, product) => {
    renderStockForm({ products: [product], archived: [], stock: STOCK, host: 'step' })

    await screen.findByText(openingStockIntro(unit))
    const children = slotChildren()
    expect(children).toHaveLength(UNITS.length)
    const [visible, ...others] = exposed(children)
    expect(others).toEqual([])
    expect(visible).toHaveTextContent(openingStockIntro(unit))
  })

  test('while the Products load, every child is aria-hidden', async () => {
    renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })

    await pendingQuantity()
    const children = slotChildren()
    expect(children).toHaveLength(UNITS.length)
    expect(exposed(children)).toEqual([])
  })

  test('a Product the lists do not have shows only the generic error: no slot, no name, no Save', async () => {
    renderStockForm({
      products: [FLOUR],
      archived: [],
      stock: STOCK,
      host: 'step',
      progress: progressAimedAt({ id: 9, name: 'Ghost' }),
    })

    expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
    expect(intros()).toHaveLength(0)
    expect(screen.queryByRole('button', { name: SAVE })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByText('Ghost')).toBeNull()
    expect(screen.queryByText(formatDate(TODAY, TODAY))).toBeNull()
    expect(alerts()).toHaveLength(1)
  })

  test('a Products read that failed offline shows the offline retry only, and a tap reads again', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step' })
    const answering = fetch
    let failing = true
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
        failing && String(input) === '/api/products' ? Promise.reject(new Error('offline')) : answering(input, init),
      ),
    )

    const retry = await screen.findByRole('button', { name: OFFLINE_RETRY })
    expect(intros()).toHaveLength(0)
    expect(screen.queryByRole('button', { name: SAVE })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()

    failing = false
    await userEvent.click(retry)
    expect(await screen.findByText(openingStockIntro('unit'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: OFFLINE_RETRY })).toBeNull()
    expect(harness.requests.filter(({ path }) => path === '/api/products').length).toBeGreaterThan(0)
  })
})

describe.each<[string, boolean]>([
  ['online', true],
  ['offline', false],
])('%s: a list that stays behind the target', (_name, online) => {
  test('a stale cached list without the target, then a fresh one with it, shows the intro and never the error', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })
    harness.client.setQueryData(keys.varieties(), [FLOUR])
    if (!online) onlineManager.setOnline(false)

    await pendingQuantity()
    expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
    expect(form()).toHaveAttribute('aria-busy', 'true')
    expect(exposed(slotChildren())).toEqual([])

    if (!online) onlineManager.setOnline(true)
    harness.release('products')
    expect(await screen.findByText(openingStockIntro('unit'))).toBeInTheDocument()
    expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
  })

  test('a list without the target while the archived read is held waits, then the archived one names it', async () => {
    const harness = renderStockForm({
      products: [FLOUR],
      archived: [EGGS],
      stock: STOCK,
      host: 'step',
      progress: progressAimedAt(EGGS),
      held: ['archived'],
    })
    if (!online) {
      harness.client.setQueryData(keys.varieties(), [FLOUR])
      onlineManager.setOnline(false)
    }

    await pendingQuantity()
    expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
    if (!online) onlineManager.setOnline(true)
    await waitFor(() => expect(harness.requests.some(({ path }) => path === '/api/products?archived=true')).toBe(true))
    await waitFor(() => expect(harness.requests.some(({ path }) => path === '/api/products')).toBe(true))
    expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
    expect(form()).toHaveAttribute('aria-busy', 'true')

    harness.release('archived')
    expect(await screen.findByText(openingStockIntro('unit'))).toBeInTheDocument()
    expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
  })
})

describe('the Product name row', () => {
  test('shows the Product the step fixed, even while the lists load', async () => {
    renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })

    await pendingQuantity()
    expect(screen.getByText('Eggs')).toBeInTheDocument()
  })

  test('is followed by the help line in the Product\'s Unit', async () => {
    const stock: StockView = {
      ...STOCK,
      products: [{ product_id: 6, unit: 'kilogram', quantity: 1.25, status: 'ok', sold_out_since: null, threshold: null, days_left: null }],
    }
    renderStockForm({ products: [FLOUR], archived: [], stock, host: 'step' })

    expect(await screen.findByText(/^It has 1,25.kg today$/)).toBeInTheDocument()
  })
})

describe('the quantity row', () => {
  test('2,5 for a Product in units shows one refusal and sends nothing', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step' })
    await userEvent.type(await readyQuantity('Eggs'), '2,5')
    await userEvent.click(screen.getByRole('button', { name: SAVE }))

    expect(await screen.findAllByText(WHOLE_UNITS)).toHaveLength(1)
    expect(alerts()).toHaveLength(1)
    harness.expectNothingSent()
  })

  test('a negative is always refused and sends nothing', async () => {
    const harness = renderStockForm({ products: [FLOUR], archived: [], stock: STOCK, host: 'step' })
    await userEvent.type(await readyQuantity('Flour'), '-3')
    await userEvent.click(screen.getByRole('button', { name: SAVE }))

    expect(await screen.findAllByText(ABOVE_ZERO)).toHaveLength(1)
    harness.expectNothingSent()
  })

  test('Enter moves to Total cost and sends nothing', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step' })
    await userEvent.type(await readyQuantity('Eggs'), '5{Enter}')

    expect(costField()).toHaveFocus()
    harness.expectNothingSent()
  })

  test('while the Product is pending its name is Quantity of the fixed Product, never empty', async () => {
    renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })

    expect(await pendingQuantity()).toHaveAttribute('readonly')
  })

  test('aria-busy is on main and on the form while the Unit loads, and on neither after', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })
    await pendingQuantity()
    expect(main()).toHaveAttribute('aria-busy', 'true')
    expect(form()).toHaveAttribute('aria-busy', 'true')
    expect(harness.busyOwner()).toBe(main())

    harness.release('products')
    await readyQuantity('Eggs')
    await waitFor(() => expect(main()).not.toHaveAttribute('aria-busy'))
    expect(form()).not.toHaveAttribute('aria-busy')
  })
})

describe('the order of the locked branch', () => {
  test('the quantity comes before the read-only date row, and the saved date is today', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step' })
    const field = await readyQuantity('Eggs')
    const dateLabel = screen.getByText('Date')
    const dateValue = screen.getByText(formatDate(TODAY, TODAY))

    expect(field.compareDocumentPosition(dateLabel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(dateLabel.compareDocumentPosition(dateValue) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(dateLabel.closest('label')).toBeNull()
    expect(screen.queryByLabelText('Date')).toBeNull()
    expect(dateValue.closest('div')?.querySelector('input')).toBeNull()

    await userEvent.type(field, '3')
    await userEvent.click(screen.getByRole('button', { name: SAVE }))
    await waitFor(() => expect(harness.lastBody()).toMatchObject({ date: TODAY, product_id: 5, origin: 'opening_stock', quantity: '3' }))
  })

  test('the intro is the first thing, then the name, the quantity, the date, the chip and the cost', async () => {
    renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step' })
    const field = await readyQuantity('Eggs')
    const intro = screen.getByText(openingStockIntro('unit'))
    const name = screen.getByText('Eggs')
    const date = screen.getByText('Date')
    const chip = screen.getByText('Initial stock')
    const cost = costField()
    const before = (a: Node, b: Node) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

    expect(before(intro, name)).toBe(true)
    expect(before(name, field)).toBe(true)
    expect(before(field, date)).toBe(true)
    expect(before(date, chip)).toBe(true)
    expect(before(chip, cost)).toBe(true)
  })
})

describe('Save while the Unit loads', () => {
  const writes = (requests: readonly { method: string }[]) => requests.filter(({ method }) => method !== 'GET')

  test('is unavailable and busy, and a tap on it leaves nothing behind', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })

    await pendingQuantity()
    const save = screen.getByRole('button', { name: SAVE })
    expect(save).toHaveAttribute('aria-disabled', 'true')
    expect(save).toHaveAttribute('aria-busy', 'true')
    expect(save).toBeEnabled()

    await userEvent.click(save)
    expect(alerts()).toHaveLength(0)
    harness.expectNothingSent()

    harness.release('products')
    const quantity = await readyQuantity('Eggs')
    expect(save).not.toHaveAttribute('aria-disabled')
    expect(save).not.toHaveAttribute('aria-busy')
    expect(alerts()).toHaveLength(0)
    expect(screen.queryByText(ABOVE_ZERO)).toBeNull()
    harness.expectNothingSent()

    await userEvent.type(quantity, '3')
    await userEvent.click(save)
    await waitFor(() => expect(writes(harness.requests)).toHaveLength(1))
    expect(harness.lastBody()).toMatchObject({ product_id: 5, quantity: '3' })
  })

  test('Enter in Total cost leaves nothing behind', async () => {
    const harness = renderStockForm({ products: [EGGS], archived: [], stock: STOCK, host: 'step', held: ['products'] })

    await pendingQuantity()
    const save = screen.getByRole('button', { name: SAVE })
    expect(save).toHaveAttribute('aria-disabled', 'true')
    expect(save).toHaveAttribute('aria-busy', 'true')
    expect(save).toBeEnabled()

    await userEvent.type(costField(), '9000{Enter}')
    expect(alerts()).toHaveLength(0)
    harness.expectNothingSent()

    harness.release('products')
    const quantity = await readyQuantity('Eggs')
    expect(save).not.toHaveAttribute('aria-disabled')
    expect(save).not.toHaveAttribute('aria-busy')
    expect(alerts()).toHaveLength(0)
    expect(screen.queryByText(ABOVE_ZERO)).toBeNull()
    harness.expectNothingSent()

    await userEvent.type(quantity, '3')
    await userEvent.click(save)
    await waitFor(() => expect(writes(harness.requests)).toHaveLength(1))
    expect(harness.lastBody()).toMatchObject({ product_id: 5, quantity: '3' })
  })
})
