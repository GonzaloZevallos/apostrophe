import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEXT_SCALE } from './textScale.mjs'

const PANTALLAS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'product', 'design-system', 'pantallas')

// The app picks its theme from `data-tema` alone, never from the system (plan,
// subtask `light-by-default`): a stray `color_scheme` entry would silently emulate
// a dark system again, and a `tema` other than `'oscuro'` names a value the app
// does not recognise.
//
// `screen` is the unique key of an entry: its PNG name, its `--only` key and its
// heading. `design` names the file `pantallas/<design>.dc.html` it is compared
// against (default: `screen`); `section` is the exact label text of one block inside
// a design file that draws several states, and that block must exist in the file.
/**
 * @param {ReadonlyArray<Readonly<Record<string, unknown>>>} screens
 * @param {string} [pantallas] the directory of the design files, injected so a test can fake it
 * @returns {void}
 */
export function assertScreens(screens, pantallas = PANTALLAS) {
  const all = new Set(screens.map((s) => s.screen))
  const seen = new Set()
  /** @type {Map<string, unknown>} */
  const foldedNames = new Map()
  for (const s of screens) {
    if ('color_scheme' in s) throw new Error(`${s.screen}: color_scheme is retired, use tema: 'oscuro'`)
    if ('tema' in s && s.tema !== 'oscuro') throw new Error(`${s.screen}: unknown tema ${JSON.stringify(s.tema)}`)
    if (isDarkTwin(s.screen) && !('tema' in s)) throw new Error(`${s.screen}: a dark twin must carry tema: 'oscuro'`)
    if (isOnboardingComputer(s.screen) && !('design' in s)) {
      throw new Error(`${s.screen}: an Onboarding computer entry must name the phone design it reuses`)
    }
    if (seen.has(s.screen)) throw new Error(`${s.screen}: screen is not unique across the file`)
    seen.add(s.screen)
    if (typeof s.screen !== 'string' || !SCREEN_NAME.test(s.screen)) {
      throw new Error(`${s.screen}: screen must match ${SCREEN_NAME.source}`)
    }
    const folded = String(s.screen).toLowerCase()
    const first = foldedNames.get(folded)
    if (first !== undefined) throw new Error(`${s.screen}: screen is equal to ${first} ignoring case`)
    foldedNames.set(folded, s.screen)
    if ('text_scale' in s && s.text_scale !== TEXT_SCALE) {
      throw new Error(`${s.screen}: text_scale must be exactly ${TEXT_SCALE}`)
    }
    if ('viewport' in s && !isViewport(s.viewport)) {
      throw new Error(`${s.screen}: viewport must be two positive integers, width and height`)
    }
    if ('design_viewport' in s && !isViewport(s.design_viewport)) {
      throw new Error(`${s.screen}: design_viewport must be two positive integers, width and height`)
    }
    if ('steps' in s) assertSteps(s)
    if ('reads' in s) assertReads(s)
    if ('needs' in s) assertNeeds(s, all, seen)
    if ('no_design' in s) assertNoDesign(s)
    if (!('no_design' in s) && ('design' in s || 'section' in s)) assertDesign(s, pantallas)
    if (isDarkTwin(s.screen) && !('no_design' in s)) assertTwinDrawing(s, pantallas)
    if ('account' in s) assertAccount(s)
    if (reachesListo(s) && !('account' in s)) {
      throw new Error(`${s.screen}: an entry that reaches ${LISTO} must name an account of its own`)
    }
  }
}

// `no_design: true` marks a row kept as a capture of the built screen only: no drawing exists for
// it, so it names none and is never compared against one.
/** @param {Readonly<Record<string, unknown>>} s */
function assertNoDesign(s) {
  if (s.no_design !== true) throw new Error(`${s.screen}: no_design must be true`)
  for (const key of ['design', 'section', 'design_viewport']) {
    if (key in s) throw new Error(`${s.screen}: no_design cannot be used with ${key}`)
  }
}

// A screen name is a file name (`docs/assets/screens/<screen>.webp`) and a URL part: letters,
// digits and hyphens, and two names that differ only in case would be one file on a
// case-insensitive disk.
const SCREEN_NAME = /^[A-Za-z0-9-]+$/

