/**
 * How a test fake recognises the debtors read. The front may ask `/payments/debtors` with a query
 * string (`?with_lines=true`), so a fake matches the read by its pathname, never by the whole URL.
 * `DEBTORS_PATH` is the one place the literal lives for tests that key a table by `GET <path>`.
 */

export const DEBTORS_PATH = '/payments/debtors'

function pathnameOf(url: string): string {
  return new URL(url, 'http://t').pathname
}

/** True when `url` is the debtors read, whatever its query string. */
export function isDebtorsRead(url: string): boolean {
  return pathnameOf(url) === DEBTORS_PATH
}

/** `url` with the debtors read's query stripped, any other URL untouched: the key for a table fake. */
export function withoutDebtorsQuery(url: string): string {
  return isDebtorsRead(url) ? DEBTORS_PATH : url
}

/** True when `url` is the debtors read and it asks for each debtor's `still_owing` lines. */
export function debtorsReadAskedForLines(url: string): boolean {
  const read = new URL(url, 'http://t')
  return read.pathname === DEBTORS_PATH && read.searchParams.get('with_lines') === 'true'
}
