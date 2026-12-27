import { expect, test } from 'vitest'
import { setJustRecorded, takeJustRecorded } from './justRecorded'

test('the entry is taken once: the second take finds nothing', () => {
  setJustRecorded({ customerId: 1, kind: 'payment', id: 5 })

  expect(takeJustRecorded()).toEqual({ customerId: 1, kind: 'payment', id: 5 })
  expect(takeJustRecorded()).toBeNull()
})
