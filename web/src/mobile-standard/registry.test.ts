import { describe, expect, test } from 'vitest'
import registryJson from '../../../scripts/design/screens.json' with { type: 'json' }
import { testT } from '../i18n/testing.ts'
import { HOME } from '../routes.ts'
import { SETTINGS_ROWS, shownRowsByGroup, type SettingsRowContext } from '../screens/settings/settingsRows.ts'
import { searchSettingsRows } from '../screens/settings/settingsSearch.ts'
import { STATES } from './allStates.ts'
import type { ReadStub } from './states.ts'
import { SETTINGS_SEARCH_COUNT, SETTINGS_SEARCH_NO_MATCH_WORD, SETTINGS_SEARCH_WORD } from './statesRecords.ts'
import {
  parseFacts,
  parseRegistry,
  parseRouteRegistry,
  resolvePlaceholders,
  REGISTRY,
  ROUTE_REGISTRY,
  SCREEN_NAMES,
  SKIP_COMPUTER_VIEWPORT,
  SKIP_NO_ROUTE,
  SKIP_THEME_TWIN,
  skipWalkedAs,
  skipSameWalkAs,
  skippedScreens,
  STATE_NAMES,
  walkableScreens,
} from './registry.ts'

const entry = (extra: Record<string, unknown>) => ({ screen: 'X', route: '/x', path: '/x', ...extra })

describe('walkableScreens', () => {
  test('keeps a phone screen with a route', () => {
    const parsed = parseRegistry({ screens: [entry({ screen: 'Sales' })] })
    expect(walkableScreens(parsed).map((s) => s.screen)).toEqual(['Sales'])
  })

  test('skips a screen not built yet (route null), with its named reason', () => {
    const parsed = parseRegistry({ screens: [entry({ screen: 'Soon', route: null })] })
    expect(walkableScreens(parsed)).toEqual([])
    expect(skippedScreens(parsed)).toEqual([{ screen: 'Soon', reason: SKIP_NO_ROUTE }])
  })

  test('skips a computer layout (viewport width of 900 or more) but not 899', () => {
    const parsed = parseRegistry({
      screens: [
        entry({ screen: 'Compu', viewport: [1280, 920] }),
        entry({ screen: 'Edge', viewport: [900, 700] }),
        entry({ screen: 'Narrow', viewport: [899, 700] }),
      ],
    })
    expect(walkableScreens(parsed).map((s) => s.screen)).toEqual(['Narrow'])
    expect(skippedScreens(parsed)).toEqual([
      { screen: 'Compu', reason: SKIP_COMPUTER_VIEWPORT },
      { screen: 'Edge', reason: SKIP_COMPUTER_VIEWPORT },
    ])
  })

  test('skips a dark twin: every cell already runs both themes, so the twin repeats a walk', () => {
    const parsed = parseRegistry({
      screens: [entry({ screen: 'Sales' }), entry({ screen: 'VentasOscuro', tema: 'oscuro' })],
    })
    expect(walkableScreens(parsed).map((s) => s.screen)).toEqual(['Sales'])
    expect(skippedScreens(parsed)).toEqual([{ screen: 'VentasOscuro', reason: SKIP_THEME_TWIN }])
  })

  test('every registry screen is walked or skipped with a reason, never dropped', () => {
    const walked = walkableScreens(REGISTRY).length
    expect(walked + skippedScreens(REGISTRY).length).toBe(REGISTRY.length)
    expect(walked).toBeGreaterThan(20)
  })
})

describe('parseRegistry', () => {
  test('refuses a screen without a name, a route of the wrong type and a bad viewport', () => {
    expect(() => parseRegistry({ screens: [{ route: '/x', path: '/x' }] })).toThrow()
    expect(() => parseRegistry({ screens: [entry({ route: 4 })] })).toThrow()
    expect(() => parseRegistry({ screens: [entry({ viewport: [1280] })] })).toThrow()
    expect(() => parseRegistry({})).toThrow()
  })

  test('refuses a repeated screen name', () => {
    expect(() => parseRegistry({ screens: [entry({}), entry({})] })).toThrow(/repeat/)
  })
})

describe('the screen vocabulary', () => {
  test('is the registry names plus the state names, with no repeat', () => {
    expect(SCREEN_NAMES.size).toBe(REGISTRY.length + STATE_NAMES.length)
    expect(SCREEN_NAMES.has('Entrar')).toBe(true)
    for (const name of STATE_NAMES) expect(SCREEN_NAMES.has(name)).toBe(true)
  })

  test('a state name that repeats a registry screen is refused', () => {
    expect(() => parseRegistry({ screens: [entry({ screen: 'A' })] }, ['A'])).toThrow(/repeat/)
  })
})

