/**
 * Where an error nobody handled is picked up and handed to `reportUnexpected`. None of these
 * changes what the browser or React do with it.
 */

import type { RootOptions } from 'react-dom/client'
import { reportUnexpected } from './report'

/** Listens at `target` for thrown errors and rejected promises; the result stops listening. */
export function installErrorHooks(target: Window): () => void {
  const onError = (event: ErrorEvent) => {
    // No error object: a ResizeObserver notice, or another origin's "Script error.".
    if (event.error === null || event.error === undefined) return
    reportUnexpected(event.error)
  }
  const onRejection = (event: PromiseRejectionEvent) => reportUnexpected(event.reason)
  target.addEventListener('error', onError)
  target.addEventListener('unhandledrejection', onRejection)
  return () => {
    target.removeEventListener('error', onError)
    target.removeEventListener('unhandledrejection', onRejection)
  }
}

/** For `createRoot`. There is no `onUncaughtError`: React's default hands the error to the
 * `window` `error` hook, and one of our own would silence that. `onCaughtError` only reports,
 * because React Router already logs the error. */
export const rootErrorOptions: RootOptions = {
  onCaughtError: (error) => reportUnexpected(error),
}
