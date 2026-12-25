import { expect, it } from 'vitest'
import errorReports from './errorReports.json'

/** That the name is the API's own is held by `tests/test_error_report_contract.py`. */
const declaresTheMarker = (declaration: object) => {
  const [first, ...others] = Object.entries(declaration)
  return others.length === 0 && /^marker,X-Apostrophe(-[A-Za-z]+)+$/.test(String(first))
}

it('declares the marker header of an API failure and nothing else', () => {
  expect(declaresTheMarker(errorReports)).toBe(true)
})

it('refuses another name or anything beside the marker', () => {
  expect(declaresTheMarker({ marker: 'X-Apostrophe Api' })).toBe(false)
  expect(declaresTheMarker({ marker: 'X-Apostrophe-Api', other: '' })).toBe(false)
})
