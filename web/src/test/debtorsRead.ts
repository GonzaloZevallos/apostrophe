/**
 * How a test fake recognises the debtors read: by pathname, never by the full URL string, so the
 * `?with_lines=true` the front asks with (and any later query) never hides it from the fake.
 */

function parsed(url: string): URL {
  return new URL(url, 'http://localhost')
}

/** True when `url` is a `GET /payments/debtors`, whatever its query string. */
export function isDebtorsRead(url: string): boolean {
  return parsed(url).pathname === '/payments/debtors'
}

/** True when `url` is the debtors read and it asks for each debtor's `still_owing` lines. */
export function debtorsReadAskedForLines(url: string): boolean {
  const read = parsed(url)
  return read.pathname === '/payments/debtors' && read.searchParams.get('with_lines') === 'true'
}

/** The `"METHOD url"` key a table-driven fake looks answers up by, with the debtors read keyed by its path alone. */
export function requestKey(method: string | undefined, url: string): string {
  return `${method ?? 'GET'} ${isDebtorsRead(url) ? '/payments/debtors' : url}`
}
