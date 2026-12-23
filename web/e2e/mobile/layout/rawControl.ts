/**
 * `raw-control`: a control still drawn as the browser draws it (a grooved fieldset, a textarea with
 * no padding, a search field with the native clear button). What is shown is the kit's to decide.
 *
 * The clear button is judged from `document.styleSheets`: probed in Chromium,
 * `getComputedStyle(input, '::-webkit-search-cancel-button')` echoes the input's own style whatever
 * the reset, while `cssRules` does expose the rule. Whether a media query applies is asked of the CSS
 * engine through a sheet adopted for that one read: `src/routes.test.ts` keeps the script query to
 * the modules that pick a layout or a theme.
 *
 * Limits: a bare textarea with Chromium's own 2px padding is not reported; the cascade is not resolved,
 * so a later `appearance: auto` goes unseen; `adoptedStyleSheets` are not read; a disabled or readonly
 * search field without a reset is reported on purpose (that Chromium hides its button is not verified).
 */

import { nameTargets, type RawTarget } from '../../../src/mobile-standard/targets.ts'
import type { Collector } from '../collect.js'

function probeRawControls(): RawTarget[] {
  const phone = window.__phone
  const kit = window.__layout
  if (phone === undefined || kit === undefined) throw new Error('the layout kit is not installed in this page')

  const CANCEL = '::-webkit-search-cancel-button'
  const SIDES = ['top', 'right', 'bottom', 'left']
  /** A cancel-button reset: `test` is what a field must match, `null` when that cannot be asked. */
  const resets: { selector: string; test: string | null; evaluable: boolean }[] = []

  const split = (list: string): string[] => {
    const parts: string[] = []
    let depth = 0
    let quote = ''
    let start = 0
    for (let i = 0; i < list.length; i += 1) {
      const char = list.charAt(i)
      if (char === '\\') i += 1
      else if (quote !== '') quote = char === quote ? '' : quote
      else if (char === '"' || char === "'") quote = char
      else if (char === '(' || char === '[') depth += 1
      else if (char === ')' || char === ']') depth -= 1
      else if (char === ',' && depth === 0) {
        parts.push(list.slice(start, i))
        start = i + 1
      }
    }
    return [...parts, list.slice(start)]
  }

  const note = (style: CSSStyleDeclaration, selectors: string, evaluable: boolean, nested: boolean): void => {
    if (style.getPropertyValue('appearance') !== 'none' && style.getPropertyValue('display') !== 'none') return
    for (const part of split(selectors).filter((part) => part.endsWith(CANCEL))) {
      // Before any trimming: a space left at the end is a descendant combinator.
      const rest = part.slice(0, -CANCEL.length)
      const test = rest === '' || /[\s>+~]$/.test(rest) ? `${rest}*` : rest
      // Nor can one relative to a scope be asked of the field, where `:scope` is the field itself.
      const blind = nested || /:scope|&/.test(rest)
      resets.push({ selector: part.trim(), test: blind ? null : test, evaluable: evaluable && !blind })
    }
  }

  /** Whether `query` applies now; an empty one always does. */
  const applies = (query: string): boolean => {
    const probe = new CSSStyleSheet()
    probe.replaceSync(`@media ${query || 'all'} { :root { --layout-applies: yes !important } }`)
    // A copy: the property is a live list, which the next line would change under us.
    const adopted = [...document.adoptedStyleSheets]
    document.adoptedStyleSheets = [...adopted, probe]
    const answer = getComputedStyle(document.documentElement).getPropertyValue('--layout-applies')
    document.adoptedStyleSheets = adopted
    return answer.trim() === 'yes'
  }

  /** `owner` is the enclosing style rule's selector list, `''` outside one. */
  function walk(list: CSSRuleList, evaluable: boolean, owner: string): void {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSStyleRule) {
        note(rule.style, rule.selectorText, evaluable && owner === '', owner !== '')
        walk(rule.cssRules, false, rule.selectorText)
      } else if (rule instanceof CSSImportRule) {
        const plain = rule.media.mediaText === '' && rule.supportsText === null
        walk(rulesOf(rule.styleSheet), evaluable && plain, '')
      } else if (rule instanceof CSSMediaRule) {
        if (applies(rule.media.mediaText)) walk(rule.cssRules, evaluable, owner)
      } else if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) {
        walk(rule.cssRules, evaluable && rule instanceof CSSLayerBlockRule, owner)
      } else if ('style' in rule && rule.style instanceof CSSStyleDeclaration) {
        // Declarations after a nested rule have no selector of their own.
        note(rule.style, owner, false, true)
      }
    }
  }

  /** A sheet's rules; one the page may not read, or importing one, throws whether or not it applies. */
  function rulesOf(sheet: CSSStyleSheet | null): CSSRuleList {
    let list: CSSRuleList
    try {
      if (sheet === null) throw new Error('not loaded')
      list = sheet.cssRules
    } catch (cause) {
      throw new Error('raw-control: cannot read a stylesheet', { cause })
    }
    for (const rule of Array.from(list)) if (rule instanceof CSSImportRule) rulesOf(rule.styleSheet)
    return list
  }

  for (const sheet of Array.from(document.styleSheets)) {
    const rules = rulesOf(sheet)
    if (!sheet.disabled && applies(sheet.media.mediaText)) walk(rules, true, '')
  }

  const restyled = (field: Element): boolean => {
    const reaches = (test: string | null): boolean => test === null || field.matches(test)
    if (resets.some((reset) => reset.evaluable && reaches(reset.test))) return true
    const blind = resets.find((reset) => !reset.evaluable && reaches(reset.test))
    if (blind !== undefined) {
      throw new Error(`raw-control: cannot tell whether "${blind.selector}" restyles a search field's clear button`)
    }
    return false
  }

  const isRaw = (element: Element): boolean => {
    const style = getComputedStyle(element)
    const px = (property: string): number => parseFloat(style.getPropertyValue(property))
    if (element instanceof HTMLFieldSetElement) {
      return SIDES.some((side) => style.getPropertyValue(`border-${side}-style`) === 'groove' && px(`border-${side}-width`) > 0)
    }
    if (element instanceof HTMLTextAreaElement) return SIDES.every((side) => px(`padding-${side}`) === 0)
    return !restyled(element)
  }

  return Array.from(document.querySelectorAll('fieldset, textarea, input[type=search]'))
    .filter((element) => kit.shown(element) && isRaw(element))
    .map((element) => phone.raw(element))
}

export const RAW_CONTROL: Collector = {
  name: 'raw-control',
  phase: 'loaded',
  run: async (page, cell) => {
    const found = await page.evaluate(probeRawControls)
    return nameTargets(found.map((raw) => ({ rule: 'raw-control', raw })), cell)
  },
}
