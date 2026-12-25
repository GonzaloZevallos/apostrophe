import { expect, it } from 'vitest'
import { CATCH_ALL, OUTSIDE, SCREENS } from '../routes'
import errorReports from './errorReports.json'

/** That the marker's name, the kinds, the routes and the example are the API's own is held
 * by `tests/test_error_report_contract.py`. */
const declaresTheContract = (declaration: object) =>
  Object.keys(declaration).sort().join() === 'example,kinds,marker,routes' &&
  'marker' in declaration &&
  /^X-Apostrophe(-[A-Za-z]+)+$/.test(String(declaration.marker))

const paths: readonly string[] = [...SCREENS, ...OUTSIDE]
  .map((entry) => entry.path)
  .filter((path) => path !== CATCH_ALL)

const declaresTheRoutes = (routes: readonly string[]) =>
  new Set(routes).size === routes.length &&
  routes.length === paths.length &&
  paths.every((path) => routes.includes(path))

it('declares the marker header of an API failure and the lists of a front error report', () => {
  expect(declaresTheContract(errorReports)).toBe(true)
})

it('refuses another marker name, a key beside the four or a missing one', () => {
  const { marker, kinds, routes } = errorReports

  expect(declaresTheContract({ ...errorReports, marker: 'X-Apostrophe Api' })).toBe(false)
  expect(declaresTheContract({ ...errorReports, other: '' })).toBe(false)
  expect(declaresTheContract({ marker, kinds, routes })).toBe(false)
})

it('lists every route of the registry but the catch-all', () => {
  expect(declaresTheRoutes(errorReports.routes)).toBe(true)
})

it('refuses a list of routes that differs from the registry', () => {
  const { routes } = errorReports
  const [first = '', ...others] = routes

  expect(declaresTheRoutes(others)).toBe(false)
  expect(declaresTheRoutes([...routes, first])).toBe(false)
  expect(declaresTheRoutes([...others, CATCH_ALL])).toBe(false)
})