describe('steps', () => {
  test('parses click, fill, wait and offline steps in order', () => {
    const [screen] = parseRegistry({
      screens: [
        entry({
          steps: [
            { fill: { label: 'Email address', value: '{email}' } },
            { click: 'Sign in' },
            { wait: 'Done' },
            { offline: true },
          ],
        }),
      ],
    })
    expect(screen?.steps).toEqual([
      { fill: { label: 'Email address', value: '{email}' } },
      { click: 'Sign in' },
      { wait: 'Done' },
      { offline: true },
    ])
  })

  test('accepts a press and a select', () => {
    const steps = [{ press: 'Close' }, { select: { label: 'Variety', index: 1 } }]
    expect(parseRegistry({ screens: [entry({ steps })] })[0]?.steps).toEqual(steps)
  })

  test('accepts a scroll_top and keeps its text', () => {
    const steps = [{ click: 'Expense' }, { scroll_top: 'Other things to record' }]
    expect(parseRegistry({ screens: [entry({ steps })] })[0]?.steps).toEqual(steps)
  })

  test.each([
    ['a scroll_top that is not text', { scroll_top: 3 }, /step scroll_top is not text/],
    ['a scroll_top that is empty', { scroll_top: '' }, /step scroll_top is not text/],
  ])('refuses %s', (_name, step, message) => {
    expect(() => parseRegistry({ screens: [entry({ steps: [step] })] })).toThrow(message)
  })

  test('a screen without steps has none', () => {
    expect(parseRegistry({ screens: [entry({})] })[0]?.steps).toEqual([])
  })

  test.each([
    ['an unknown step', { tap: 'x' }],
    ['a click that is not text', { click: 3 }],
    ['a fill without its value', { fill: { label: 'Email address' } }],
    ['an offline that is not true', { offline: false }],
    ['a press that is not text', { press: 3 }],
    ['a select without its index', { select: { label: 'Variety' } }],
    ['a select with a negative index', { select: { label: 'Variety', index: -1 } }],
    ['a step that is not an object', 'click'],
  ])('refuses %s', (_name, step) => {
    expect(() => parseRegistry({ screens: [entry({ steps: [step] })] })).toThrow(/step/)
  })

  test('refuses steps that are not a list', () => {
    expect(() => parseRegistry({ screens: [entry({ steps: {} })] })).toThrow(/steps/)
  })
})

describe('resolvePlaceholders', () => {
  const facts = { email: 'vos@lahuerta.com', debtor: 12 }

  test('fills every {name} from the facts, numbers as text', () => {
    expect(resolvePlaceholders('/a/{debtor}?e={email}', facts)).toBe('/a/12?e=vos@lahuerta.com')
  })

  test('leaves text without placeholders alone', () => {
    expect(resolvePlaceholders('/a', facts)).toBe('/a')
  })

  test('refuses a placeholder no fact names, saying which', () => {
    expect(() => resolvePlaceholders('/x/{nobody}', facts)).toThrow(/nobody/)
  })
})

describe('parseFacts', () => {
  test('keeps the ids and adds the email', () => {
    expect(parseFacts({ email: 'a@b.c', password: 'x', ids: { debtor: 3, reset_token: 'abc' } })).toEqual({
      debtor: 3,
      reset_token: 'abc',
      email: 'a@b.c',
    })
  })

  test.each([
    ['no email', { ids: {} }],
    ['no ids', { email: 'a@b.c' }],
    ['an id that is neither text nor a number', { email: 'a@b.c', ids: { debtor: null } }],
    ['a list', []],
  ])('refuses %s', (_name, raw) => {
    expect(() => parseFacts(raw)).toThrow(/facts/)
  })
})

