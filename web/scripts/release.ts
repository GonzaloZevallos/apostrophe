/**
 * The commit a build is made from. A front without git still builds, as `unknown`.
 *
 * Run under Node's type stripping: no enums, no parameter properties.
 */

import { execFileSync } from 'node:child_process'

export type RunCommand = (command: string, args: readonly string[], cwd: string) => string

/** git's own complaint about a checkout it cannot read is not the build's news. */
const runQuietly: RunCommand = (command, args, cwd) =>
  execFileSync(command, args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] })

/** 40 lowercase hex characters, or `unknown`. Never throws. */
export function resolveRelease(cwd: string, run: RunCommand = runQuietly): string {
  try {
    const answer = run('git', ['rev-parse', 'HEAD'], cwd).trim()
    return /^[0-9a-f]{40}$/.test(answer) ? answer : 'unknown'
  } catch {
    return 'unknown'
  }
}
