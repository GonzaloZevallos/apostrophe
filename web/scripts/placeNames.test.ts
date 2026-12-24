// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createPlaceNamer } from './placeNames.ts'

/** The name at the `@@` marker of `source`, which is removed before parsing. */
function nameAt(marked: string, fileName = 'module.tsx'): string {
  const offset = marked.indexOf('@@')
  const before = marked.slice(0, offset).split('\n')
  const namer = createPlaceNamer(fileName, marked.replace('@@', ''))
  return namer(before.length - 1, before.at(-1)?.length ?? 0)
}

describe('the declaration that encloses a position', () => {
  it('is a function by its name', () => {
    expect(nameAt('export async function getStock() {\n  return @@fetch("/x")\n}\n')).toBe('getStock')
  })

  it.each([
    ['a function nested in a function', 'function outer() {\n  const inner = () => @@run()\n}', 'outer'],
    ['a method, by its class', 'class Store {\n  save() {\n    return @@this\n  }\n}', 'Store'],
    ['a variable', 'export const load = async () => @@run()', 'load'],
    ['a wrapped component', 'export const Row = memo(function Inner() {\n  return @@null\n})', 'Row'],
    ['an object member, by its variable', 'const api = {\n  get() {\n    return @@1\n  },\n}', 'api'],
    ['an enum', 'enum Kind {\n  A = @@1,\n}', 'Kind'],
    ['a namespace', 'namespace Money {\n  export const zero = @@0\n}', 'Money'],
    ['the declarator that holds it', 'const a = () => 1,\n  b = () => @@2', 'b'],
    ['the first declarator, on the keyword', '@@const a = 1,\n  b = 2', 'a'],
    ['the first name of an object pattern', 'const { first: { deep }, second } = @@load()', 'deep'],
    ['the first name of an array pattern', 'const [, second, third] = @@load()', 'second'],
    ['an exported expression', 'export default memo(() => @@null)', 'default'],
    ['an exported object', 'export default {\n  run() {\n    return @@1\n  },\n}', 'default'],
    ['an anonymous default function', 'export default function () {\n  return @@1\n}', 'default'],
    ['an anonymous default class', 'export default class {\n  run() {\n    return @@1\n  }\n}', 'default'],
    ['a named default function', 'export default function App() {\n  return @@null\n}', 'App'],
    ['a named default class', 'export default class Boundary {\n  state = @@null\n}', 'Boundary'],
    ['a top-level call', 'register(@@1)', 'module'],
    ['an import', 'import { a } from @@"./a"', 'module'],
    ['a function in a top-level if', 'if (flag) {\n  function late() {\n    return @@1\n  }\n}', 'module'],
    ['a constant in a top-level block', '{\n  const hidden = () => @@1\n}', 'module'],
    ['the space between declarations', 'function a() {}\n@@\nfunction b() {}', 'module'],
  ])('names %s', (_case, source, name) => {
    expect(nameAt(source)).toBe(name)
  })
})