describe('parseRouteRegistry', () => {
  test('reads path, kind and parent; a root has no parent', () => {
    expect(
      parseRouteRegistry({
        registry: [
          { path: HOME, kind: 'root' },
          { path: '/shop/{id}', kind: 'card', parent: '/shop', computer_parent: HOME, archived_parent: '/shop/old' },
          { path: '/shop/new', kind: 'form', parent: '/shop' },
          { path: '/shop/all', kind: 'card', parent: '/shop', computer_kind: 'root' },
        ],
      }),
    ).toEqual([
      { path: HOME, kind: 'root', computerKind: null, parent: null, computerParent: null, archivedParent: null },
      { path: '/shop/{id}', kind: 'card', computerKind: null, parent: '/shop', computerParent: HOME, archivedParent: '/shop/old' },
      { path: '/shop/new', kind: 'form', computerKind: null, parent: '/shop', computerParent: null, archivedParent: null },
      { path: '/shop/all', kind: 'card', computerKind: 'root', parent: '/shop', computerParent: null, archivedParent: null },
    ])
  })

  test.each([
    ['no registry list', {}, /no registry list/],
    ['a missing path', { registry: [{ kind: 'root' }] }, /path/],
    ['an empty path', { registry: [{ path: '', kind: 'root' }] }, /path/],
    ['an invalid kind', { registry: [{ path: '/x', kind: 'sheet' }] }, /kind/],
    ['a computer kind that is not a kind', { registry: [{ path: '/x', kind: 'card', parent: '/y', computer_kind: 'sheet' }] }, /computer_kind is not root, card or form/],
    ['a parent that is not text', { registry: [{ path: '/x', kind: 'form', parent: 3 }] }, /parent/],
    ['a form without a parent', { registry: [{ path: '/x', kind: 'form' }] }, /parent/],
    ['a computer parent that is not text', { registry: [{ path: '/x', kind: 'root', computer_parent: 1 }] }, /computer_parent is not text/],
    ['an archived parent that is not text', { registry: [{ path: '/x', kind: 'card', parent: '/y', archived_parent: {} }] }, /archived_parent is not text/],
  ])('refuses %s', (_name, raw, message) => {
    expect(() => parseRouteRegistry(raw)).toThrow(message)
  })

  test('the real registry[] is parsed: every path starts with a slash', () => {
    expect(ROUTE_REGISTRY.length).toBeGreaterThan(30)
    for (const route of ROUTE_REGISTRY) expect(route.path.startsWith(HOME)).toBe(true)
    expect(ROUTE_REGISTRY.map((route) => route.path)).toContain(`${HOME}withdrawals${HOME}{id}${HOME}edit`)
    expect(ROUTE_REGISTRY.map((route) => route.path)).toContain(`${HOME}login`)
  })
})

/** A read as the row writes it, and as the state's own is compared with it: the regex source and the integer status. */
interface ForcedRead {
  source: string
  status: number
}

/** The state's reads in the row's format; a read that carries more than `path` and `status` is one the row cannot express. */
function forcedReadsOfState(screen: string, reads: readonly ReadStub[] = []): ForcedRead[] {
  return reads.map((read) => {
    if (read.body !== undefined || read.query !== undefined || read.offline !== undefined) {
      throw new Error(`${screen}: a state read with body, query or offline cannot be a row's reads`)
    }
    return { source: read.path.source, status: read.status }
  })
}

/** The row's own `reads` (missing counts as none), straight from the JSON: `parseRegistry` does not keep them. */
function forcedReadsOfRow(screen: string): ForcedRead[] {
  const raw = (registryJson.screens as ReadonlyArray<{ screen: string; reads?: ReadonlyArray<{ path: string; status: number }> }>).find(
    (candidate) => candidate.screen === screen,
  )
  if (raw === undefined) throw new Error(`${screen}: not in screens.json`)
  return (raw.reads ?? []).map((read) => ({ source: new RegExp(read.path).source, status: read.status }))
}

