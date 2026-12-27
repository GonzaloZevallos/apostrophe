/** A full document load of the current address, alone in its module so that tests can mock it:
 * jsdom cannot reload. */
export function reloadPage(): void {
  window.location.reload()
}
