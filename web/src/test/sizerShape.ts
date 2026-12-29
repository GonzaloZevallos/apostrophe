/**
 * The element tree of a drawn form, for a test that holds a text sizer to the message it measures:
 * each element's tag and classes, never its words. `text-sizer` is left out, being what makes a copy a
 * sizer; any other difference in tags or classes can change the height the sizer measures.
 */

export interface Shape {
  tag: string
  classes: string[]
  children: Shape[]
}

export function shapeOf(element: Element): Shape {
  return {
    tag: element.tagName.toLowerCase(),
    classes: [...element.classList].filter((name) => name !== 'text-sizer').sort(),
    children: [...element.children].map(shapeOf),
  }
}
