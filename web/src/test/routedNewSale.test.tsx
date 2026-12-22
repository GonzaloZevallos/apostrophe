/**
 * New sale reached the way a seller reaches it: the whole app over the real router singleton, from
 * Home, in each viewport (`routedNewSale.tsx`). Every case finds something present on the screen it
 * reached before it asserts an absence, and ends by asking that the fake was never asked for a URL it
 * does not list.
 */

import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { testT } from '../i18n/testing'
import { HOME } from '../routes'
import { flipViewport } from '../test-viewport'
import { BUSINESS_NAME, calls, expectNoUnlisted, hold, mountApp } from './routedNewSale'

const PLUS_NAME = testT('common:newSaleFabName')
const NEW_SALE = testT('common:newSale')
const HOME_TITLE = testT('common:home')
const SALE_PANEL = testT('shell:sale')
const SWITCH_LABEL = testT('common:homeViewSwitchLabel')

/** Home's own level-1 heading: the one thing both viewports draw. */
const homeHeading = () => screen.findByRole('heading', { level: 1, name: HOME_TITLE })
/** The sale's own mark: the title row in the phone's main area, the Sale in progress panel's heading on the computer. */
const saleTitle = async () => {
  const main = within(await screen.findByRole('main'))
  return (await main.findAllByText((text) => text === NEW_SALE || text === SALE_PANEL))[0]!
}

describe('opening New sale from Home', () => {
  test('on the phone, the bar\'s + opens it', async () => {
    const user = await mountApp(HOME, { viewport: 'phone' })
    await homeHeading()

    await user.click(await screen.findByRole('link', { name: PLUS_NAME }))

    expect(await saleTitle()).toBeInTheDocument()
    expectNoUnlisted()
  })

  test('on the computer, the rail\'s New sale opens it', async () => {
    const user = await mountApp(HOME, { viewport: 'computer' })
    await homeHeading()

    await user.click(await screen.findByRole('link', { name: NEW_SALE }))

    expect(await saleTitle()).toBeInTheDocument()
    expectNoUnlisted()
  })
})

describe('Home\'s frame while New sale is open', () => {
  test('on the phone, its view switch and title are gone', async () => {
    const user = await mountApp(HOME, { viewport: 'phone' })
    expect(await screen.findByRole('group', { name: SWITCH_LABEL })).toBeInTheDocument()
    await homeHeading()

    await user.click(await screen.findByRole('link', { name: PLUS_NAME }))

    await saleTitle()
    expect(screen.queryByRole('group', { name: SWITCH_LABEL })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: HOME_TITLE })).not.toBeInTheDocument()
    expectNoUnlisted()
  })

  test('on the computer, its title and the business name are gone', async () => {
    const user = await mountApp(HOME, { viewport: 'computer' })
    expect(await screen.findByText(BUSINESS_NAME)).toBeInTheDocument()
    await homeHeading()

    await user.click(await screen.findByRole('link', { name: NEW_SALE }))

    await saleTitle()
    expect(screen.queryByText(BUSINESS_NAME)).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: HOME_TITLE })).not.toBeInTheDocument()
    expectNoUnlisted()
  })
})

describe('Home\'s mount reads the panel once', () => {
  test.each([
    { strict: false },
    { strict: false },
    { strict: true },
    { strict: true },
  ])('under strict mode $strict', async ({ strict }) => {
    await mountApp(HOME, { viewport: 'phone', strict })
    await homeHeading()
    expect(await screen.findByRole('group', { name: SWITCH_LABEL })).toBeInTheDocument()

    expect(calls('GET /panel')).toBe(1)
    expectNoUnlisted()
  })
})

test('the sale form at the phone, turned to the computer, shows neither the + nor New sale', async () => {
  const user = await mountApp(HOME, { viewport: 'phone' })
  await homeHeading()
  await user.click(await screen.findByRole('link', { name: PLUS_NAME }))
  await saleTitle()

  flipViewport('computer')

  expect(await saleTitle()).toBeInTheDocument()
  expect(screen.queryAllByRole('link', { name: PLUS_NAME })).toEqual([])
  expect(screen.queryAllByRole('link', { name: /New sale/ })).toEqual([])
  expectNoUnlisted()
})

test('a panel read still held when the test ends makes no request once the app is unmounted', async () => {
  hold('GET /panel')
  await mountApp(HOME, { viewport: 'phone' })
  expect(await screen.findByRole('group', { name: SWITCH_LABEL })).toBeInTheDocument()

  expect(calls('GET /panel')).toBe(1)
  expectNoUnlisted()
})

// The teardown guards, on the inputs they must refuse: each case does what the guard forbids and
// passes only because the harness's own `afterEach` fails it.
describe('the harness refuses', () => {
  test.fails('a request to a URL the fake does not list', async () => {
    await mountApp(HOME, { viewport: 'phone' })
    await homeHeading()

    await fetch('/not-listed')
  })

  test.fails('a listed read made after the app is unmounted', async () => {
    await mountApp(HOME, { viewport: 'phone' })
    await homeHeading()
    hold('GET /customers')

    // Lost when the teardown rejects the held call, it asks again once the app is gone.
    void fetch('/customers').catch(() => fetch('/customers'))
  })
})
