/**
 * The threshold and catalog sections in their `readOnly` mode (varieties.md, "An archived
 * variety's page"), through Testing Library: the stored setting and the stored attributes
 * only, with no switch, no "Edit" and nothing from the live computation.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import FlashProvider from '../../flash/FlashProvider'
import type { VarietyStock } from '../../api/stock'
import VarietyCatalogSection from './VarietyCatalogSection'
import VarietyThresholdSection from './VarietyThresholdSection'

function inApp(node: React.ReactNode) {
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <FlashProvider>{node}</FlashProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const LOW: VarietyStock = { product_id: 1, unit: 'gram', quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }

function threshold(row: VarietyStock, readOnly: boolean) {
  inApp(<VarietyThresholdSection varietyId={1} row={row} refreshing={false} onGone={() => undefined} readOnly={readOnly} />)
}

test('a read-only threshold states the stored setting, never "Avisando", with no switch and no Editar', () => {
  threshold(LOW, true)

  expect(screen.getByRole('heading', { name: 'Low stock warning' })).toBeInTheDocument()
  expect(screen.getByText('Warn me below 20 g')).toBeInTheDocument()
  expect(screen.queryByText(/Avisando/)).toBeNull()
  expect(screen.queryByRole('switch')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Edit warning' })).toBeNull()
})

test('a read-only threshold that is off says Warning off', () => {
  threshold({ ...LOW, threshold: null, status: 'ok' }, true)

  expect(screen.getByText('Warning off')).toBeInTheDocument()
})

test('the same threshold on a live variety keeps "Avisando", its switch and Editar', () => {
  threshold(LOW, false)

  expect(screen.getByText('Warning: 18 g left')).toBeInTheDocument()
  expect(screen.getByRole('switch')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit warning' })).toBeInTheDocument()
})

const ATTRIBUTES = { shown: false, emoji: '🍪', indica_share: 70, aroma: 'Galletita y vainilla', description: null }

test('a read-only catalog section shows the four stored attributes in words, with no Editar', () => {
  inApp(<VarietyCatalogSection row={ATTRIBUTES} readOnly />)

  expect(screen.getByRole('heading', { name: 'In the catalog' })).toBeInTheDocument()
  expect(screen.getByText('Not shown')).toBeInTheDocument()
  expect(screen.getByText('🍪')).toBeInTheDocument()
  expect(screen.getByText('70 %')).toBeInTheDocument()
  expect(screen.getByText('Galletita y vainilla')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Edit catalog' })).toBeNull()
})

test('a read-only catalog section leaves out an attribute that was never set', () => {
  inApp(<VarietyCatalogSection row={{ shown: true, emoji: null, indica_share: null, aroma: 'Cítrico', description: null }} readOnly />)

  expect(screen.getByText('Shown')).toBeInTheDocument()
  expect(screen.getByText('Cítrico')).toBeInTheDocument()
  expect(screen.queryByText('Emoji')).toBeNull()
  expect(screen.queryByText('% indica')).toBeNull()
  expect(screen.queryByText('—')).toBeNull()
})

test('the live catalog section keeps its dashes and Editar', () => {
  inApp(<VarietyCatalogSection row={{ shown: true, emoji: null, indica_share: null, aroma: null, description: null }} />)

  expect(screen.getAllByText('—')).toHaveLength(3)
  expect(screen.getByRole('button', { name: 'Edit catalog' })).toBeInTheDocument()
})

const DESCRIPTION = 'Sweet and earthy.\n\nGrown indoors: **ask** at https://example.com/notes'
const UNSET = { shown: true, emoji: null, indica_share: null, aroma: null }

for (const [page, readOnly] of [['live', false], ['read-only', true]] as const) {
  test(`the ${page} catalog section ends with the whole description, line breaks and all`, () => {
    inApp(<VarietyCatalogSection row={{ ...ATTRIBUTES, description: DESCRIPTION }} readOnly={readOnly} />)

    expect(screen.getAllByRole('term').at(-1)).toHaveTextContent('Description')
    expect(screen.getAllByRole('definition').at(-1)?.textContent).toBe(DESCRIPTION)
    expect(screen.queryByRole('link')).toBeNull()
  })

  test.each([
    ['null', { ...UNSET, description: null }],
    ['an empty string', { ...UNSET, description: '' }],
    // An answer without the field at all, which the type cannot express.
    ['missing', JSON.parse(JSON.stringify(UNSET))],
  ])(`the ${page} catalog section draws no Description row when it is %s`, (_case, row) => {
    inApp(<VarietyCatalogSection row={row} readOnly={readOnly} />)

    expect(screen.queryByText('Description')).toBeNull()
    expect(screen.getAllByRole('term')).toHaveLength(readOnly ? 1 : 4)
    expect(screen.queryAllByText('—')).toHaveLength(readOnly ? 0 : 3)
  })
}
