/**
 * The step function of the trip from Collect to the Customer search and back (`docs/product/owes-it.md`):
 * the one place that says when Collect may reopen and when the trip is dropped.
 */

import { describe, expect, test } from 'vitest'
import { type CollectReturn, type CollectReturnEvent, collectReturnKey, collectReturnStep, NO_COLLECT_RETURN } from './collectReturn'
import { type CompleteSale, pricedSaleOf } from './newSalePricing'
import { draftLineOf, initialDraft } from './saleDraft'
import { lineReadOf } from '../test/pricedLines'

/** A real complete sale of no lines: the step function only hands it on. */
function completeSale(): CompleteSale {
  const result = pricedSaleOf({
    status: 'ready',
    products: [],
    settings: { bulk: false, vip: false },
    mostSoldIds: [],
    customerTypeId: null,
    lineRead: lineReadOf([], () => null),
    shipping: '0',
    format: { symbol: '$', decimals: 0 },
  })
  if (result.kind !== 'priced' || result.complete === null) throw new Error('expected a complete sale')
  return result.complete.sale
}
const SALE = completeSale()

const run = (...events: CollectReturnEvent[]): CollectReturn => events.reduce(collectReturnStep, NO_COLLECT_RETURN)

const tapped: CollectReturnEvent = { type: 'tapped', key: 'k', computer: false }

function seen(change: Partial<Extract<CollectReturnEvent, { type: 'seen' }>> = {}): CollectReturnEvent {
  return { type: 'seen', key: 'k', computer: false, leaving: false, atRest: true, bar: { kind: 'total', n: 1, sale: SALE }, ...change }
}

const chose: CollectReturnEvent = { type: 'chose' }

describe('the trip', () => {
  test('goes from the tap to closing, to choosing once the history is at rest, to returning and to the sale to reopen with', () => {
    expect(run(tapped).kind).toBe('closing')
    expect(run(tapped, seen({ atRest: false })).kind).toBe('closing')
    expect(run(tapped, seen()).kind).toBe('choosing')
    expect(run(tapped, seen(), seen()).kind).toBe('choosing')
    expect(run(tapped, seen(), chose)).toMatchObject({ kind: 'returning', sale: null })
    expect(run(tapped, seen(), chose, seen({ atRest: false }))).toMatchObject({ kind: 'returning', sale: null })
    expect(run(tapped, seen(), chose, seen())).toMatchObject({ kind: 'returning', sale: SALE })
  })

  test('waits while the total is counting and reopens once it is known', () => {
    const waiting = run(tapped, seen(), chose, seen({ bar: { kind: 'counting' } }))
    expect(waiting).toMatchObject({ kind: 'returning', sale: null })
    expect(collectReturnStep(waiting, seen())).toMatchObject({ kind: 'returning', sale: SALE })
  })

  test.each([{ kind: 'count' } as const, { kind: 'empty' } as const])('is dropped when the bar is $kind, with no total to reopen with', (bar) => {
    expect(run(tapped, seen(), chose, seen({ bar }))).toBe(NO_COLLECT_RETURN)
  })

  test('the same state comes back when a render changes nothing, so stepping in render settles', () => {
    for (const events of [[], [tapped], [tapped, seen()], [tapped, seen(), chose, seen()]]) {
      const state = run(...events)
      const next = collectReturnStep(state, seen({ atRest: state.kind !== 'closing', bar: { kind: 'total', n: 1, sale: { ...SALE } } }))
      expect(next).toBe(state)
    }
  })

  test('only the tap starts a trip, and only a trip that is choosing takes the end of a search', () => {
    expect(run(chose)).toBe(NO_COLLECT_RETURN)
    expect(run(seen())).toBe(NO_COLLECT_RETURN)
    expect(run(tapped, chose).kind).toBe('closing')
  })

  test('Create customer opened while the total is read drops the trip; opened while choosing it keeps it', () => {
    const choosing = run(tapped, seen())
    expect(collectReturnStep(choosing, { type: 'creating' })).toBe(choosing)
    expect(collectReturnStep(run(tapped, seen(), chose), { type: 'creating' })).toBe(NO_COLLECT_RETURN)
  })

  test.each([
    ['the sale changed', seen({ key: 'other' })],
    ['the width crossed', seen({ computer: true })],
    ['the leave question is up', seen({ leaving: true })],
    ['the seller did something else', { type: 'abandoned' } as const],
  ])('is dropped at every step when %s', (_why, event) => {
    for (const events of [[tapped], [tapped, seen()], [tapped, seen(), chose]]) {
      expect(collectReturnStep(run(...events), event)).toBe(NO_COLLECT_RETURN)
    }
  })
})

describe('the key of the draft', () => {
  const draft = { ...initialDraft({ today: '2026-10-02' }), lines: [draftLineOf(1)] }
  const line = draftLineOf(1)

  test.each([
    ['a line added', { lines: [line, draftLineOf(2)] }],
    ['a line removed', { lines: [] }],
    ['the quantity text', { lines: [{ ...line, quantityText: '1,0' }] }],
    ['a Gift', { lines: [{ ...line, gift: true }] }],
    ['a Special price', { lines: [{ ...line, specialPrice: 50 }] }],
    ['the date', { date: '2026-10-01' }],
    ['the shipping', { shipping: '5' }],
    ['the note', { note: 'ring twice' }],
    ['the choice', { choice: { kind: 'owing' as const } }],
  ])('changes with %s', (_what, change) => {
    expect(collectReturnKey({ ...draft, ...change })).not.toBe(collectReturnKey(draft))
  })

  test.each([
    ['the Customer', { customerId: 5 }],
    ['the Save key', { saveKey: 'another' }],
    ['a quantity marked checked', { lines: [{ ...line, quantityChecked: true }] }],
    ['the proposed method', { proposedMethodId: 2 }],
  ])('does not change with %s', (_what, change) => {
    expect(collectReturnKey({ ...draft, ...change })).toBe(collectReturnKey(draft))
  })
})
