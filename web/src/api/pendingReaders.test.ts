/** The pending-list readers: the gate on one quantity. */

import { describe, expect, test } from 'vitest'
import { assertPendingReadable } from './pendingReaders'

const UNREADABLE = 'pending quantity is not a readable quantity'

describe('assertPendingReadable', () => {
  test.each([0, 0.01, 2.5, 1234567.89])('accepts %s', (n) => {
    expect(() => assertPendingReadable(n)).not.toThrow()
  })

  test('refuses with a plain Error that carries no data', () => {
    let caught: unknown
    try {
      assertPendingReadable(-1)
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(Error)
    expect(Object.getPrototypeOf(caught)).toBe(Error.prototype)
    expect(caught).toHaveProperty('message', UNREADABLE)
    expect(caught).not.toHaveProperty('cause')
  })
})
