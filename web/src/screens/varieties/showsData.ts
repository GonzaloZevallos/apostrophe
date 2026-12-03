/** Whether the Products phone body may draw its summary, rows and empty state: ready data, no failure. */

import type { ProductsView } from './ProductsBody'

export function showsData(view: ProductsView): boolean {
  return view.failure === null && view.ready
}

/** The view as a layout that draws Publish catalog sees it: not ready until the readiness read has settled. */
export function publishGated(view: ProductsView): ProductsView {
  return { ...view, ready: view.ready && view.publish.settled }
}
