import { expect, it } from 'vitest'
import errorReports from './errorReports.json'

/** An HTTP header name of the app's own; the API's side is `tests/test_error_report_contract.py`. */
const isMarkerHeader = (name: string) => /^X-Apostrophe(-[A-Za-z]+)+$/.test(name)

it('names the marker header of an API failure', () => {
  expect(isMarkerHeader(errorReports.marker)).toBe(true)
})

it('refuses a name that is not a header of the app', () => {
  expect(isMarkerHeader('')).toBe(false)
  expect(isMarkerHeader('X-Apostrophe Api')).toBe(false)
})
