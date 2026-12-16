/**
 * `stock/detail.ts` through a language switch (`applyShownLanguage` with a fixture `de`
 * bundle): `warningFor` holds "Warning off" as a key, and the component rendering it
 * (`VarietyThresholdSection`) resolves it on every render, so the switch changes the text in
 * the same DOM node. The warning lines carrying a figure stay text until the stock area moves them.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { VarietyStock } from '../api/stock'
import common from '../copy/locales/en/common.json'
import FlashProvider from '../flash/FlashProvider'
import { applyShownLanguage, resetToBootLanguage, setLocaleLoader } from '../i18n/language'
import { clearMissingKeys, missingKeys } from '../i18n/missingKeys'
import { loadLocale } from '../i18n/resources'
import { addFixtureNamespace, removeFixtureNamespace } from '../i18n/testing'
import VarietyThresholdSection from '../screens/varieties/VarietyThresholdSection'
import { detailFor, HOME_SOLD_OUT_WORDING, soldOutWordingFor, warningFor } from './detail'

const MARKERS = Object.fromEntries(Object.keys(common).map((name) => [name, `de:${name}`]))

const OFF: VarietyStock = { product_id: 1, unit: 'gram', quantity: 90, status: 'ok', sold_out_since: null, threshold: null, days_left: 60 }
const LOW: VarietyStock = { product_id: 1, unit: 'gram', quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }

function threshold(row: VarietyStock) {
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <FlashProvider>
          <VarietyThresholdSection varietyId={1} row={row} refreshing={false} onGone={() => undefined} />
        </FlashProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

async function switchToGerman(): Promise<void> {
  addFixtureNamespace('common', MARKERS, 'de')
  setLocaleLoader(() => Promise.resolve({ common: MARKERS }))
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
})

describe('warningFor', () => {
  test('holds "Warning off" as a key, not as resolved text', () => {
    expect(warningFor(OFF)).toEqual({ kind: 'key', key: 'common:warningOff' })
  })

  test('keeps a line with a figure as text', () => {
    expect(warningFor(LOW)).toEqual({ kind: 'text', text: 'Warning: 18\u00a0g left' })
  })
})

test('the threshold section re-renders "Warning off" in place on a language switch', async () => {
  threshold(OFF)
  const line = screen.getByText('Warning off')

  await switchToGerman()

  expect(screen.getByText('de:warningOff')).toBe(line)
  expect(screen.queryByText('Warning off')).not.toBeInTheDocument()
  expect(missingKeys().filter((miss) => miss.language === 'de')).toEqual([])
})

describe('soldOutWordingFor', () => {
  test.each([
    ['gram', 'No grams', 'No grams since 07/10'],
    ['kilogram', 'Out', 'Out since 07/10'],
    ['unit', 'Out', 'Out since 07/10'],
  ] as const)('%s', (unit, none, since) => {
    const wording = soldOutWordingFor(unit)
    expect(wording.none).toBe(none)
    expect(wording.since('07/10')).toBe(since)
  })

  test('Home reads the gram pair', () => {
    expect(HOME_SOLD_OUT_WORDING.none).toBe('No grams')
    expect(HOME_SOLD_OUT_WORDING.since('07/10')).toBe('No grams since 07/10')
  })
})

describe('detailFor on a sold-out Product', () => {
  const TODAY = '2026-12-13'
  const soldOut = (sold_out_since: string | null) => ({ status: 'sold_out' as const, sold_out_since, threshold: null })

  test.each([
    ['gram', 'No grams', /^No grams since \d{2}\/\d{2}/],
    ['kilogram', 'Out', /^Out since \d{2}\/\d{2}/],
    ['unit', 'Out', /^Out since \d{2}\/\d{2}/],
  ] as const)('%s, without and with a date', (unit, none, since) => {
    const wording = soldOutWordingFor(unit)
    expect(detailFor(soldOut(null), TODAY, wording)).toBe(none)
    expect(detailFor(soldOut('2026-10-07'), TODAY, wording)).toMatch(since)
  })

  test('Home keeps the gram line', () => {
    expect(detailFor(soldOut('2026-10-07'), TODAY, HOME_SOLD_OUT_WORDING)).toMatch(/^No grams since \d{2}\/\d{2}/)
  })

  test('the other statuses do not read the wording', () => {
    const wording = soldOutWordingFor('kilogram')
    expect(detailFor({ status: 'ok', sold_out_since: null, threshold: null }, TODAY, wording)).toBe('At the pace of the last 30 days')
    expect(detailFor({ status: 'low', sold_out_since: null, threshold: 20, unit: 'gram' }, TODAY, wording)).toBe('You are warned below 20\u00a0g')
  })
})
