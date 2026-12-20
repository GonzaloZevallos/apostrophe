/** `isMethodUnavailable`: the one place that recognises the method-archived refusal. */

import { expect, test } from 'vitest'
import { ApiError, NetworkError, UNKNOWN_CODE } from '../api/client'
import { isKeyAlreadyUsed, isMethodUnavailable } from './saleRefusal'

test('is true only for the payment_method.unavailable refusal', () => {
  expect(isMethodUnavailable(new ApiError(404, 'payment_method.unavailable'))).toBe(true)
})

test('is false for another refusal code, the unknown code, a network failure and a plain error', () => {
  expect(isMethodUnavailable(new ApiError(422, 'sale.payment_required'))).toBe(false)
  expect(isMethodUnavailable(new ApiError(500, UNKNOWN_CODE))).toBe(false)
  expect(isMethodUnavailable(new NetworkError())).toBe(false)
  expect(isMethodUnavailable(new Error('payment_method.unavailable'))).toBe(false)
  expect(isMethodUnavailable('payment_method.unavailable')).toBe(false)
})

test('isKeyAlreadyUsed is true only for status 409 with the already-used code', () => {
  expect(isKeyAlreadyUsed(new ApiError(409, 'sale.key_already_used'))).toBe(true)
})

test('isKeyAlreadyUsed is false for another code, another status, a network failure, a plain error and nothing', () => {
  expect(isKeyAlreadyUsed(new ApiError(409, 'other.code'))).toBe(false)
  expect(isKeyAlreadyUsed(new ApiError(409, UNKNOWN_CODE))).toBe(false)
  expect(isKeyAlreadyUsed(new ApiError(422, 'sale.key_already_used'))).toBe(false)
  expect(isKeyAlreadyUsed(new ApiError(400, 'sale.key_already_used'))).toBe(false)
  expect(isKeyAlreadyUsed(new NetworkError())).toBe(false)
  expect(isKeyAlreadyUsed(new Error('sale.key_already_used'))).toBe(false)
  expect(isKeyAlreadyUsed('sale.key_already_used')).toBe(false)
  expect(isKeyAlreadyUsed(undefined)).toBe(false)
})