// The widest phone: the width from which the app shows the computer layout.
const COMPUTER_WIDTH = 900

// The rows that get a screen image (docs/product/screen-images.md): light theme, phone width,
// normal text size, and a route to open. File order. The one definition of the inclusion rule.
/**
 * @param {ReadonlyArray<Readonly<Record<string, unknown>>>} screens
 * @returns {Array<Readonly<Record<string, unknown>>>}
 */
export function screenImageRows(screens) {
  return screens.filter(
    (s) =>
      !('tema' in s) &&
      !('text_scale' in s) &&
      s.route !== null &&
      (!('viewport' in s) || Number(/** @type {ArrayLike<number>} */ (s.viewport)[0]) < COMPUTER_WIDTH),
  )
}

// The rows a capture of the screen images has to run: the image rows plus every row they `needs`,
// transitively (a capture runs a row over the state its `needs` row left). File order, each once,
// because the result is a filter of `screens`.
/**
 * @param {ReadonlyArray<Readonly<Record<string, unknown>>>} screens
 * @returns {Array<Readonly<Record<string, unknown>>>}
 */
export function captureSelection(screens) {
  const byName = new Map(screens.map((s) => [s.screen, s]))
  /** @type {Set<unknown>} */
  const included = new Set()
  for (const row of screenImageRows(screens)) {
    /** @type {Readonly<Record<string, unknown>> | undefined} */
    let current = row
    while (current !== undefined && !included.has(current.screen)) {
      included.add(current.screen)
      current = typeof current.needs === 'string' ? byName.get(current.needs) : undefined
    }
  }
  return screens.filter((s) => included.has(s.screen))
}

// The phone every row is captured at unless it names a `viewport`.
/** @type {readonly [number, number]} */
export const PHONE = [390, 844]

// The size of each side's browser context. The built side is `viewport ?? PHONE`, as it has always
// been. The design side is `design_viewport` when the row has one (a drawing whose own width is not
// the row's viewport), else the same size as the built side. `design_viewport` is read in three places: the
// guard above, here (the contexts' sizes), and `composeSheet` (comparisons.mjs), which asks only whether it is set.
/**
 * @param {Readonly<Record<string, unknown>>} s
 * @returns {{ design: readonly [number, number], built: readonly [number, number] }}
 */
export function viewportsOf(s) {
  const built = /** @type {readonly [number, number]} */ (s.viewport ?? PHONE)
  const design = /** @type {readonly [number, number]} */ (s.design_viewport ?? built)
  return { design, built }
}

/** @param {unknown} value */
function isViewport(value) {
  return Array.isArray(value) && value.length === 2 && value.every((n) => Number.isInteger(n) && n > 0)
}

// How many times a label stands as a line of text of its own in a design file's source:
// the text between a tag's end and the next tag, written literally (`&middot;` is not `·`).
// An early static guard only: the DOM count in comparisons.mjs decides the crop.
/**
 * @param {string} html
 * @param {string} label
 * @returns {number}
 */
export function sectionOccurrences(html, label) {
  return html.split(`>${label}<`).length - 1
}

// Every step is an object with exactly one key, from one closed list. A refusal names the
// entry and the step's index, never the step's data.
const STRING_STEPS = ['click', 'press', 'wait', 'scroll_top']
const STEP_KEYS = [...STRING_STEPS, 'fill', 'select', 'offline']

/** @param {unknown} value */
const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
/** @param {unknown} value */
const isText = (value) => typeof value === 'string' && value !== ''

/**
 * @param {unknown} value
 * @param {ReadonlyArray<string>} keys
 */
const hasExactly = (value, keys) =>
  isPlainObject(value) && Object.keys(/** @type {object} */ (value)).sort().join() === [...keys].sort().join()

