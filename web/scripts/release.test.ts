// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { resolveRelease, type RunCommand } from './release.ts'

const COMMIT = 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0'

function failing(message: string): RunCommand {
  return () => {
    throw new Error(message)
  }
}

describe('the release of a build', () => {
  it('is the commit git answers, asked in the directory passed in', () => {
    const calls: unknown[] = []
    const run: RunCommand = (command, args, cwd) => {
      calls.push([command, args, cwd])
      return `${COMMIT}\n`
    }
    expect(resolveRelease('/the/front', run)).toBe(COMMIT)
    expect(calls).toEqual([['git', ['rev-parse', 'HEAD'], '/the/front']])
  })

  it.each([
    ['git is missing', failing('spawn git ENOENT')],
    ['git exits non-zero', failing('Command failed: git rev-parse HEAD')],
    ['the answer is empty', () => ''],
    ['the answer is a short hash', () => 'a1b2c3d\n'],
    ['the answer is in capitals', () => COMMIT.toUpperCase()],
    ['the answer has a second line', () => `${COMMIT}\nwarning`],
  ])('is unknown when %s', (_case, run) => {
    expect(resolveRelease('/the/front', run)).toBe('unknown')
  })

  it('is unknown, without throwing, when the real git cannot run there', () => {
    expect(resolveRelease('/no/such/directory')).toBe('unknown')
  })
})
