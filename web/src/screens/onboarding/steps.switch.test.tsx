/**
 * The Onboarding steps through a language switch (`applyShownLanguage` with a fixture `de`
 * bundle): the words `steps.ts` holds as keys (`nameKey`, `why`, and the `title`/`later`
 * labels of kind `key`) re-render in place, into the same DOM node.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test } from 'vitest'
import type { Me } from '../../api/me'
import type { OnboardingProgress, StepSlug, StepState } from '../../api/onboarding'
import common from '../../copy/locales/en/common.json'
import inicio from '../../copy/locales/en/inicio.json'
import onboarding from '../../copy/locales/en/onboarding.json'
import {
  applyShownLanguage,
  resetToBootLanguage,
  setLocaleLoader,
} from '../../i18n/language'
import { clearMissingKeys, missingKeys } from '../../i18n/missingKeys'
import { resolveKey } from '../../i18n/resolve'
import { englishBundle, loadLocale } from '../../i18n/resources'
import { addFixtureNamespace, removeFixtureNamespace } from '../../i18n/testing'
import { HOME } from '../../routes'
import { SHOWN_EN } from '../../test/shownLanguage'
import Listo from './Listo'
import OnboardingStep from './OnboardingStep'
import StockStep from './StockStep'
import { SheetRouterProvider } from '../../components/useSheetStack'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }
const ORDER: StepSlug[] = ['variety', 'stock', 'header_footer', 'bot', 'partner', 'categories']

/** Every value is its own marker: `de:<key>`. */
const markers = (words: object) => Object.fromEntries(Object.keys(words).map((name) => [name, `de:${name}`]))
const MARKERS = {
  common: markers(common),
  inicio: markers(inicio),
  onboarding: {
    ...markers(onboarding),
    // Sentences that wrap another word keep their placeholder, so the word nested in them shows.
    forLaterIn: 'de:forLaterIn For later — in {{name}}',
    doneWith: 'de:doneWith {{items}}',
  },
}

function progress(states: StepState[]): OnboardingProgress {
  return {
    offered: true,
    over: false,
    count: states.filter((state) => state !== 'pending').length,
    resume: 'categories',
    steps: ORDER.map((step, index) => ({ step, state: states[index] ?? 'pending' })),
    can_skip_rest: true,
    products_count: 1,
    stock_entries_count: 1,
    price_target: null,
    priced_target: null,
    stock_target: null,
  }
}

function inRouter(element: React.ReactNode, answer: OnboardingProgress) {
  const router = createMemoryRouter(
    [{ path: HOME, element: <Outlet context={{ me: ME, progress: answer }} />, children: [{ index: true, element }] }],
    { initialEntries: [HOME] },
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
}

async function switchToGerman(): Promise<void> {
  addFixtureNamespace('common', MARKERS.common, 'de')
  addFixtureNamespace('inicio', MARKERS.inicio, 'de')
  addFixtureNamespace('onboarding', MARKERS.onboarding, 'de')
  setLocaleLoader(() => Promise.resolve(MARKERS))
  clearMissingKeys()
  await act(async () => {
    await applyShownLanguage('de')
  })
}

beforeEach(() => {
  clearMissingKeys()
})

afterEach(() => {
  setLocaleLoader(loadLocale)
  resetToBootLanguage()
  removeFixtureNamespace('common', 'de')
  removeFixtureNamespace('inicio', 'de')
  removeFixtureNamespace('onboarding', 'de')
})

test('"Listo" names each step through its nameKey and re-renders it in place on a switch', async () => {
  inRouter(<Listo />, progress(['done', 'pending', 'pending', 'pending', 'pending', 'pending']))
  const name = screen.getByText('Product with price')
  const later = screen.getByText('For later — in Products')
  const done = screen.getByText('Done · 1 product')

  await switchToGerman()

  expect(screen.getByText('de:varietyWithPrice')).toBe(name)
  expect(screen.queryByText('Product with price')).not.toBeInTheDocument()
  expect(screen.getByText('de:telegramBot')).toBeInTheDocument()
  // Both lines switch: the sentence and the word it wraps (the stock step's `later` label; the
  // counted products), each in the same node.
  expect(later).toHaveTextContent('For later — in de:varieties')
  expect(later.textContent).toBe('de:forLaterIn For later — in de:varieties')
  expect(done.textContent).toBe('de:doneWith de:varieties_one')
  expect(missingKeys().filter((miss) => miss.language === 'de')).toEqual([])
})

test('a step frame re-renders its key title and `why` in place on a switch', async () => {
  inRouter(
    <OnboardingStep slug="categories" me={ME} progress={progress(['done', 'done', 'pending', 'pending', 'pending', 'pending'])} Body={() => null} />,
    progress(['done', 'done', 'pending', 'pending', 'pending', 'pending']),
  )
  const title = screen.getByRole('heading', { name: 'Expense categories' })
  const english = resolveKey(englishBundle(), 'onboarding:theyOrganiseWhatYouSpend')
  const why = screen.getByText(english)
  const badge = screen.getByText('Optional')

  await switchToGerman()

  expect(screen.getByText('de:checklistOptional')).toBe(badge)

  expect(screen.getByRole('heading', { name: 'de:expenseCategories' })).toBe(title)
  expect(screen.queryByText('Expense categories')).not.toBeInTheDocument()
  expect(screen.getByText('de:theyOrganiseWhatYouSpend')).toBe(why)
  expect(screen.queryByText(english)).not.toBeInTheDocument()
  expect(missingKeys().filter((miss) => miss.language === 'de')).toEqual([])
})

test('the stock step, once done, re-renders its own words and the common one in place on a switch', async () => {
  const answer = progress(['done', 'done', 'pending', 'pending', 'pending', 'pending'])
  inRouter(<StockStep me={ME} progress={answer} onDirtyChange={() => {}} onProgress={() => {}} />, answer)
  const why = screen.getByText('Have another to add now? Each one takes its name, its price and its initial stock.')
  const onward = screen.getByRole('button', { name: 'Continue' })
  const another = screen.getByRole('button', { name: 'Add another product' })

  await switchToGerman()

  expect(screen.getByText('de:anotherToAddNow')).toBe(why)
  expect(screen.getByRole('button', { name: 'de:continue' })).toBe(onward)
  expect(screen.getByRole('button', { name: 'de:addAnotherVariety' })).toBe(another)
  expect(missingKeys().filter((miss) => miss.language === 'de')).toEqual([])
})
