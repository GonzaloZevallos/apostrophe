/**
 * The layout check's in-page kit (`window.__layout`): the one place that decides what is visible,
 * skipped, covered or clipped. `newCell` installs it after the toolkit; it is serialised, so no closures.
 *
 * Top layer: the last modal in document order, or the whole page. `collectChrome.ts` is looser (inside
 * any open modal) and stays so, so existing offender entries do not move. Candidates are stricter than a
 * plain `checkVisibility()`: a hidden modal would cover the page and silence everything.
 *
 * Limits: a bare control in a Sheet's `aside`, outside the dialog body, is not seen; `showModal()` paint
 * order is not followed; pinned (fixed, sticky) bars are not separate layers (the overlap rule's part
 * extends the kit); `controls()` repeats TAPPABLE of `collectGeometry.ts` and has no fieldset; elements
 * and modals without a box are neither shown nor candidates; `will-change` and `container-type` do not
 * count as holding fixed elements; `clip`, `clip-path`, `overflow-clip-margin` and the containment that
 * `content-visibility` implies are not read; text boxes take no opacity and omit input values, placeholders, typed textarea content, a select's label
 * and ::before/::after, and the direct text of a visible `display: contents` wrapper in a hidden box.
 */

import type { PhoneToolkit } from '../toolkit.js'

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface TextBox {
  /** The text node's parent. */
  element: Element
  rect: Box
  /** What of `rect` no ancestor cuts away; `null` when nothing is left. */
  clipped: Box | null
}

export interface LayoutKit {
  /** Visible, not inert or aria-hidden, not under a modal and opaque enough; blind to clipping. */
  shown: (element: Element) => boolean
  controls: () => Element[]
  textBoxes: () => TextBox[]
  /** The top modal or the whole page when it contains `element`, `null` when `element` is covered. */
  layer: (element: Element) => Element | null
  /** Where the clipping ancestors let `element` paint; unbounded on an axis nothing clips. */
  clipBox: (element: Element) => Box
}

declare global {
  interface Window {
    __layout?: LayoutKit
  }
}

export function installLayoutKit(): void {
  const FAINT = 0.05
  const MODALS = 'dialog:modal, [role=dialog][aria-modal="true"], [role=alertdialog][aria-modal="true"]'
  const CONTROLS = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=link], [role=tab], summary'

  const phone = (): PhoneToolkit => {
    if (window.__phone === undefined) throw new Error('the phone toolkit is not installed in this page')
    return window.__phone
  }
  const hasBox = (element: Element): boolean => getComputedStyle(element).display !== 'contents'
  const muted = (element: Element): boolean => element.closest('[inert], [aria-hidden="true"]') !== null
  const opacity = (element: Element): number => {
    let product = 1
    for (let at: Element | null = element; at !== null; at = at.parentElement) {
      if (hasBox(at)) product *= Number(getComputedStyle(at).opacity)
    }
    return product
  }

  const layer = (element: Element): Element | null => {
    const top = Array.from(document.querySelectorAll(MODALS))
      .filter((modal) => modal.checkVisibility({ checkVisibilityCSS: true }) && !muted(modal) && opacity(modal) > FAINT)
      .at(-1)
    if (top === undefined) return document.documentElement
    return top.contains(element) ? top : null
  }

  const shown = (element: Element): boolean =>
    phone().visible(element) && !muted(element) && layer(element) !== null && opacity(element) > FAINT

  /** Whether fixed (and absolute) descendants are laid out, and so clipped, inside this element. */
  const holdsFixed = (style: CSSStyleDeclaration): boolean =>
    [style.transform, style.translate, style.scale, style.rotate, style.perspective, style.filter, style.backdropFilter]
      .some((value) => value !== 'none') || /paint|layout|strict|content/.test(style.contain)

  /** Cuts `box` to the padding box of `element`, on each axis it clips. */
  const cut = (box: Box, element: Element): void => {
    const style = getComputedStyle(element)
    if (element === document.body || element === document.documentElement || style.display === 'inline') return
    const rect = element.getBoundingClientRect()
    const paint = /paint|strict|content/.test(style.contain)
    if (paint || style.overflowX !== 'visible') {
      box.left = Math.max(box.left, rect.left + parseFloat(style.borderLeftWidth))
      box.right = Math.min(box.right, rect.right - parseFloat(style.borderRightWidth))
    }
    if (paint || style.overflowY !== 'visible') {
      box.top = Math.max(box.top, rect.top + parseFloat(style.borderTopWidth))
      box.bottom = Math.min(box.bottom, rect.bottom - parseFloat(style.borderBottomWidth))
    }
  }

  const clipBox = (element: Element): Box => {
    const box: Box = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }
    let position = hasBox(element) ? getComputedStyle(element).position : 'static'
    for (let at = element.parentElement; at !== null; at = at.parentElement) {
      if (!hasBox(at)) continue
      const style = getComputedStyle(at)
      const holds = holdsFixed(style)
      if (position === 'fixed' && !holds) continue
      if (position === 'absolute' && style.position === 'static' && !holds) continue
      cut(box, at)
      position = style.position
    }
    return box
  }

  const textBoxes = (): TextBox[] => {
    const found: TextBox[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const element = node.parentElement
      if (element === null || phone().squash(node.textContent) === '') continue
      if (element.closest('textarea, select, script, style') !== null) continue
      let boxed: Element = element
      while (!hasBox(boxed) && boxed.parentElement !== null) boxed = boxed.parentElement
      if (!phone().visible(boxed) || getComputedStyle(element).visibility !== 'visible') continue
      if (muted(element) || layer(element) === null) continue
      const clip = clipBox(boxed)
      cut(clip, boxed)
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const { left, top, right, bottom, width, height } of Array.from(range.getClientRects())) {
        if (width <= 0 || height <= 0) continue
        const part = {
          left: Math.max(left, clip.left),
          top: Math.max(top, clip.top),
          right: Math.min(right, clip.right),
          bottom: Math.min(bottom, clip.bottom),
        }
        const clipped = part.right > part.left && part.bottom > part.top ? part : null
        found.push({ element, rect: { left, top, right, bottom }, clipped })
      }
    }
    return found
  }

  window.__layout = {
    shown,
    layer,
    clipBox,
    textBoxes,
    controls: () => Array.from(document.querySelectorAll(CONTROLS)).filter(shown),
  }
}
