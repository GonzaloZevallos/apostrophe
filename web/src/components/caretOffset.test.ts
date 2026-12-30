/** `caretOffset`: a DOM position inside the message preview, as an offset in the field's text. */

import { describe, expect, test } from 'vitest'
import { caretOffset } from './caretOffset'

/** The preview as `CatalogMessage` draws it: a button, a span, text nodes around bold ones. */
function preview(...segments: (string | { bold: string })[]) {
  const button = document.createElement('button')
  const span = button.appendChild(document.createElement('span'))
  const texts = segments.map((segment) => {
    if (typeof segment === 'string') return span.appendChild(document.createTextNode(segment))
    const strong = span.appendChild(document.createElement('strong'))
    return strong.appendChild(document.createTextNode(segment.bold))
  })
  return { button, span, texts }
}

describe('caretOffset', () => {
  test('a hit in the first segment is its own offset', () => {
    const { button, texts } = preview('Hello ', { bold: 'Honey' }, ' 1 kg')

    expect(caretOffset(button, texts[0]!, 3)).toBe(3)
  })

  test('a hit in a later segment, after a bold one, counts the segments before it', () => {
    const { button, texts } = preview('Hello ', { bold: 'Honey' }, ' 1 kg')

    expect(caretOffset(button, texts[2]!, 2)).toBe('Hello Honey 1'.length)
  })

  test('an element node takes its offset as a child index', () => {
    const { button, span } = preview('Hello ', { bold: 'Honey' }, ' 1 kg')

    expect(caretOffset(button, span, 2)).toBe('Hello Honey'.length)
  })

  test('the button itself can be the node', () => {
    const { button } = preview('Hello ', { bold: 'Honey' })

    expect([caretOffset(button, button, 0), caretOffset(button, button, 1)]).toEqual([0, 'Hello Honey'.length])
  })

  test('a node outside the preview gives 0', () => {
    const { button } = preview('Hello')
    const outside = document.createTextNode('Elsewhere')
    document.body.append(button, outside)

    expect(caretOffset(button, outside, 4)).toBe(0)
    button.remove()
    outside.remove()
  })

  test('an offset past the end is clamped, in a text node and in an element', () => {
    const { button, span, texts } = preview('Hello ', { bold: 'Honey' })

    expect(caretOffset(button, texts[0]!, 40)).toBe('Hello '.length)
    expect(caretOffset(button, span, 9)).toBe('Hello Honey'.length)
  })

  test('line breaks count as the field counts them, as one character', () => {
    const { button, texts } = preview('a\r\nb\rc\r\n', { bold: 'Honey' }, '\r\n1 kg')

    expect(caretOffset(button, texts[2]!, 3)).toBe('a\nb\nc\nHoney\n1'.length)
  })
})
