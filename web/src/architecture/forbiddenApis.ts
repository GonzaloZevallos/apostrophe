/**
 * Section 9 holds in the browser too (plan, invariants): no module but
 * `api/client.ts` and `errorReports/report.ts` calls `fetch`, nothing calls `XMLHttpRequest`,
 * and nothing touches `console`, `localStorage`, `sessionStorage`, `indexedDB` or the Cache API. The
 * service worker carries none of these either, and has no `fetch` handler.
 *
 * `errorReports/report.ts` sends a Front report outside the client, so that a failed report can
 * neither report itself nor send the person to sign in.
 *
 * ADR-0026: only `theme.ts` names `localStorage`, for the one `tema=oscuro` entry.
 *
 * Plan ("Clipboard over plain http"): only `clipboard.ts` names
 * `navigator.clipboard` or `execCommand`, so the home network's plain-http
 * fallback stays in the one module that tests it.
 *
 * Plan (invariants): only `components/useLeaveGuard.ts` names `useBlocker`, so every form
 * or sheet asks its leave question through the one guard.
 *
 * Plan (Save key): only `sales/saveKey.ts` calls `randomUUID` (and the old form, for its line keys,
 * until #1683 deletes it); only `sales/saleDraft.ts` calls `newSaveKey(`, so the key is born once per
 * Sale in progress; and nothing assigns a `.saveKey` property.
 *
 * Walks a list of source files handed to it, rather than the filesystem itself, so a
 * test can feed it a fixture that must fail, not only the files that already pass.
 */

export interface SourceFile {
  path: string
  content: string
}

export interface Violation {
  path: string
  rule: string
}

interface Rule {
  name: string
  pattern: RegExp
  allow?: (path: string) => boolean
}

const RULES: Rule[] = [
  {
    name: 'fetch',
    pattern: /\bfetch\s*\(/,
    allow: (path) => path.endsWith('api/client.ts') || path === 'src/errorReports/report.ts',
  },
  { name: 'XMLHttpRequest', pattern: /\bXMLHttpRequest\b/ },
  { name: 'console', pattern: /\bconsole\s*\./ },
  {
    name: 'localStorage',
    pattern: /\blocalStorage\b/,
    allow: (path) => path === 'src/theme.ts',
  },
  { name: 'sessionStorage', pattern: /\bsessionStorage\b/ },
  { name: 'indexedDB', pattern: /\bindexedDB\b/ },
  { name: 'CacheStorage', pattern: /\bcaches\s*\./ },
  { name: 'fetchHandler', pattern: /addEventListener\(\s*['"]fetch['"]/ },
  {
    name: 'navigatorClipboard',
    pattern: /\bnavigator\s*\??\.\s*clipboard\b|\bnavigator\s*\[\s*(['"])clipboard\1\s*\]/,
    allow: (path) => path === 'src/clipboard.ts',
  },
  {
    name: 'useBlocker',
    pattern: /\buseBlocker\b/,
    allow: (path) => path === 'src/components/useLeaveGuard.ts',
  },
  {
    name: 'execCommand',
    pattern: /\bexecCommand\s*\(/,
    allow: (path) => path === 'src/clipboard.ts',
  },
  {
    name: 'randomUUID',
    pattern: /\brandomUUID\b/,
    // The old form's line keys: this allowance goes when #1683 deletes NuevaVenta.tsx.
    allow: (path) => path === 'src/sales/saveKey.ts' || path === 'src/screens/ventas/NuevaVenta.tsx',
  },
  {
    name: 'newSaveKey',
    pattern: /\bnewSaveKey\s*\(/,
    allow: (path) => path === 'src/sales/saleDraft.ts' || path === 'src/sales/saveKey.ts',
  },
  { name: 'saveKeyAssignment', pattern: /\.saveKey\s*=(?!=)/ },
]

export function findForbiddenUsages(files: SourceFile[]): Violation[] {
  const violations: Violation[] = []
  for (const file of files) {
    for (const rule of RULES) {
      if (!rule.pattern.test(file.content)) continue
      if (rule.allow?.(file.path) === true) continue
      violations.push({ path: file.path, rule: rule.name })
    }
  }
  return violations
}
