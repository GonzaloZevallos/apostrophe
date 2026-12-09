import { describe, expect, test } from 'vitest'
import { whatsappLink } from './whatsappLink.ts'

describe('whatsappLink', () => {
  test('keeps the text intact through decodeURIComponent', () => {
    const text = 'a&b #1 ? 2+3\nline two · done'
    const link = whatsappLink('+598 99 123 456', text)
    expect(link).not.toBeNull()
    const query = (link ?? '').split('?text=')[1] ?? ''
    expect(decodeURIComponent(query)).toBe(text)
    expect(query).not.toMatch(/[&#?+\n]/)
  })

  test('keeps only the digits of the phone', () => {
    expect(whatsappLink('+598 99-123-456', 'hi')).toBe('https://wa.me/59899123456?text=hi')
  })

  test.each([null, '', '   ', '+ - ()'])('gives null for the phone %j', (phone) => {
    expect(whatsappLink(phone, 'hi')).toBeNull()
  })
})