/** @param {Readonly<Record<string, unknown>>} s */
function assertSteps(s) {
  if (!Array.isArray(s.steps)) throw new Error(`${s.screen}: steps must be a list`)
  s.steps.forEach((step, index) => {
    const at = `${s.screen}: step ${index}`
    if (!isPlainObject(step)) throw new Error(`${at} must be an object`)
    const keys = Object.keys(step)
    if (keys.length !== 1) throw new Error(`${at} must have exactly one key`)
    const key = /** @type {string} */ (keys[0])
    if (!STEP_KEYS.includes(key)) throw new Error(`${at} is not one of ${STEP_KEYS.join(', ')}`)
    const value = step[key]
    if (STRING_STEPS.includes(key) && !isText(value)) throw new Error(`${at} ${key} must be a non-empty string`)
    if (key === 'fill' && !(hasExactly(value, ['label', 'value']) && typeof value.label === 'string' && typeof value.value === 'string')) {
      throw new Error(`${at} fill must be exactly {label, value}, both strings`)
    }
    if (key === 'select' && !(hasExactly(value, ['label', 'index']) && typeof value.label === 'string' && Number.isInteger(value.index) && value.index >= 0)) {
      throw new Error(`${at} select must be exactly {label, index}, a string and a non-negative integer`)
    }
    if (key === 'offline' && value !== true) throw new Error(`${at} offline must be true`)
  })
}

// `reads` is the walked state's forced reads, copied into the row (registry.test.ts pins the copy
// equal to the state): each one a GET the capture answers with its status before the page opens.
// The path is written in the plain form a person writes (`^/payments/debtors$`) and anchored.
const READ_KEYS = ['path', 'status']
const READ_STATUS_MIN = 400
const READ_STATUS_MAX = 599

/** @param {Readonly<Record<string, unknown>>} s */
function assertReads(s) {
  if (!('walked_as' in s)) throw new Error(`${s.screen}: reads is only for a row with walked_as`)
  if (!Array.isArray(s.reads) || s.reads.length === 0) throw new Error(`${s.screen}: reads must be a non-empty list`)
  s.reads.forEach((read, index) => {
    const at = `${s.screen}: read ${index}`
    if (!hasExactly(read, READ_KEYS)) throw new Error(`${at} must be exactly {path, status}`)
    if (typeof read.path !== 'string') throw new Error(`${at} path must be a string`)
    try {
      new RegExp(read.path)
    } catch {
      throw new Error(`${at} path must compile as a RegExp`)
    }
    if (!read.path.startsWith('^') || !read.path.endsWith('$')) throw new Error(`${at} path must start with ^ and end with $`)
    if (!Number.isInteger(read.status) || read.status < READ_STATUS_MIN || read.status > READ_STATUS_MAX) {
      throw new Error(`${at} status must be an integer from ${READ_STATUS_MIN} to ${READ_STATUS_MAX}`)
    }
  })
}

// The stubs a row forces, as the capture applies them; a row without `reads` has none.
/**
 * @param {Readonly<Record<string, unknown>>} s
 * @returns {Array<{ path: RegExp, status: number }>}
 */
export function readStubsOf(s) {
  if (!Array.isArray(s.reads)) return []
  return s.reads.map((read) => ({ path: new RegExp(read.path), status: read.status }))
}

// The stub that answers a request, or null: GET only, fetch and xhr only, the pathname tested against
// the stub's path (the same rules as `stubReads` in web/e2e/mobile/network.ts).
/**
 * @param {ReadonlyArray<{ path: RegExp, status: number }>} stubs
 * @param {{ method: string, resourceType: string, pathname: string }} request
 * @returns {{ path: RegExp, status: number } | null}
 */
export function stubbedRead(stubs, { method, resourceType, pathname }) {
  if (method !== 'GET' || !['fetch', 'xhr'].includes(resourceType)) return null
  return stubs.find((stub) => stub.path.test(pathname)) ?? null
}

// `needs` names the earlier entry whose state this one relies on (a capture runs the whole
// file in order over one sample). `seen` holds the entries up to and including `s`, so a
// target outside it is later in the file, or `s` itself.
/**
 * @param {Readonly<Record<string, unknown>>} s
 * @param {ReadonlySet<unknown>} all
 * @param {ReadonlySet<unknown>} seen
 */
function assertNeeds(s, all, seen) {
  if (typeof s.needs !== 'string' || s.needs === '') {
    throw new Error(`${s.screen}: needs must be a non-empty string`)
  }
  if (!all.has(s.needs)) throw new Error(`${s.screen}: needs names ${s.needs}, which is not a screen of the file`)
  if (s.needs === s.screen || !seen.has(s.needs)) {
    throw new Error(`${s.screen}: needs names ${s.needs}, which is not earlier in the file`)
  }
}

