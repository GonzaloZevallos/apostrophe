import { describe, expect, it } from 'vitest'
import { readStack } from './stackFrames'

const ORIGIN = 'https://shop.example'
const INDEX = `${ORIGIN}/assets/index-Bx1_a9.js`
const VENDOR = `${ORIGIN}/assets/vendor-C7d2.js`

const FRAMES = [
  { chunk: 'index-Bx1_a9.js', line: 12, column: 40 },
  { chunk: 'vendor-C7d2.js', line: 1, column: 2048 },
  { chunk: 'index-Bx1_a9.js', line: 3, column: 6 },
]

const MESSAGE = 'x is not a function'
const HEADER = `TypeError: ${MESSAGE}`

function read(stack: string, header = HEADER, message = MESSAGE) {
  return readStack({ stack, header, message, origin: ORIGIN })
}

/** A Chrome stack: the header, then one `at` line for each entry. */
const chrome = (...lines: string[]) => [HEADER, ...lines.map((line) => `    at ${line}`)].join('\n')

describe('readStack', () => {
  it('reads the same frames from a Chrome stack and a Safari stack, columns from 0', () => {
    const fromChrome = read(chrome(`render (${INDEX}:12:41)`, `${VENDOR}:1:2049`, `async new Card (${INDEX}:3:7)`))
    const fromSafari = read([`render@${INDEX}:12:41`, `@${VENDOR}:1:2049`, `${INDEX}:3:7`].join('\n'))

    expect(fromChrome).toEqual({ frames: FRAMES, isForeign: false })
    expect(fromSafari).toEqual(fromChrome)
  })

  const ONE = [{ chunk: 'index-Bx1_a9.js', line: 2, column: 0 }]
  const GOOD = `${INDEX}:2:1`

  it.each([
    ['a column of 0', `${INDEX}:9:0`],
    ['a file outside /assets/', `${ORIGIN}/sw.js:1:1`],
    ['a file in a folder under /assets/', `${ORIGIN}/assets/deep/a.js:1:1`],
    ['the inline code of a page', `${ORIGIN}/customers/7:1:20`],
    ['a dev server source', `${ORIGIN}/assets/App.tsx?t=17:1:1`],
    ['a name starting with a dot', `${ORIGIN}/assets/.hidden.js:1:1`],
    ['a name with an escaped space', `${ORIGIN}/assets/a%20b.js:1:1`],
    ['a name of 201 characters', `${ORIGIN}/assets/${'a'.repeat(198)}.js:1:1`],
    ['a line past the integers', `${INDEX}:${'9'.repeat(30)}:1`],
    ['a file of another origin', 'https://other.example/assets/a.js:1:1'],
  ])('keeps only what fits beside %s', (_, address) => {
    const reading = read(chrome(`render (${address})`, GOOD))

    expect(reading).toEqual({ frames: ONE, isForeign: false })
  })

  it('takes a query and a hash out of the file name', () => {
    expect(read(chrome(`${INDEX}?v=abc:1&t=2#top:2:1`)).frames).toEqual(ONE)
  })

  it('keeps a name of 200 characters', () => {
    const chunk = `${'a'.repeat(197)}.js`

    expect(read(chrome(`${ORIGIN}/assets/${chunk}:1:1`)).frames).toEqual([{ chunk, line: 1, column: 0 }])
  })

  it.each([
    ['an anonymous location', '    at Array.map (<anonymous>)'],
    ['an anonymous script', '    at <anonymous>:1:1'],
    ['an eval', `    at eval (eval at run (${INDEX}:1:1), <anonymous>:3:4)`],
    ['a native call', '    at Array.forEach (native)'],
    ["Safari's native call", 'forEach@[native code]'],
    ['prose holding an address', `    see ${INDEX}:1:1`],
    ['an address with no column', `    at ${INDEX}:1`],
  ])('reads no frame from %s', (_, line) => {
    expect(read([HEADER, line].join('\n'))).toEqual({ frames: [], isForeign: false })
  })

  it('cuts to 10 frames after dropping the ones that do not fit', () => {
    const lines = Array.from({ length: 14 }, (_, index) => [`${ORIGIN}/sw.js:1:1`, `${INDEX}:${index + 1}:1`]).flat()

    const { frames } = read(chrome(...lines))

    expect(frames.map((frame) => frame.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('says a stack is foreign when it has addresses and none is from the app', () => {
    const reading = read(chrome('https://other.example/assets/a.js:1:1', 'chrome-extension://abc/content.js:2:2'))

    expect(reading).toEqual({ frames: [], isForeign: true })
  })

  it("counts the dev server's own source as the app's", () => {
    const reading = read(chrome(`${ORIGIN}/src/App.tsx?t=17:1:1`, 'https://other.example/a.js:1:1'))

    expect(reading).toEqual({ frames: [], isForeign: false })
  })

  it.each(['', 'render@[native code]', HEADER])('is not foreign with no address at all: %j', (stack) => {
    expect(read(stack)).toEqual({ frames: [], isForeign: false })
  })

  const PLANTED = `${ORIGIN}/assets/ana-perez.js`

  it.each([
    ['Chrome', `failed\n    at ${PLANTED}:1:1`, (header: string) => `${header}\n    at ${INDEX}:2:1`],
    ['Safari', `failed\n${PLANTED}:1:1`, (header: string) => `${header}\n    at ${INDEX}:2:1`],
  ])('builds no frame from a message holding a %s frame', (_, message, stack) => {
    const header = `TypeError: ${message}`

    expect(read(stack(header), header, message).frames).toEqual(ONE)
  })

  it('drops a header whose name differs from String(error)', () => {
    const message = `failed\n    at ${PLANTED}:1:1`

    const reading = read(`Error: ${message}\n    at ${INDEX}:2:1`, `Renamed: ${message}`, message)

    expect(reading.frames).toEqual(ONE)
  })

  it('drops a header that is the message alone', () => {
    const message = `${PLANTED}:1:1`

    expect(read(`${message}\n    at ${INDEX}:2:1`, `Renamed: ${message}`, message).frames).toEqual(ONE)
  })

  it('keeps the first Safari frame whole when the message is how it begins', () => {
    const reading = read(`${INDEX}:2:1`, 'Error: https', 'https')

    expect(reading.frames).toEqual(ONE)
  })
})
