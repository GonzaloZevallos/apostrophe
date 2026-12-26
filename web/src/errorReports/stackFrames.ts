/**
 * Reads the frames of a browser's stack text, as a Front report carries them: only a file the
 * build wrote under `/assets/` on the app's own origin, with a 0-based column. Pure: no globals.
 * The limits are `app/error_records/domain/front_report.py`'s, which refuses the whole report
 * for one bad frame.
 */

export interface Frame {
  chunk: string
  line: number
  column: number
}

export interface StackText {
  stack: string
  /** `String(error)`. */
  header: string
  message: string
  /** The app's origin. */
  origin: string
}

export interface StackReading {
  frames: Frame[]
  /** The stack has frames with an address, and none is the app's own. */
  isForeign: boolean
}

const MAX_FRAMES = 10
const MAX_CHUNK = 200

const ADDRESS = String.raw`([a-z][\w+.-]*:\/\/[^\s()]+):(\d+):(\d+)`

/** The line shapes: Chrome `at fn (url:l:c)` and `at url:l:c`, Safari `fn@url:l:c`, `@url:l:c`
 * and a bare `url:l:c`. Each captures the address, the line and the column. */
const SHAPES = [
  new RegExp(String.raw`^\s*at [^()]* \(${ADDRESS}\)$`, 'i'),
  new RegExp(String.raw`^\s*at (?:async |new )?${ADDRESS}$`, 'i'),
  new RegExp(String.raw`^(?:.*?@)??${ADDRESS}$`, 'i'),
]

interface Located {
  url: URL
  line: number
  column: number
}

function locate(text: string): Located | undefined {
  const match = SHAPES.map((shape) => shape.exec(text)).find((found) => found !== null)
  if (match === undefined) return undefined
  const [, address = '', line, column] = match
  try {
    return { url: new URL(address), line: Number(line), column: Number(column) }
  } catch {
    // Exempt: a line whose address cannot be parsed is not a frame.
    return undefined
  }
}

/** The stack without the error's message, which Chrome writes first and which may hold lines
 * shaped like frames. Chrome writes it when the error is built, so its name may not be the one
 * `String(error)` gives. Safari writes no header, and nothing is taken from it. */
function withoutHeader({ stack, header, message }: StackText): string {
  if (header !== '' && stack.startsWith(header)) return stack.slice(header.length)
  if (message === '') return stack
  const name = /^[^\n:]*: /.exec(stack)?.[0] ?? ''
  const start = [name.length, 0].find((at) => {
    const end = at + message.length
    return stack.startsWith(message, at) && (end === stack.length || stack[end] === '\n')
  })
  return start === undefined ? stack : stack.slice(start + message.length)
}

/** The frame the report carries for `located`, when it fits the endpoint's shape. */
function fitting({ url, line, column }: Located, origin: string): Frame | undefined {
  if (url.origin !== origin) return undefined
  const chunk = /^\/assets\/([A-Za-z0-9_-][A-Za-z0-9_.-]*\.js)$/.exec(url.pathname)?.[1]
  if (chunk === undefined || chunk.length > MAX_CHUNK) return undefined
  if (!Number.isSafeInteger(line) || !Number.isSafeInteger(column) || column < 1) return undefined
  return { chunk, line, column: column - 1 }
}

export function readStack(text: StackText): StackReading {
  const located = withoutHeader(text)
    .split('\n')
    .flatMap((line) => locate(line) ?? [])
  return {
    frames: located.flatMap((found) => fitting(found, text.origin) ?? []).slice(0, MAX_FRAMES),
    isForeign: located.length > 0 && located.every(({ url }) => url.origin !== text.origin),
  }
}
