/**
 * The charts spike harness entry, test-only: the app's shape (an entry that imports React
 * statically and lazy-loads a screen chunk) without being an app route. It is built by
 * `e2e/chartsSpike.spec.ts` into a temporary directory, never into `dist`.
 */

import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/geist/600.css'
import '@fontsource/geist/700.css'
import '../../src/styles/tokens.css'
import '../../src/styles/app.css'

import { createElement, lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { EntryStoreUser } from './entryStoreUser.tsx'
import { startAutomatic } from '../../src/theme.ts'
import { systemTheme } from '../../src/theme/systemTheme.ts'

function mount(target: HTMLElement): void {
  const screen = lazy(() => import('./screen.tsx'))
  const sibling = lazy(() => import('./sibling.tsx'))
  createRoot(target).render(
    <StrictMode>
      <EntryStoreUser />
      <Suspense fallback={null}>
        {createElement(screen)}
        {createElement(sibling)}
      </Suspense>
    </StrictMode>,
  )
}

const root = document.getElementById('root')
if (root === null) throw new Error('index.html has no #root')

startAutomatic(systemTheme)
mount(root)
