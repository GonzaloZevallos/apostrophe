import { describe, expect, test } from 'vitest'
import { findForbiddenUsages } from './forbiddenApis'

describe('findForbiddenUsages', () => {
  test('flags a module other than api/client.ts calling fetch', () => {
    const violations = findForbiddenUsages([
      { path: 'src/screens/Clientes.tsx', content: 'fetch("/customers")' },
    ])

    expect(violations).toEqual([{ path: 'src/screens/Clientes.tsx', rule: 'fetch' }])
  })

  test('allows fetch only inside api/client.ts', () => {
    const violations = findForbiddenUsages([{ path: 'src/api/client.ts', content: 'fetch(path)' }])

    expect(violations).toEqual([])
  })

  test('allows fetch in the Front report sender, by its exact path only', () => {
    const violations = findForbiddenUsages([
      { path: 'src/errorReports/report.ts', content: 'fetch(path)' },
      { path: 'src/errorReports/hooks.ts', content: 'fetch(path)' },
      { path: 'src/screens/errorReports/report.ts', content: 'fetch(path)' },
    ])

    expect(violations).toEqual([
      { path: 'src/errorReports/hooks.ts', rule: 'fetch' },
      { path: 'src/screens/errorReports/report.ts', rule: 'fetch' },
    ])
  })

  test('flags console, every kind of browser storage and the Cache API', () => {
    const violations = findForbiddenUsages([
      { path: 'src/a.ts', content: 'console.log(1)' },
      { path: 'src/b.ts', content: 'localStorage.setItem("a", "b")' },
      { path: 'src/c.ts', content: 'sessionStorage.getItem("a")' },
      { path: 'src/d.ts', content: 'indexedDB.open("a")' },
      { path: 'src/e.ts', content: 'caches.open("a")' },
      { path: 'src/f.ts', content: 'new XMLHttpRequest()' },
    ])

    expect(violations.map((v) => v.rule).sort()).toEqual(
      ['CacheStorage', 'XMLHttpRequest', 'console', 'indexedDB', 'localStorage', 'sessionStorage'].sort(),
    )
  })

  test('flags a service worker fetch handler', () => {
    const violations = findForbiddenUsages([
      { path: 'public/sw.js', content: "self.addEventListener('fetch', () => {})" },
    ])

    expect(violations).toEqual([{ path: 'public/sw.js', rule: 'fetchHandler' }])
  })

  test('a clean file raises nothing', () => {
    const violations = findForbiddenUsages([
      { path: 'src/format/dates.ts', content: 'export function formatDate() {}' },
    ])

    expect(violations).toEqual([])
  })

  test('flags a module other than clipboard.ts naming navigator.clipboard or execCommand', () => {
    const violations = findForbiddenUsages([
      { path: 'src/screens/Negocio.tsx', content: 'await navigator.clipboard.writeText(url)' },
      { path: 'src/screens/Catalogo.tsx', content: "document.execCommand('copy')" },
    ])

    expect(violations.map((v) => v.rule).sort()).toEqual(['execCommand', 'navigatorClipboard'])
  })

  test('allows navigator.clipboard and execCommand only inside clipboard.ts', () => {
    const violations = findForbiddenUsages([
      {
        path: 'src/clipboard.ts',
        content: "navigator.clipboard.writeText(text); document.execCommand('copy')",
      },
    ])

    expect(violations).toEqual([])
  })

  test('flags optional-chained and bracket-notation navigator.clipboard too', () => {
    const violations = findForbiddenUsages([
      { path: 'src/screens/Catalogo.tsx', content: 'navigator?.clipboard?.writeText(text)' },
      { path: 'src/screens/Negocio.tsx', content: 'navigator["clipboard"].writeText(text)' },
    ])

    expect(violations.map((v) => v.path)).toEqual([
      'src/screens/Catalogo.tsx',
      'src/screens/Negocio.tsx',
    ])
    expect(violations.every((v) => v.rule === 'navigatorClipboard')).toBe(true)
  })

  test('a file merely named clipboard.ts elsewhere than src/clipboard.ts is not exempt', () => {
    const violations = findForbiddenUsages([
      {
        path: 'src/screens/clipboard.ts',
        content: "navigator.clipboard.writeText(text); document.execCommand('copy')",
      },
    ])

    expect(violations.map((v) => v.rule).sort()).toEqual(['execCommand', 'navigatorClipboard'])
  })

  test('allows localStorage only inside src/theme.ts (ADR-0026)', () => {
    const body = 'localStorage.setItem("tema", "oscuro")'

    expect(findForbiddenUsages([{ path: 'src/theme.ts', content: body }])).toEqual([])
    expect(
      findForbiddenUsages([
        { path: 'src/screens/settings/AppearanceGroup.tsx', content: body },
        { path: 'src/screens/theme.ts', content: body },
      ]),
    ).toEqual([
      { path: 'src/screens/settings/AppearanceGroup.tsx', rule: 'localStorage' },
      { path: 'src/screens/theme.ts', rule: 'localStorage' },
    ])
  })

  test('theme.ts is not exempt from sessionStorage or indexedDB', () => {
    const violations = findForbiddenUsages([
      { path: 'src/theme.ts', content: 'sessionStorage.setItem("a", "b"); indexedDB.open("a")' },
    ])

    expect(violations.map((v) => v.rule).sort()).toEqual(['indexedDB', 'sessionStorage'])
  })

  test('flags a module other than components/useLeaveGuard.ts using useBlocker', () => {
    const violations = findForbiddenUsages([
      {
        path: 'src/screens/expenses/ExpenseNewRoute.tsx',
        content: "import { useBlocker } from 'react-router'\nconst blocker = useBlocker(shouldBlock)",
      },
    ])

    expect(violations).toEqual([
      { path: 'src/screens/expenses/ExpenseNewRoute.tsx', rule: 'useBlocker' },
    ])
  })

  test('allows useBlocker only inside src/components/useLeaveGuard.ts', () => {
    const violations = findForbiddenUsages([
      { path: 'src/components/useLeaveGuard.ts', content: 'const blocker = useBlocker(shouldBlock)' },
    ])

    expect(violations).toEqual([])
  })
})

