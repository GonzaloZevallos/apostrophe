/**
 * The re-pricing note inside `NewSaleSheetHost` (unrouted), at the plan's seam: Testing Library over a memory
 * data router with `fetch` faked. Rosa costs 1000 at List and 800 for the type Regulars (id 7); Ana has no
 * type, Bruno is a Regular. A test can hold the Customer types answer back.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  addLine,
  createFrom,
  type Harness,
  json,
  mountHost,
  openSearch,
  sale,
  saveButton,
} from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const REGULARS = { id: 7, name: 'Regulars', icon: 'star', is_vip: false }
const person = (id: number, name: string, customer_type_id: number | null) => ({
  id,
  name,
  phone: null,
  phone_display: null,
  vip: false,
  customer_type_id,
  balance: 0,
  owing_since: null,
  standing: 'ok',
})
const ANA = person(5, 'Ana', null)
const BRUNO = person(6, 'Bruno', 7)

const entry = (listPrice: number, typePrice: number) => ({
  id: 1,
  effective_from: '2026-09-01',
  list_price: listPrice,
  bulk_price: null,
  bulk_minimum: null,
  vip_price: null,
  type_prices: [{ customer_type_id: 7, price: typePrice }],
})
const PRODUCTS = [
  { id: 1, name: 'Rosa', archived: false, unit: 'gram', current_price: entry(1000, 800) },
  { id: 2, name: 'Árbol', archived: false, unit: 'gram', current_price: entry(500, 500) },
]

interface World {
  /** Customer types switch of the Pricing settings. */
  vip?: boolean
  /** The Customer types answer waits for `releaseTypes`. */
  holdTypes?: boolean
  typeName?: string
}

function world({ vip = true, holdTypes = false, typeName = 'Regulars' }: World = {}) {
  const releases: (() => void)[] = []
  const types = [{ ...REGULARS, name: typeName }]
  const serve = (url: string, init?: RequestInit): Response | Promise<Response> | undefined => {
    if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: vip })
    if (url.startsWith('/api/products')) return json(200, PRODUCTS)
    if (url === '/api/customer-types') {
      if (!holdTypes) return json(200, types)
      return new Promise<Response>((resolve) => {
        releases.push(() => resolve(json(200, types)))
      })
    }
    if ((url === '/customers?q=' || url === '/customers') && init?.method !== 'POST') return json(200, [ANA, BRUNO])
    return undefined
  }
  return { serve, releaseTypes: () => act(async () => releases.forEach((release) => release())) }
}

const NOTE_TYPE = 'Prices for Regulars applied'
const NOTE_LIST = 'List prices applied'
const note = () => within(sale()).queryByText(/ applied$/)

/** Opens Change customer and taps the Customer by name, or Continue without a customer. */
async function choose(h: Harness, name: string | null): Promise<void> {
  const search = await openSearch(h)
  if (name !== null) await h.user.type(within(search).getByRole('searchbox', { name: 'Search customers' }), name)
  const button =
    name === null
      ? within(search).getByRole('button', { name: 'Continue without a customer' })
      : await within(search).findByRole('button', { name: new RegExp(`^${name}`) })
  await h.user.click(button)
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull())
}

/** Lets pending reads and renders settle, so "no note" is not read before the decision could land. */
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 60)))

describe('shown', () => {
  test('with the type after a Customer of that type is chosen over lines priced at List', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    expect(await within(sale()).findByText(NOTE_TYPE)).toBeInTheDocument()
  })

  test('with List after the Customer is removed', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    await within(sale()).findByText(NOTE_TYPE)
    await choose(h, null)
    expect(await within(sale()).findByText(NOTE_LIST)).toBeInTheDocument()
    expect(within(sale()).queryByText(NOTE_TYPE)).toBeNull()
  })

  test('as one status line under the row, next to the row line and never in place of it', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    const shown = await within(sale()).findByText(NOTE_TYPE)
    expect(shown).toHaveAttribute('role', 'status')
    expect(within(sale()).getByText('Prices for Regulars')).toBeInTheDocument()
    expect(within(sale()).queryByRole('button', { name: NOTE_TYPE })).toBeNull()
  })

  test('a 40-character unbroken type name wraps anywhere', async () => {
    const name = 'R'.repeat(40)
    const w = world({ typeName: name })
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    const shown = await within(sale()).findByText(`Prices for ${name} applied`)
    expect(shown).toHaveClass('nv-cliente__aviso')
  })
})