describe('walked_as: a row whose screen a walked state proves', () => {
  const row = (extra: Record<string, unknown> = {}) => entry({ screen: 'Proved', walked_as: 'State/one', ...extra })

  test('keeps the row out of the walk and skips it with a reason that names the state', () => {
    const parsed = parseRegistry({ screens: [entry({ screen: 'Sales' }), row()] }, ['State/one'])
    expect(walkableScreens(parsed).map((s) => s.screen)).toEqual(['Sales'])
    expect(skippedScreens(parsed)).toEqual([{ screen: 'Proved', reason: skipWalkedAs('State/one') }])
    expect(skipWalkedAs('State/one')).toBe('walked as its state State/one')
  })

  test('refuses a walked_as that is not a walked state, saying which', () => {
    expect(() => parseRegistry({ screens: [row()] }, ['Other'])).toThrow('Proved: walked_as "State/one" is not a walked state')
    expect(() => parseRegistry({ screens: [row()] })).toThrow(/not a walked state/)
  })

  test('refuses a walked_as that is not text', () => {
    expect(() => parseRegistry({ screens: [row({ walked_as: 3 })] }, ['State/one'])).toThrow(/walked_as is not text/)
  })

  test('a row without it is walked as before', () => {
    expect(parseRegistry({ screens: [entry({})] })[0]?.walkedAs).toBeNull()
  })

  test('every real row that has one is skipped, names a state of STATE_NAMES and has the state steps plus its wait', () => {
    const proved = REGISTRY.filter((screen) => screen.walkedAs !== null)
    expect(proved.map((screen) => screen.screen)).toEqual([
      'ClientesTeDeben',
      'ClientesTodos',
      'ClientesBusquedaResultado',
      'ClientesBusquedaSinResultado',
      'ClientesBusquedaLimpiada',
      'ClientesAvisoDeudores',
      'ClientesTeDebenOscuro',
      'ClientesTodosOscuro',
      'ConfiguracionBusqueda',
      'ProductosStock',
      'ProductosStockOscuro',
      'ProductosBusqueda',
      'ProductosBusquedaSinResultado',
      'ProductosStockBusqueda',
      'ProductosStockBusquedaSinResultado',
      'ProductosBusquedaOscuro',
      'ProductosBusquedaSinResultadoOscuro',
      'ProductosStockBusquedaOscuro',
      'ProductosStockBusquedaSinResultadoOscuro',
    ])
    for (const screen of proved) {
      const state = STATES.find((candidate) => candidate.screen === screen.walkedAs)
      if (state === undefined) throw new Error(`${screen.screen}: ${String(screen.walkedAs)} is not walked`)
      expect(walkableScreens(REGISTRY).map((s) => s.screen), screen.screen).not.toContain(screen.screen)
      expect(skippedScreens(REGISTRY), screen.screen).toContainEqual({
        screen: screen.screen,
        reason: skipWalkedAs(state.screen),
      })
      // The state's steps, its wait, and at most one trailing scroll_top (the capture's own reset of New sale's form).
      const trailing = screen.steps.at(-1)
      const own = trailing !== undefined && 'scroll_top' in trailing ? screen.steps.slice(0, -1) : screen.steps
      expect(own, screen.screen).toEqual([...state.steps, { wait: state.visible }])
      expect(screen.route, screen.screen).toBe(state.route)
      // The state owns the forced reads; the row's copy is equal to it, never a second source.
      expect(forcedReadsOfRow(screen.screen), screen.screen).toEqual(forcedReadsOfState(state.screen, state.reads))
    }
  })

  test('a state read the row format cannot express is refused, saying which state', () => {
    const message = 'State/one: a state read with body, query or offline cannot be a row\'s reads'
    expect(() => forcedReadsOfState('State/one', [{ path: /^\/a$/, status: 500, body: [] }])).toThrow(message)
    expect(() => forcedReadsOfState('State/one', [{ path: /^\/a$/, status: 500, query: /x/ }])).toThrow(message)
    expect(() => forcedReadsOfState('State/one', [{ path: /^\/a$/, status: 500, offline: true }])).toThrow(message)
    expect(forcedReadsOfState('State/one', [{ path: /^\/a$/, status: 500 }])).toEqual([{ source: '^\\/a$', status: 500 }])
  })

  test('a row whose reads differ from its state is caught', () => {
    expect(forcedReadsOfRow('ClientesBusquedaResultado')).toEqual([])
    expect(forcedReadsOfRow('ClientesAvisoDeudores')).not.toEqual(forcedReadsOfState('customer/search-answered'))
  })
})

