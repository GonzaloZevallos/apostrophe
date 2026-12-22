/**
 * New sale reached and left the way a seller does it: the whole app over the real router singleton
 * (`routedNewSale.tsx`: `router.navigate`, then `<App />`), a Sale saved, and the place it started from
 * read again. Each case starts where the seller does (Home, a Customer's file, Products, a typed
 * address) and never taps the rail's New sale or the bar's + while the sale is open.
 */

import { screen, waitFor, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { SALES_TEXT } from '../copy/sales'
import { testT } from '../i18n/testing'
import { CUSTOMERS, HOME, SALES, SALE_NEW } from '../routes'
import type { Viewport } from '../routes'
import { answerOnce, calls, expectNoUnlisted, hold, mountApp, release } from '../test/routedNewSale'
import { json } from '../test/newSaleHost'
import panelFixture from '../api/fixtures/panel.json'

type User = ReturnType<typeof userEvent.setup>

const PLUS_NAME = testT('common:newSaleFabName')
const NEW_SALE = testT('common:newSale')
const HOME_TITLE = testT('common:home')
const SWITCH_LABEL = testT('common:homeViewSwitchLabel')
const SOLD_TODAY = SALES_TEXT && 'You sold today'
const TOAST = `Sale to ${SALES_TEXT.noCustomer} saved`

const homeHeading = () => screen.findByRole('heading', { level: 1, name: HOME_TITLE })
const saleDialog = () => screen.findByRole('dialog', { name: NEW_SALE })
const collectDialog = () => screen.findByRole('dialog', { name: /^The sale/ })

/** The money figure under "You sold today" on Home, read from the block that holds both. */
async function soldToday(): Promise<string> {
  const label = await screen.findByText(SOLD_TODAY)
  const block = label.closest('section') ?? label.parentElement
  return block?.textContent ?? ''
}

/** Rosa added from the Products list on the phone (its + is named "Add Rosa"). */
const addRosa = async (user: User) => user.click(await screen.findByRole('button', { name: 'Add Rosa' }))

/** Collect opened from the bar, Cash chosen. */
async function openCollect(user: User, method = 'Cash') {
  await user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await collectDialog()
  await user.click(await within(dialog).findByRole('button', { name: /^How they pay/ }))
  await user.click(await screen.findByRole('button', { name: method }))
  return dialog
}

const confirm = async (user: User) =>
  user.click(within(await collectDialog()).getByRole('button', { name: /^Collect/ }))

describe('(a) the phone, from Home', () => {
  test('settled', async () => {
    const user = await mountApp(HOME, { viewport: 'phone' })
    await homeHeading()
    expect(await soldToday()).toContain('15.000')

    await user.click(await screen.findByRole('link', { name: PLUS_NAME }))
    await saleDialog()
    expect(screen.queryByRole('group', { name: SWITCH_LABEL })).not.toBeInTheDocument()
    await addRosa(user)
    await openCollect(user)
    await confirm(user)

    await homeHeading()
    expect(await screen.findByRole('status')).toHaveTextContent(TOAST)
    await waitFor(async () => expect(await soldToday()).toContain('16.000'))
    expect(calls('GET /panel')).toBe(2)
    expectNoUnlisted()
  })
})