// A selection (`--only`) that keeps an entry but drops the one it needs would capture it
// over the wrong state, so it is refused before any capture. `all` is the whole file.
/**
 * @param {ReadonlyArray<Readonly<Record<string, unknown>>>} selected
 * @param {ReadonlyArray<Readonly<Record<string, unknown>>>} all
 * @returns {void}
 */
export function assertSelectedNeeds(selected, all) {
  const names = new Set(selected.map((s) => s.screen))
  const known = new Set(all.map((s) => s.screen))
  for (const s of selected) {
    if (typeof s.needs !== 'string') continue
    if (!known.has(s.needs)) throw new Error(`${s.screen}: needs names ${s.needs}, which is not a screen of the file`)
    if (!names.has(s.needs)) {
      throw new Error(`${s.screen}: needs ${s.needs}, which is not in the selection`)
    }
  }
}

// `account` names one of the sample's extra businesses (`facts.accounts`, written by the
// sample app). Its ids are La Huerta's, so an account entry may only use `{email}`.
/** @param {Readonly<Record<string, unknown>>} s */
function assertAccount(s) {
  if (typeof s.account !== 'string' || s.account === '') {
    throw new Error(`${s.screen}: account must be a non-empty string`)
  }
  if (s.signed_out) throw new Error(`${s.screen}: account cannot be used with signed_out`)
  const steps = Array.isArray(s.steps) ? s.steps : []
  const templates = [
    s.route,
    ...steps.flatMap((step) => [step?.fill?.value, step?.click, step?.press, step?.wait]),
  ]
  for (const template of templates) {
    if (typeof template !== 'string') continue
    for (const [, name] of template.matchAll(/\{(\w+)\}/g)) {
      if (name !== 'email') throw new Error(`${s.screen}: an account entry can only use {email}, not {${name}}`)
    }
  }
}

// The entry that reaches the closing screen "Listo" ends its business's Onboarding for
// good (ADR-0036), so each `open` business can serve one such entry per sample run. Every
// other kind (`ended`) is read-only: it serves entries that change nothing, which several
// rows may share, and no Listo entry (ADR-0042, GH-274).
const LISTO = 'OnboardingListo'
const DEFAULT_ACCOUNT = 'La Huerta'

// The drawing a row is compared against: `design`, else its own screen name; null for a
// `no_design` row, which has none. The only reader of `design ?? screen`: every other module
// asks here (the validators below read the raw field only to check its type).
/**
 * @param {Readonly<Record<string, unknown>>} s
 * @returns {string | null}
 */
export function designOf(s) {
  if (s.no_design === true) return null
  return /** @type {string} */ (s.design ?? s.screen)
}

// The one definition of "this entry reaches Listo": the design it is compared against.
/** @param {Readonly<Record<string, unknown>>} s */
function reachesListo(s) {
  return designOf(s) === LISTO
}

// The kinds are `account_kinds` of screens.json, the one list; a test ties it to the kinds
// sample_app.py can write.
/** @type {ReadonlyArray<string>} */
const KINDS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'screens.json'), 'utf-8')).account_kinds
const OPEN = 'open'

// The sample writes each account's kind in `facts.account_kinds`. A refusal names the
// account, never its credential, and never prints the value it refused.
/**
 * @param {Readonly<Record<string, unknown>>} accounts
 * @param {unknown} kinds
 * @returns {void}
 */
export function assertAccountKinds(accounts, kinds) {
  if (!isPlainObject(kinds)) throw new Error('the sample has no account_kinds, rerun scripts/design/sample-app.sh')
  const table = /** @type {Readonly<Record<string, unknown>>} */ (kinds)
  for (const name of Object.keys(accounts)) {
    if (!(name in table)) throw new Error(`account ${name} has no kind in account_kinds`)
  }
  for (const [name, kind] of Object.entries(table)) {
    if (!(name in accounts)) throw new Error(`account_kinds names ${name}, which is not one of the sample's accounts`)
    // The text predates the two read-only kinds and an existing test pins it; the list above decides.
    if (!KINDS.includes(/** @type {string} */ (kind))) throw new Error(`account ${name} must have the kind open or ended`)
  }
}