describe('same_walk_as: a row that repeats an earlier row at another width', () => {
  const home = entry({ screen: 'Home', route: 'r', path: 'p' })
  const twin = (extra: Record<string, unknown> = {}) =>
    entry({ screen: 'Twin', route: 'r', path: 'p', viewport: [375, 844], same_walk_as: 'Home', ...extra })

  test('is skipped with its named reason and the row it repeats stays walked', () => {
    const parsed = parseRegistry({ screens: [home, twin()] })
    expect(walkableScreens(parsed).map((s) => s.screen)).toEqual(['Home'])
    expect(skippedScreens(parsed)).toEqual([{ screen: 'Twin', reason: skipSameWalkAs('Home') }])
  })

  test('refuses a name that is not an earlier screen', () => {
    expect(() => parseRegistry({ screens: [twin()] })).toThrow('Twin: same_walk_as "Home" is not an earlier screen')
    expect(() => parseRegistry({ screens: [home, twin({ same_walk_as: 'Nowhere' })] })).toThrow(/not an earlier screen/)
  })

  test('refuses a row that does not repeat the walk: another path or other steps', () => {
    expect(() => parseRegistry({ screens: [home, twin({ path: 'q' })] })).toThrow(/does not have the same route, path and steps/)
    expect(() => parseRegistry({ screens: [home, twin({ steps: [{ click: 'Week' }] })] })).toThrow(/same route, path and steps/)
  })

  test('refuses a same_walk_as that is not text', () => {
    expect(() => parseRegistry({ screens: [home, twin({ same_walk_as: 3 })] })).toThrow(/same_walk_as is not text/)
  })

  test('every real row that has one is skipped and repeats a walked row', () => {
    const repeats = REGISTRY.filter((screen) => screen.sameWalkAs !== null)
    expect(repeats.map((screen) => screen.screen)).toEqual([
      'ConfiguracionMensaje320',
      'BarraInferior320',
      'BarraInferior375',
      'BarraInferior430',
    ])
    for (const screen of repeats) {
      expect(walkableScreens(REGISTRY).map((s) => s.screen), screen.screen).toContain(String(screen.sameWalkAs))
      expect(skippedScreens(REGISTRY)).toContainEqual({ screen: screen.screen, reason: skipSameWalkAs(String(screen.sameWalkAs)) })
    }
  })
})

describe('the Settings search word of the walk states and the capture rows', () => {
  const conditionalOff: SettingsRowContext = { selectableLanguages: undefined, isCustomerTypesOn: undefined }
  const conditionalOn: SettingsRowContext = { selectableLanguages: ['en', 'es'], isCustomerTypesOn: true }
  const found = (ctx: SettingsRowContext, word: string) => searchSettingsRows(shownRowsByGroup(ctx), testT, word)

  test.each([
    ['off', conditionalOff],
    ['on', conditionalOn],
  ])('finds the same rows, in two or more groups, with the conditional rows %s', (_name, ctx) => {
    const results = found(ctx, SETTINGS_SEARCH_WORD)
    const keys = results.map((result) => result.row['key'])
    expect(results).toHaveLength(SETTINGS_SEARCH_COUNT)
    expect(SETTINGS_SEARCH_COUNT).toBeGreaterThan(1)
    expect(new Set(results.map((result) => result.row.group)).size).toBeGreaterThan(1)
    expect(keys).not.toContain('language')
    expect(keys).not.toContain('customerTypes')
  })

  test('the no-match word finds no row, even with every row shown', () => {
    expect(SETTINGS_ROWS.length).toBeGreaterThan(0)
    expect(found(conditionalOn, SETTINGS_SEARCH_NO_MATCH_WORD)).toEqual([])
    expect(found(conditionalOff, SETTINGS_SEARCH_NO_MATCH_WORD)).toEqual([])
  })

  test('the two walk states carry the shared word, the count text and the shared empty text', () => {
    expect(STATE_NAMES).toEqual(expect.arrayContaining(['settings/search-matches', 'ConfiguracionBusquedaNada']))
    const matches = STATES.find((state) => state.screen === 'settings/search-matches')
    const nothing = STATES.find((state) => state.screen === 'ConfiguracionBusquedaNada')
    expect(matches?.visible).toBe(testT('settings:search.results', { count: SETTINGS_SEARCH_COUNT }))
    expect(matches?.steps).toEqual([{ fill: { label: testT('settings:search.label'), value: SETTINGS_SEARCH_WORD } }])
    expect(nothing?.visible).toBe(testT('emptyStates:settingsNoMatch'))
    expect(nothing?.steps).toEqual([{ fill: { label: testT('settings:search.label'), value: SETTINGS_SEARCH_NO_MATCH_WORD } }])
  })

  test('the capture rows type the shared word and wait for the shared count; the dark twin repeats the light steps', () => {
    const light = REGISTRY.find((screen) => screen.screen === 'ConfiguracionBusqueda')
    const dark = REGISTRY.find((screen) => screen.screen === 'ConfiguracionBusquedaOscuro')
    expect(light?.steps).toEqual([
      { fill: { label: testT('settings:search.label'), value: SETTINGS_SEARCH_WORD } },
      { wait: testT('settings:search.results', { count: SETTINGS_SEARCH_COUNT }) },
    ])
    expect(dark?.steps).toEqual(light?.steps)
    expect(skippedScreens(REGISTRY)).toContainEqual({ screen: 'ConfiguracionBusquedaOscuro', reason: SKIP_THEME_TWIN })
  })
})