describe('not shown', () => {
  test('when no price moved', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Ana')
    await within(sale()).findByText('Ana')
    await settle()
    expect(note()).toBeNull()
  })

  test('with Customer types off', async () => {
    const w = world({ vip: false })
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    await within(sale()).findByText('Bruno')
    await settle()
    expect(note()).toBeNull()
  })

  test('when there are no lines', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await choose(h, 'Bruno')
    await within(sale()).findByText('Bruno')
    await settle()
    expect(note()).toBeNull()
  })

  test('when the previous Customer was still pending', async () => {
    const w = world({ holdTypes: true })
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    await choose(h, 'Ana')
    await within(sale()).findByText('Ana')
    await w.releaseTypes()
    await settle()
    expect(note()).toBeNull()
  })

  test('with Special price and Gift lines only, which a Customer change does not move', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    await h.user.type(screen.getByRole('textbox', { name: 'Special price' }), '500')
    await h.user.click(screen.getByRole('button', { name: 'Done' }))
    await choose(h, 'Bruno')
    await within(sale()).findByText('Bruno')
    await settle()
    expect(note()).toBeNull()
  })
})

describe('waiting', () => {
  test('a type that arrives late shows the note', async () => {
    const w = world({ holdTypes: true })
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    await settle()
    expect(note()).toBeNull()
    await w.releaseTypes()
    expect(await within(sale()).findByText(NOTE_TYPE)).toBeInTheDocument()
  })

  test('a line edit while waiting cancels it', async () => {
    const w = world({ holdTypes: true })
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    await h.user.click(screen.getByRole('button', { name: 'Add one Rosa' }))
    await w.releaseTypes()
    await within(sale()).findByText('Prices for Regulars')
    await settle()
    expect(note()).toBeNull()
  })
})

describe('a shown note stays', () => {
  test('through a line edit and through Collect opening and closing', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await choose(h, 'Bruno')
    await within(sale()).findByText(NOTE_TYPE)

    await h.user.click(screen.getByRole('button', { name: 'Add one Rosa' }))
    expect(within(sale()).getByText(NOTE_TYPE)).toBeInTheDocument()

    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    await screen.findByRole('dialog', { name: /^The sale/ })
    await h.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull())
    expect(within(sale()).getByText(NOTE_TYPE)).toBeInTheDocument()
  })

  test('only while this New sale is open: opening it again shows no note', async () => {
    const w = world()
    const first = mountHost({ serve: w.serve })
    await addLine(first)
    await choose(first, 'Bruno')
    await within(sale()).findByText(NOTE_TYPE)
    cleanup()

    const second = mountHost({ serve: w.serve })
    await addLine(second)
    await settle()
    expect(note()).toBeNull()
  })
})

describe('what a Customer change keeps', () => {
  test('Special price and Gift stay on their lines', async () => {
    const w = world()
    const h = mountHost({ serve: w.serve })
    await addLine(h)
    await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    await h.user.type(screen.getByRole('textbox', { name: 'Special price' }), '500')
    await h.user.click(screen.getByRole('button', { name: 'Done' }))
    await h.user.click(screen.getByRole('button', { name: 'Add Árbol' }))
    await h.user.click(screen.getByRole('button', { name: 'Edit Árbol' }))
    await h.user.click(screen.getByRole('switch', { name: 'Gift' }))
    await h.user.click(screen.getByRole('button', { name: 'Done' }))

    await choose(h, 'Bruno')
    await within(sale()).findByText('Bruno')

    await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    expect(screen.getByRole('textbox', { name: 'Special price' })).toHaveValue('500')
    await h.user.click(screen.getByRole('button', { name: 'Done' }))
    await h.user.click(screen.getByRole('button', { name: 'Edit Árbol' }))
    expect(screen.getByRole('switch', { name: 'Gift' })).toBeChecked()
  })
})

describe('a late save', () => {
  test('decides against the price the screen last showed, not the one of the render that started the save', async () => {
    const w = world({ holdTypes: true })
    const h = mountHost({ serve: w.serve, holdCreate: true })
    await addLine(h)
    await choose(h, 'Bruno')
    await createFrom(h, 'Lucía')
    // The save starts while Bruno's type is still unknown, and lands after the type arrived.
    await h.user.click(saveButton())
    await waitFor(() => expect(h.creates).toHaveLength(1))
    await w.releaseTypes()
    // Bruno's type is in and its note was decided; only then does the old save land.
    await within(sale()).findByText(NOTE_TYPE)
    await act(async () => h.answerCreate(json(201, person(77, 'Lucía', null))))
    expect(await within(sale()).findByText(NOTE_LIST)).toBeInTheDocument()
    expect(within(sale()).queryByText(NOTE_TYPE)).toBeNull()
  })
})