// The two name rules of `assertScreens`, decided here and nowhere else. A dark twin is
// captured with `tema: 'oscuro'`; an Onboarding computer entry (with or without the
// `Oscuro` twin suffix) reuses the phone frame, since onboarding.md draws no computer layout.
const DARK_SUFFIX = 'Oscuro'

/** @param {unknown} name */
function isDarkTwin(name) {
  return typeof name === 'string' && name.endsWith(DARK_SUFFIX)
}

/** @param {unknown} name */
function isOnboardingComputer(name) {
  if (typeof name !== 'string') return false
  const light = name.endsWith(DARK_SUFFIX) ? name.slice(0, -DARK_SUFFIX.length) : name
  return light.startsWith('Onboarding') && light.endsWith('Compu')
}

// Checks the selected entries against the account kinds the sample wrote, before any
// capture. The messages are fixed text: they name the screens, never a credential.
/**
 * @param {ReadonlyArray<Readonly<Record<string, unknown>>>} selected
 * @param {Readonly<Record<string, 'open' | 'ended'>>} kinds
 * @returns {void}
 */
export function assertSelectedAccounts(selected, kinds) {
  for (const s of selected) {
    if (typeof s.account !== 'string') continue
    if (!Object.hasOwn(kinds, s.account)) {
      throw new Error(`${s.screen}: account is not one of the sample's accounts`)
    }
    const kind = kinds[s.account]
    if (reachesListo(s) && kind !== OPEN) {
      throw new Error(`${s.screen}: reaches ${LISTO} on ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} account, and a Listo entry needs an open one`)
    }
    if (!reachesListo(s) && kind === OPEN) {
      throw new Error(`${s.screen}: names an open account but does not reach ${LISTO}, so only an ended account can serve it`)
    }
  }
  /** @type {Map<string, unknown>} */
  const listoBy = new Map()
  for (const s of selected) {
    if (!reachesListo(s)) continue
    const owner = typeof s.account === 'string' ? s.account : DEFAULT_ACCOUNT
    const other = listoBy.get(owner)
    if (other !== undefined) {
      throw new Error(`${s.screen}: reaches ${LISTO} with the same account as ${other}, and one business reaches it once per run`)
    }
    listoBy.set(owner, s.screen)
  }
}

// A dark twin is compared against its own dark drawing when one exists: the file named
// after its screen, else its design's `…Oscuro` file (a design that is itself a dark
// drawing has none). The light file stands only when neither exists. The refusal names
// the row and nothing else.
/**
 * @param {Readonly<Record<string, unknown>>} s
 * @param {string} pantallas
 */
function assertTwinDrawing(s, pantallas) {
  const design = 'design' in s ? s.design : s.screen
  if (typeof design !== 'string') return
  const candidates = [s.screen, ...(isDarkTwin(design) ? [] : [`${design}${DARK_SUFFIX}`])]
  const own = candidates.find((name) => existsSync(join(pantallas, `${name}.dc.html`)))
  if (own !== undefined && own !== design) {
    throw new Error(`${s.screen}: a dark twin must compare its own dark drawing`)
  }
}

/**
 * @param {Readonly<Record<string, unknown>>} s
 * @param {string} pantallas
 */
function assertDesign(s, pantallas) {
  const design = 'design' in s ? s.design : s.screen
  if (typeof design !== 'string') throw new Error(`${s.screen}: design must be a string`)
  const file = join(pantallas, `${design}.dc.html`)
  if (!existsSync(file)) throw new Error(`${s.screen}: design ${design} has no pantallas/${design}.dc.html`)
  if (!('section' in s)) return
  if (typeof s.section !== 'string') throw new Error(`${s.screen}: section must be a string`)
  const occurrences = sectionOccurrences(readFileSync(file, 'utf-8'), s.section)
  if (occurrences === 0) {
    throw new Error(`${s.screen}: section ${JSON.stringify(s.section)} is not in ${design}.dc.html`)
  }
  if (occurrences > 1) {
    throw new Error(
      `${s.screen}: section ${JSON.stringify(s.section)} occurs ${occurrences} times in ${design}.dc.html, expected exactly once`,
    )
  }
}
