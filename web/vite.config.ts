/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import { CHARTS_VENDOR_GROUP } from './scripts/bundleBudget.ts'
import { checkWorkers } from './scripts/checkWorkers.ts'
import { placeTables } from './scripts/placeTables.ts'
import { resolveRelease } from './scripts/release.ts'

// In development, every API path proxies to the backend (`uvicorn`, localhost:8000);
// everything else is the front's own router, served by Vite itself. The list is the
// backend's own route segments (`app/*/adapters/router.py`), not derived at this
// config's load time: a new capability's router adds its segment here too. `api` is
// the products router's `/api/products`; `/varieties` is a front path, so Vite serves it.
const API_SEGMENTS = [
  'auth',
  'business',
  'invitations',
  'customers',
  'api',
  'expenses',
  'expense-categories',
  'error-reports',
  'health',
  'docs',
  'redoc',
  'openapi.json',
]

const CENSUS = 'src/design/census.test.ts'
const TAKE_SHOT = 'src/design/take-shot.test.ts'
const CONFIG_EXCLUDE = ['**/node_modules/**', 'e2e/**']
const CI_REPORTERS: ('default' | 'github-actions' | ['json', { outputFile: string }])[] = [
  'default',
  ...(process.env.GITHUB_ACTIONS ? (['github-actions'] as const) : []),
  ['json', { outputFile: 'test-results/vitest.json' }],
]

export default defineConfig({
  plugins: [react(), placeTables()],
  define: { __APP_RELEASE__: JSON.stringify(resolveRelease(import.meta.dirname)) },
  build: {
    // `scripts/bundle-budget.mjs` reads `dist/.vite/manifest.json`; the charts vendor code gets a
    // chunk of its own so the budget can tell it from the entry's graph.
    manifest: true,
    // No asset becomes a `data:` address, which the Content-Security-Policy blocks: the small
    // Geist subsets stay files.
    assetsInlineLimit: 0,
    rolldownOptions: { output: { codeSplitting: { groups: [CHARTS_VENDOR_GROUP] } } },
  },
  server: {
    // Vite's own default (the workspace root) plus the one design-registry file the front
    // reads outside `web/`: the mobile standard's `registry.ts` imports it as static JSON.
    // Nothing else of `scripts/` is reachable.
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../scripts/design/screens.json'] },
    proxy: Object.fromEntries(
      API_SEGMENTS.map((segment) => [`/${segment}`, 'http://localhost:8000']),
    ),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    // The ceiling for a whole test. Rule: at least 3x `asyncUtilTimeout` in
    // `src/test-setup.ts` (a test may await up to three sequential `findBy*`, as
    // `NuevaVenta.shell.test.tsx` does) and at least 2x the longest passing test
    // measured under load. Both ceilings are set only here and there: a call site
    // never sets its own shorter one.
    testTimeout: 40_000,
    // The scheduler's core share (`CHECK_WORKERS`) caps the workers; unset, vitest keeps its default.
    // Set at the root so the `unit` and `census` projects inherit it.
    maxWorkers: checkWorkers(process.env),
    // One retry per failed test in CI, none locally (GH-563). Set at the root so the `unit` and
    // `census` projects inherit it: a real drift fails twice and stays red.
    retry: process.env.CI ? 1 : 0,
    // In CI a `json` reporter joins the default ones and feeds `scripts/ci_flaky.py` (GH-563): a
    // test that passed after a retry keeps its failed attempt's `failureMessages` there. Naming
    // reporters turns vitest's own choice off, so the GitHub annotations stay named. Locally the
    // key is absent and nothing is written.
    ...(process.env.CI ? { reporters: CI_REPORTERS } : {}),
    // `web/e2e/` is Playwright's own suite (`playwright.config.ts`'s `testDir`),
    // run by the `web-e2e` check; vitest's defaults would otherwise also try to
    // run `flow.spec.ts` as a unit test and collide with Playwright's `test`.
    exclude: CONFIG_EXCLUDE,
    // Opt-in: only `vitest run --coverage` measures (`enabled` stays false), so plain
    // `npm test` writes nothing. The report lands in `web/coverage`.
    coverage: {
      provider: 'v8',
      enabled: false,
      reporter: ['json-summary', 'html'],
      reportsDirectory: 'coverage',
    },
    // Vitest turns every `.css` import into an empty module, `?raw` ones included, so
    // the architecture tests that read stylesheets as text (`import.meta.glob(...,
    // { query: '?raw' })`) saw '' and passed on nothing. Only `?raw` loads are let
    // through; component imports of CSS stay empty.
    css: { include: [/styles\/tokens\.css/, /[?&]raw(?:&|$)/] },
    // The census and take-shot tests drive real browsers, and the script they run bounds every browser step by
    // wall-clock time. Run beside ~15 jsdom workers it is slowed 4 to 6 times, so it is a project of
    // its own, in a later group: it starts when the other files are done. That group does NOT have the
    // CPU to itself under `parallel_checks`: `web-tests` then runs next to pytest, mypy, tsc and the
    // build. Measured: one design page load, starved of CPU, takes 8 to 20 s (document, stylesheet,
    // then the lazy font files, each seconds apart), so no request hangs and a bound only measures
    // load. The step bound therefore comes from the census test itself (`--step-timeout`, 60 s),
    // not from the script's 8 s default.
    // Everything else (the 40 s ceiling above included) is inherited unchanged.
    projects: [
      { extends: true, test: { name: 'unit', exclude: [...CONFIG_EXCLUDE, CENSUS, TAKE_SHOT] } },
      { extends: true, test: { name: 'census', include: [CENSUS, TAKE_SHOT], sequence: { groupOrder: 1 } } },
    ],
  },
})
