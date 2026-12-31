/**
 * The state of one `SlidingRow`'s full slide (`docs/product/sliding-row.md`, "El deslizamiento
 * entero"): the 60/55 mark, whether this touch may run the action and what its release does. It
 * never clicks or closes: it answers with the action to run, or `null`.
 *
 * Known limit: if the element under the finger is removed during a touch, its release never reaches
 * the row and runs nothing. The next touch works.
 */

/** On the row while a release would run its action. Written on the element, like `data-slid`. */
export const FULL_SLIDE_ATTRIBUTE = 'data-full-slide'

/** In percent of the row's width, measured from closed. Off lower than on, so that the mark does
 * not blink under a finger resting on the point. */
const ON_AT = 60
const OFF_BELOW = 55

export const isOnRow = (row: HTMLElement, touch: Touch) => touch.target instanceof Node && row.contains(touch.target)

export function watchFullSlide(row: HTMLElement, availableAction: () => HTMLElement | null) {
  /** Whether this touch may run the action. `null`: it cannot. A number, the lowest `scrollLeft`
   * seen in it: not yet. `-Infinity`: it has slid the row left, and nothing but its end undoes it. */
  let seen: number | null = null

  function follow() {
    if (seen !== null) seen = row.scrollLeft > seen ? -Infinity : row.scrollLeft
  }

  function refresh() {
    const point = row.hasAttribute(FULL_SLIDE_ATTRIBUTE) ? OFF_BELOW : ON_AT
    const past = row.clientWidth > 0 && row.scrollLeft * 100 >= row.clientWidth * point
    row.toggleAttribute(FULL_SLIDE_ATTRIBUTE, seen === -Infinity && past && availableAction() !== null)
  }

  function stop() {
    seen = null
    row.removeAttribute(FULL_SLIDE_ATTRIBUTE)
  }

  return {
    /** A touch is new when every finger on the row has just landed: read from the event alone,
     * since a release may never have reached the row. */
    start({ touches, changedTouches }: TouchEvent) {
      const landed = new Set([...changedTouches].map((touch) => touch.identifier))
      if (![...touches].every((touch) => !isOnRow(row, touch) || landed.has(touch.identifier))) return
      stop()
      seen = row.scrollLeft
    },
    scroll() {
      follow()
      refresh()
    },
    /** The action the release runs, once no finger is left on the row. */
    end(fingerLeft: boolean): HTMLElement | null {
      follow()
      refresh()
      if (fingerLeft) return null
      const action = row.hasAttribute(FULL_SLIDE_ATTRIBUTE) ? availableAction() : null
      stop()
      return action
    },
    cancel: stop,
  }
}
