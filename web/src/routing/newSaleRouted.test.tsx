/**
 * New sale reached and left the way a seller does it: the whole app over the real router singleton
 * (`routedNewSale.tsx`: `router.navigate`, then `<App />`), a Sale saved, and the place it started from
 * read again. Each case starts where the seller does (Home, a Customer's file, Products, a typed
 * address) and never taps the rail's New sale or the bar's + while the sale is open.
 *
 * Against `NuevaVenta` on `sale-new` every case here fails (checked once by putting it back for a run); a
 * server's refusal of the save is covered where Collect owns it, in `CollectSheet.alreadySaved.test.tsx`.
 * Case (e) is red on purpose: `flashReducer` ends a showing toast on any location change, so a tap on a
 * Tab drops the toast and its Undo; that fix is outside this subtask and waits for a decision.
 */

import { screen, waitFor, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { SALES_TEXT } from '../copy/sales'
import { testT } from '../i18n/testing'
import { CUSTOMERS, HOME, SALE_NEW, VARIETIES } from '../routes'
import type { Viewport } from '../routes'
import { BUSINESS_NAME, answerOnce, calls, expectNoUnlisted, hold, mountApp, release } from '../test/routedNewSale'
import { ANA, json } from '../test/newSaleHost'
import panelFixture from '../api/fixtures/panel.json'
import { CUSTOMERS_TEXT } from '../copy/customers'

type User = ReturnType<typeof userEvent.setup>

const PLUS_NAME = testT('common:newSaleFabName')
const NEW_SALE = testT('common:newSale')
const HOME_TITLE = testT('common:home')
const SWITCH_LABEL = testT('common:homeViewSwitchLabel')
const SOLD_TODAY = 'You sold today'
const CUSTOMERS_LABEL = testT('common:customers')
const UNDONE = /Sale deleted/
const OFFLINE = "You're offline"
const TOAST = `Sale to ${SALES_TEXT.noCustomer} saved`

/** The Panel as the server answers it once Rosa's sale landed: one more Sale, 1.000 more today. */
const panelAfterSale = {
  ...panelFixture,
  periods: {
    ...panelFixture.periods,
    today: { ...panelFixture.periods.today, sales: panelFixture.periods.today.sales + 1000, sales_count: panelFixture.periods.today.sales_count + 1 },
  },
}

const homeHeading = () => screen.findByRole('heading', { level: 1, name: HOME_TITLE })
const saleDialog = () => screen.findByRole('dialog', { name: NEW_SALE })
const collectDialog = () => screen.findByRole('dialog', { name: /^The sale/ })

/** The money figure under "You sold today" on Home, read from the block that holds both. */
async function soldToday(): Promise<string> {
  const label = await screen.findByText(SOLD_TODAY)
  const block = label.closest('section') ?? label.parentElement
  return block?.textContent ?? ''
}

/** Rosa added the way each layout adds a Product: its + in the list on the phone, Add in the results table on the computer. */
async function addRosa(user: User, viewport: Viewport) {
  const where = viewport === 'computer' ? within(await screen.findByRole('grid')) : screen
  await user.click(await where.findByRole('button', { name: 'Add Rosa' }))
}

/** Collect opened from the bar, Cash chosen. */
async function openCollect(user: User, method = 'Cash', viewport: Viewport = 'phone') {
  await user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await collectDialog()
  await user.click(await within(dialog).findByRole('button', { name: /^How they pay/ }))
  await user.click(await screen.findByRole(viewport === 'computer' ? 'option' : 'button', { name: method }))
  return dialog
}

const confirm = async (user: User) =>
  user.click(within(await collectDialog()).getByRole('button', { name: /^Collect/ }))


/** Opens New sale the way each viewport does, from Home. */
async function openFromHome(user: User, viewport: Viewport) {
  await user.click(await screen.findByRole('link', { name: viewport === 'phone' ? PLUS_NAME : NEW_SALE }))
  if (viewport === 'phone') await saleDialog()
  else await screen.findByRole('grid')
}

/** What Home's frame draws on each viewport: neither may be in the tree while the sale is open. */
function expectHomeFrameGone(viewport: Viewport) {
  expect(screen.queryByRole('heading', { level: 1, name: HOME_TITLE })).not.toBeInTheDocument()
  if (viewport === 'phone') expect(screen.queryByRole('group', { name: SWITCH_LABEL })).not.toBeInTheDocument()
  else expect(screen.queryByText(BUSINESS_NAME)).not.toBeInTheDocument()
}

const VIEWPORTS: readonly { name: string; viewport: Viewport; start: string }[] = [
  { name: '(a) the phone, from Home\'s bar +', viewport: 'phone', start: HOME },
  { name: '(b) the computer, from the sidebar\'s + New sale and Add in the results table', viewport: 'computer', start: HOME },
]

describe.each(VIEWPORTS)('$name', ({ viewport, start }) => {
  test('settled: the first GET /panel answered before the sale opens', async () => {
    const user = await mountApp(start, { viewport })
    await homeHeading()
    expect(await soldToday()).toContain('15.000')

    await openFromHome(user, viewport)
    expectHomeFrameGone(viewport)
    await addRosa(user, viewport)
    await openCollect(user, 'Cash', viewport)
    await confirm(user)

    await homeHeading()
    expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
    await waitFor(async () => expect(await soldToday()).toContain('16.000'))
    expect(calls('GET /panel')).toBe(2)
    expectNoUnlisted()
  })

  test('held: the first GET /panel released only after the save lands', async () => {
    hold('GET /panel')
    const user = await mountApp(start, { viewport })
    await homeHeading()
    // The reads after the first (Home's remount) are answered at once; the held first one stays out.
    answerOnce('GET /panel', () => Promise.resolve(json(200, panelAfterSale)))

    await openFromHome(user, viewport)
    expectHomeFrameGone(viewport)
    await addRosa(user, viewport)
    await openCollect(user, 'Cash', viewport)
    await confirm(user)

    await homeHeading()
    expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
    await waitFor(async () => expect(await soldToday()).toContain('16.000'))
    expect(calls('GET /panel')).toBe(2)

    // The first read comes back late, with the figures from before the sale: it must change nothing.
    release('GET /panel', json(200, panelFixture))
    await Promise.resolve()
    expect(await soldToday()).toContain('16.000')
    expect(calls('GET /panel')).toBe(2)
    expectNoUnlisted()
  })
})

test('(c) a Customer\'s file, its New sale link, save: it lands there with the new Balance', async () => {
  const user = await mountApp(`/customers/${ANA.id}`, { viewport: 'phone' })
  const newSaleLink = () => screen.findByRole('link', { name: `${CUSTOMERS_TEXT.newSaleTo}${ANA.name}` })
  await user.click(await newSaleLink())
  await saleDialog()
  await addRosa(user, 'phone')
  await openCollect(user, 'Owes it')
  await confirm(user)

  expect(await screen.findByRole('status')).toHaveTextContent(`Sale to ${ANA.name} saved`)
  await newSaleLink()
  expect((await screen.findAllByText(/1\.000/)).length).toBeGreaterThan(0)
  expectNoUnlisted()
})

test('(d) Products, the bar\'s +, save: Products shows the new Stock', async () => {
  const user = await mountApp(VARIETIES, { viewport: 'phone' })
  const row = async () => (await screen.findByText('Rosa')).closest('li, tr, a, div')?.parentElement?.textContent ?? ''
  expect(await row()).toContain('20')

  await user.click(await screen.findByRole('link', { name: PLUS_NAME }))
  await saleDialog()
  await addRosa(user, 'phone')
  await openCollect(user)
  await confirm(user)

  expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
  await waitFor(async () => expect(await row()).toContain('19'))
  expectNoUnlisted()
})

test('(e) after a save from Home, tapping Customers keeps the toast and its Undo; Undo deletes and shows the outcome', async () => {
  const user = await mountApp(HOME, { viewport: 'phone' })
  await homeHeading()
  await openFromHome(user, 'phone')
  await addRosa(user, 'phone')
  await openCollect(user)
  await confirm(user)
  await homeHeading()
  expect(await screen.findByRole('status')).toHaveTextContent(TOAST)

  await user.click((await screen.findAllByRole('link', { name: CUSTOMERS_LABEL })).at(-1)!)
  await waitFor(() => expect(window.location.pathname).toBe(CUSTOMERS))

  expect(screen.getByText(TOAST)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(calls('DELETE /sales/55')).toBe(1))
  expect(await screen.findByRole('status')).toHaveTextContent(UNDONE)
  expectNoUnlisted()
})

test('a typed /sales/new, save: it lands on Sales with the toast', async () => {
  const user = await mountApp(SALE_NEW, { viewport: 'phone' })
  await saleDialog()
  await addRosa(user, 'phone')
  await openCollect(user)
  await confirm(user)

  expect(await screen.findByRole('heading', { name: /^Today/ })).toBeInTheDocument()
  expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
  expectNoUnlisted()
})

test('confirm tapped twice while POST /sales is held sends one POST and lands once', async () => {
  hold('POST /sales')
  const user = await mountApp(HOME, { viewport: 'phone' })
  await homeHeading()
  await openFromHome(user, 'phone')
  await addRosa(user, 'phone')
  await openCollect(user)

  const button = within(await collectDialog()).getByRole('button', { name: /^Collect/ })
  await user.click(button)
  await user.click(button)
  await waitFor(() => expect(calls('POST /sales')).toBe(1))
  expect(calls('POST /sales')).toBe(1)

  release('POST /sales')
  await homeHeading()
  expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(calls('POST /sales')).toBe(1)
  expectNoUnlisted()
})

test('a first save that fails on the network keeps Collect open with every line; the second confirm lands it', async () => {
  answerOnce('POST /sales', () => Promise.reject(new TypeError('Failed to fetch')))
  const user = await mountApp(HOME, { viewport: 'phone' })
  await homeHeading()
  await openFromHome(user, 'phone')
  await addRosa(user, 'phone')
  await user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
  const dialog = await openCollect(user)
  await confirm(user)

  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expect(await collectDialog()).toBe(dialog)
  // Both lines are still in the sale: Rosa 1.000 and Árbol 500.
  expect(within(dialog).getByRole('button', { name: /^Collect/ })).toHaveTextContent('1.500')
  expect(screen.queryByText(TOAST)).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 1, name: HOME_TITLE })).not.toBeInTheDocument()
  expect(calls('GET /panel')).toBe(1)

  await confirm(user)

  await homeHeading()
  expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
  expect(calls('POST /sales')).toBe(2)
  expectNoUnlisted()
})
