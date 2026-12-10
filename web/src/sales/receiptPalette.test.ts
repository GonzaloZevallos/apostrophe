import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { RECEIPT_ROLE_TOKEN, receiptPalette } from './receiptPalette'

const LIGHT_START = ':root {'
const DARK_START = ":root[data-tema='oscuro'] {"

/** The `--token: #rrggbb;` literals of the light `:root` block only, never the dark one. */
function lightTokens(css: string): Record<string, string> {
  const start = css.indexOf(LIGHT_START)
  const end = css.indexOf(DARK_START)
  if (start === -1 || end === -1 || end < start) throw new Error('tokens.css has no light :root block before the dark one')
  const tokens: Record<string, string> = {}
  for (const match of css.slice(start, end).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens[match[1]!] = match[2]!.toLowerCase()
  }
  return tokens
}

/** What differs between the palette and the light tokens: one line per wrong or missing value. */
function mismatches(css: string): string[] {
  const light = lightTokens(css)
  return Object.entries(receiptPalette).flatMap(([token, value]) =>
    light[token] === value.toLowerCase() ? [] : [`--${token}: palette ${value}, tokens.css ${light[token] ?? 'missing'}`],
  )
}

const TOKENS_CSS = readFileSync(resolve(__dirname, '../styles/tokens.css'), 'utf8')

describe('receiptPalette against the light tokens', () => {
  test('every value equals its token in the light :root block of tokens.css', () => {
    expect(mismatches(TOKENS_CSS)).toEqual([])
  })

  test('the palette holds the background, text, muted, accent, debt and line tokens', () => {
    expect(Object.keys(receiptPalette).sort()).toEqual(['acento', 'deuda', 'linea', 'superficie', 'tinta', 'tinta2'])
  })

  test('each colour role names a palette token', () => {
    expect(RECEIPT_ROLE_TOKEN).toEqual({ text: 'tinta', muted: 'tinta2', accent: 'acento', debt: 'deuda' })
    for (const token of Object.values(RECEIPT_ROLE_TOKEN)) expect(receiptPalette).toHaveProperty(token)
  })
})

describe('the guard reader', () => {
  test('a light value changed makes it fail, naming the token', () => {
    const changed = TOKENS_CSS.replace('--acento: #1e6b47;', '--acento: #1e6b48;')
    expect(changed).not.toBe(TOKENS_CSS)
    expect(mismatches(changed)).toEqual(['--acento: palette #1e6b47, tokens.css #1e6b48'])
  })

  test('a token missing from the light block makes it fail', () => {
    const missing = TOKENS_CSS.replace('--linea: #dce3de;', '')
    expect(mismatches(missing)).toEqual(['--linea: palette #dce3de, tokens.css missing'])
  })

  test('a change only in the dark block does not', () => {
    const changed = TOKENS_CSS.replace('--tinta: #e7eee9;', '--tinta: #000000;')
    expect(changed).not.toBe(TOKENS_CSS)
    expect(mismatches(changed)).toEqual([])
  })

  test('a file without the light block is refused', () => {
    expect(() => mismatches('body { color: red }')).toThrow('tokens.css has no light :root block before the dark one')
  })
})