describe('the Save key rules', () => {
  test('flags randomUUID outside saveKey.ts and the old form', () => {
    expect(findForbiddenUsages([{ path: 'src/sales/other.ts', content: 'crypto.randomUUID()' }])).toEqual([
      { path: 'src/sales/other.ts', rule: 'randomUUID' },
    ])
  })

  test('flags newSaveKey called outside saleDraft.ts', () => {
    expect(
      findForbiddenUsages([{ path: 'src/screens/ventas/Other.tsx', content: 'const s = { ...state, saveKey: newSaveKey() }' }]),
    ).toEqual([{ path: 'src/screens/ventas/Other.tsx', rule: 'newSaveKey' }])
  })

  test('flags a saveKey property assignment anywhere', () => {
    expect(findForbiddenUsages([{ path: 'src/sales/saleDraft.ts', content: "state.saveKey = 'x'" }])).toEqual([
      { path: 'src/sales/saleDraft.ts', rule: 'saveKeyAssignment' },
    ])
  })

  test('allows randomUUID in saveKey.ts and NuevaVenta.tsx, and passing a key as a body input', () => {
    expect(
      findForbiddenUsages([
        { path: 'src/sales/saveKey.ts', content: 'return crypto.randomUUID()' },
        { path: 'src/screens/ventas/NuevaVenta.tsx', content: 'crypto.randomUUID(); saleBodyOf({ saveKey: null })' },
        { path: 'src/screens/ventas/CollectSheet.tsx', content: 'saleBodyOf({ saveKey: state.saveKey })' },
        { path: 'src/sales/saleDraft.ts', content: 'saveKey: newSaveKey(),' },
      ]),
    ).toEqual([])
  })
})
