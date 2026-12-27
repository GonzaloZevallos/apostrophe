/**
 * A crash outside the routes shows the crash card instead of a blank page: the providers around
 * the router, and the router itself, are mocked to throw on demand, and the app under test is the
 * real `<App />`. A crash inside a route is `router.crash.test.tsx`'s.
 */

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest'
import App from './App'
import { reloadPage } from './components/reloadPage'
import { queryClient } from './queryClient'
import { router } from './router'
import { EXPENSES, HOME, LOGIN } from './routes'
import { stubViewport } from './test-viewport'

const crash = vi.hoisted(() => {
  const throwing = new Set<string>()
  /** What a mocked module throws, so a test can prove the card shows none of it. */
  const error = new Error('thrown-by-a-mocked-module')
  return {
    error,
    throwing,
    /** `component`, throwing while it draws for as long as `name` is in `throwing`. */
    on<Props>(name: string, component: (props: Props) => ReactNode) {
      return (props: Props) => {
        if (throwing.has(name)) throw error
        return component(props)
      }
    },
  }
})

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const original = await importOriginal<typeof import('@tanstack/react-query')>()
  return { ...original, QueryClientProvider: crash.on('QueryClientProvider', original.QueryClientProvider) }
})
vi.mock('./components/useSheetStack', async (importOriginal) => {
  const original = await importOriginal<typeof import('./components/useSheetStack')>()
  return { ...original, SheetRouterProvider: crash.on('SheetRouterProvider', original.SheetRouterProvider) }
})
vi.mock('./components/ConfirmLayer', async (importOriginal) => {
  const original = await importOriginal<typeof import('./components/ConfirmLayer')>()
  return { ...original, default: crash.on('ConfirmLayer', original.default) }
})
vi.mock('./components/goneExit', async (importOriginal) => {
  const original = await importOriginal<typeof import('./components/goneExit')>()
  return {
    ...original,
    // Not a component: `SheetRouterProvider` calls it from an effect.
    attachGoneNotice: (...args: Parameters<typeof original.attachGoneNotice>) => {
      if (crash.throwing.has('attachGoneNotice')) throw crash.error
      return original.attachGoneNotice(...args)
    },
  }
})
vi.mock('react-router', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-router')>()
  return { ...original, RouterProvider: crash.on('RouterProvider', original.RouterProvider) }
})
vi.mock('./components/reloadPage', () => ({ reloadPage: vi.fn() }))

/** Draws the app at `address`, with every read left pending. */
async function open(address: string) {
  stubViewport('phone')
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)))
  await act(() => router.navigate(address))
  const onCaughtError = vi.fn()
  render(<App />, { onCaughtError })
  return { onCaughtError }
}

/** The page is the card: its sentence once, none of the error, and no Navigation. */
function expectTheCard(): void {
  expect(screen.getByRole('alert')).toHaveTextContent(/^Something went wrong\.$/)
  expect(document.body).not.toHaveTextContent(crash.error.message)
  expect(screen.queryAllByRole('navigation', { name: 'Navigation' })).toEqual([])
}

/** Reload reloads on one tap, and Go to Home is a full load of Home. */
async function expectBothActions(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(reloadPage).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', HOME)
}

describe('a crash outside the routes', () => {
  let log: MockInstance

  beforeEach(() => {
    // React and the router log every caught error; these tests throw on purpose.
    log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(reloadPage).mockClear()
  })

  afterEach(async () => {
    crash.throwing.clear()
    vi.unstubAllGlobals()
    queryClient.clear()
    await act(() => router.navigate(HOME))
    log.mockRestore()
  })

  test.each(['QueryClientProvider', 'SheetRouterProvider', 'ConfirmLayer', 'RouterProvider'])(
    'in %s shows the card with working actions',
    async (name) => {
      crash.throwing.add(name)

      const { onCaughtError } = await open(EXPENSES)

      expectTheCard()
      await expectBothActions()
      expect(onCaughtError).toHaveBeenCalledTimes(1)
      expect(onCaughtError.mock.calls[0]?.[0]).toBe(crash.error)
    },
  )

  test.each([
    ['Home', HOME],
    ['Sign in', LOGIN],
  ])('at %s offers Reload alone', async (_, address) => {
    crash.throwing.add('RouterProvider')

    await open(address)

    expectTheCard()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Go to Home' })).not.toBeInTheDocument()
  })

  test('in an effect of a provider shows the card with working actions', async () => {
    crash.throwing.add('attachGoneNotice')

    await open(EXPENSES)

    expectTheCard()
    await expectBothActions()
  })
})
