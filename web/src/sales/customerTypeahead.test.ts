import { describe, expect, test } from 'vitest'
import type { SearchableCustomer } from './customerSearch'
import {
  armedAfterBlur,
  focusReads,
  type HighlightKey,
  keyOf,
  moveHighlight,
  optionId,
  resolveHighlight,
  type TypeaheadOption,
  typeaheadOptions,
} from './customerTypeahead'

function customer(id: number, name: string): SearchableCustomer {
  return { id, name, phone_display: null }
}

const ana = customer(1, 'Ana')
const beto = customer(2, 'Beto')

function kinds(options: readonly TypeaheadOption<SearchableCustomer>[]): string[] {
  return options.map((option) => (option.kind === 'customer' ? `customer:${option.customer.id}` : option.kind))
}

describe('typeaheadOptions', () => {
  test('a typed query lists the customers in the order given, then create, then none', () => {
    expect(kinds(typeaheadOptions([beto, ana], 'an'))).toEqual(['customer:2', 'customer:1', 'create', 'none'])
  })

  test('an empty query lists the customers and none, with no create', () => {
    expect(kinds(typeaheadOptions([ana], ''))).toEqual(['customer:1', 'none'])
  })

  test('a whitespace-only query offers no create', () => {
    expect(kinds(typeaheadOptions([ana], '   '))).toEqual(['customer:1', 'none'])
  })

  test('none is always offered, even with no rows', () => {
    expect(kinds(typeaheadOptions([], ''))).toEqual(['none'])
    expect(kinds(typeaheadOptions([], 'zed'))).toEqual(['create', 'none'])
  })
})

describe('resolveHighlight', () => {
  const options = typeaheadOptions([ana, beto], 'a')

  test('finds a customer, create and none by identity', () => {
    expect(resolveHighlight(options, { kind: 'customer', id: 2 })).toBe(1)
    expect(resolveHighlight(options, { kind: 'create' })).toBe(2)
    expect(resolveHighlight(options, { kind: 'none' })).toBe(3)
  })

  test('a customer that is no longer among the options resolves to null', () => {
    expect(resolveHighlight(options, { kind: 'customer', id: 9 })).toBeNull()
  })

  test('create resolves to null once the query is empty', () => {
    expect(resolveHighlight(typeaheadOptions([ana], ''), { kind: 'create' })).toBeNull()
  })

  test('a null key resolves to null', () => {
    expect(resolveHighlight(options, null)).toBeNull()
  })

  test('the highlight follows the customer when the order changes', () => {
    const reordered = typeaheadOptions([beto, ana], 'a')
    expect(resolveHighlight(reordered, { kind: 'customer', id: 2 })).toBe(0)
  })
})

describe('keyOf and optionId', () => {
  const options = typeaheadOptions([ana, beto], 'a')

  test('resolveHighlight finds every option by its own key', () => {
    options.forEach((option, index) => {
      expect(resolveHighlight(options, keyOf(option))).toBe(index)
    })
  })

  test('optionId is distinct for each kind and each customer id, under the list id', () => {
    const ids = options.map((option) => optionId('list', keyOf(option)))
    expect(ids).toEqual(['list-c-1', 'list-c-2', 'list-create', 'list-none'])
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('moveHighlight', () => {
  const options = typeaheadOptions([ana, beto], 'a')

  test('ArrowDown from no highlight goes to the first option', () => {
    expect(moveHighlight(options, null, 'ArrowDown')).toEqual({ kind: 'customer', id: 1 })
  })

  test('ArrowUp from no highlight stays at none', () => {
    expect(moveHighlight(options, null, 'ArrowUp')).toBeNull()
  })

  test('ArrowDown reaches the customers, then create, then none, and stops there', () => {
    let key: HighlightKey = null
    const seen: HighlightKey[] = []
    for (let step = 0; step < 6; step += 1) {
      key = moveHighlight(options, key, 'ArrowDown')
      seen.push(key)
    }
    expect(seen).toEqual([
      { kind: 'customer', id: 1 },
      { kind: 'customer', id: 2 },
      { kind: 'create' },
      { kind: 'none' },
      { kind: 'none' },
      { kind: 'none' },
    ])
  })

  test('ArrowUp stops at the first option without wrapping', () => {
    expect(moveHighlight(options, { kind: 'customer', id: 2 }, 'ArrowUp')).toEqual({ kind: 'customer', id: 1 })
    expect(moveHighlight(options, { kind: 'customer', id: 1 }, 'ArrowUp')).toEqual({ kind: 'customer', id: 1 })
  })

  test('ArrowUp from none goes back through create', () => {
    expect(moveHighlight(options, { kind: 'none' }, 'ArrowUp')).toEqual({ kind: 'create' })
  })

  test('an unresolved customer key counts as no highlight', () => {
    expect(moveHighlight(options, { kind: 'customer', id: 9 }, 'ArrowDown')).toEqual({ kind: 'customer', id: 1 })
    expect(moveHighlight(options, { kind: 'customer', id: 9 }, 'ArrowUp')).toBeNull()
  })

  test('with no options it returns null', () => {
    expect(moveHighlight([], null, 'ArrowDown')).toBeNull()
    expect(moveHighlight([], { kind: 'none' }, 'ArrowUp')).toBeNull()
  })
})

describe('armedAfterBlur', () => {
  test.each([
    { hasDestination: true, pageFocused: true, armed: true },
    { hasDestination: true, pageFocused: false, armed: true },
    { hasDestination: false, pageFocused: true, armed: true },
    { hasDestination: false, pageFocused: false, armed: false },
  ])('destination $hasDestination, page focused $pageFocused: armed $armed', ({ armed, ...input }) => {
    expect(armedAfterBlur(input)).toBe(armed)
  })
})

describe('focusReads', () => {
  test.each([
    { wasArmed: true, fromInside: true, hasOrigin: true, reads: false },
    { wasArmed: true, fromInside: true, hasOrigin: false, reads: false },
    { wasArmed: true, fromInside: false, hasOrigin: true, reads: true },
    { wasArmed: true, fromInside: false, hasOrigin: false, reads: true },
    { wasArmed: false, fromInside: true, hasOrigin: true, reads: false },
    { wasArmed: false, fromInside: true, hasOrigin: false, reads: false },
    { wasArmed: false, fromInside: false, hasOrigin: true, reads: true },
    // The window return, and Safari's button click: no origin while disarmed.
    { wasArmed: false, fromInside: false, hasOrigin: false, reads: false },
  ])(
    'armed $wasArmed, from inside $fromInside, origin $hasOrigin: reads $reads',
    ({ reads, ...input }) => {
      expect(focusReads(input)).toBe(reads)
    },
  )
})
