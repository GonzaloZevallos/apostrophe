import { describe, expect, test } from 'vitest'
import { newSaveKey } from './saveKey'

describe('newSaveKey', () => {
  test('is a non-empty string, and two calls differ', () => {
    const first = newSaveKey()
    expect(first).not.toBe('')
    expect(typeof first).toBe('string')
    expect(newSaveKey()).not.toBe(first)
  })
})
