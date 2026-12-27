/**
 * Stacks as the built app has them, so that a Front report made under the test runner is not
 * ignored as foreign: each call site becomes a `<origin>/assets/<file>.js:line:col` line, `<file>`
 * being the source file's own name. Call sites of async functions waiting at an `await` are
 * dropped: V8 keeps them on the stack, so a capture made after an `await` would otherwise still
 * name its callers, which the built app does not promise.
 */

/** Installs the stacks; the result puts back what was there. */
export function installAppStacks(): () => void {
  const previous = Error.prepareStackTrace
  Error.prepareStackTrace = (error, sites) => {
    const lines = sites
      .filter((site) => !site.isAsync())
      .map((site) => {
        const file = /([^/\\]+)\.[a-z]+$/i.exec(site.getFileName() ?? '')?.[1] ?? 'unknown'
        return `    at ${window.location.origin}/assets/${file}.js:${site.getLineNumber()}:${site.getColumnNumber()}`
      })
    return [String(error), ...lines].join('\n')
  }
  return () => {
    Error.prepareStackTrace = previous
  }
}
