/** The `soldScreens` rule on made-up sources: one per forbidden item, and what it must leave alone. */

import { describe, expect, test } from 'vitest'
import { findSoldScreenBreaks } from './soldScreens'

const found = (content: string, path = 'screens/x.tsx') => findSoldScreenBreaks(path, content)

describe('what the rule finds', () => {
  test('an import naming formatGrams, aliased or not', () => {
    expect(found("import { formatGrams } from '../format/money'")).toEqual([
      'screens/x.tsx:1: imports formatGrams; a Sold amount is written only through SoldQuantity',
    ])
    expect(found("import { formatGrams as grams } from '../format/money'")).toHaveLength(1)
  })

  test.each(['quantity_sold_by_unit', 'product_units'])('the identifier %s, as a property or a name', (name) => {
    expect(found(`const a = period.${name}`)).toEqual([`screens/x.tsx:1: names ${name}; the screen reads the Sold only through SoldQuantity`])
    expect(found(`const ${name} = 1`)).toHaveLength(1)
  })

  test.each([
    ['a string literal', "const a = 'sold 3 kg'"],
    ['a template with no substitution', 'const a = `3 u`'],
    ['a template head', 'const a = `x g ${n}`'],
    ['a template middle', 'const a = `${n} kg ${m}`'],
    ['a template tail', 'const a = `${n} ml`'],
    ['JSX text', 'const a = <b>{n} l</b>'],
  ])('a Unit abbreviation word in %s', (_name, source) => {
    const [hit] = found(source)
    expect(hit).toMatch(/^screens\/x\.tsx:1: holds the Unit abbreviation \w+; the Unit text comes from SoldQuantity$/)
    expect(found(source)).toHaveLength(1)
  })

  test('a break names its own line', () => {
    expect(found("const a = 1\n\nconst b = 'x g'")[0]).toMatch(/^screens\/x\.tsx:3:/)
  })
})

describe('what the rule leaves alone', () => {
  test.each([
    ['a word that only contains an abbreviation', "const a = 'menu'"],
    ['a word with a dot after it', "const a = 'e.g'"],
    ['a larger word', "const a = 'grams kgs'"],
    ['a literal type', "type T = 'g'"],
    ['an import path', "import x from './g'"],
    ['a line comment', '// 3 g'],
    ['a block comment', '/* kg */'],
    ['a JSX comment', 'const a = <b>{/* kg */}</b>'],
  ])('%s', (_name, source) => {
    expect(found(source)).toEqual([])
  })
})
