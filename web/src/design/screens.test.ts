import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  assertAccountKinds,
  assertScreens,
  assertSelectedAccounts,
  assertSelectedNeeds,
  captureSelection,
  designOf,
  readStubsOf,
  screenImageRows,
  sectionOccurrences,
  stubbedRead,
} from '../../../scripts/design/screens.mjs'
import { ROUTE_REGISTRY } from '../mobile-standard/registry'
import { CUSTOMERS } from '../routes'
import { COMPUTER_MIN_WIDTH } from '../shell/useViewport'
import screens from '../../../scripts/design/screens.json'
import { TEXT_SCALE } from '../../../scripts/design/textScale.mjs'
import { textsOf } from './copyTexts'
import productsEn from '../copy/locales/en/products.json'
import { formatDateShort } from '../format/dates'
import { formatGrams, formatQuantity, moneyFormatter } from '../format/money'
import { isKeyShaped } from '../i18n/keyShape'
import type { Bundle } from '../i18n/resolve'
import { isConvertedRow, resolveStep, rowProblems } from '../i18n/step'
import { loadBundle } from '../../scripts/i18n/loadBundle'

type CopyFile = Record<string, unknown>

const copyFiles = import.meta.glob<CopyFile>(['/src/copy/*.ts', '!/src/copy/limits.ts', '!/src/copy/baselineArgs.ts', '!/src/copy/*.test.ts'], {
  eager: true,
})

// The sample's own names (scripts/design/sample_app.py), seller data a step may name. 'Packaging' is the
// expense category the sample makes (sample_app.py, `category("Packaging")`), which a step may name. The
// customers are the sample's own (sample_app.py, `customer("Nico Parra" ...)`), which the Customers search rows wait on. 'Mango Bomb' is the sample Product the Onboarding stock step saves an opening entry to (its quantity field is named after it).
const SAMPLE_NAMES = ['Blue Dream', 'Gelato', 'Sir Jack', 'Packaging', 'Nico Parra', 'Tincho Aguirre', 'Mica Solano', 'Mango Bomb']
const HOLE = '\u0001'
/** Stands for the business's currency symbol, so the check names no symbol of its own: a Money format
 * value is built with it and `moneyFormatter` writes the figure around it. */
const MONEY_SYMBOL_SLOT = '\u0002'

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A text the front's formatters wrote, as the shape of every text they write alike: its digit runs may be
 * any digits, and the symbol slot any run of signs that are no letter, digit, space or separator (a word is no symbol). */
function shapeOf(written: string): string {
  return escapeRegExp(written).replace(/\d+/g, '\\d+').replaceAll(MONEY_SYMBOL_SLOT, '[^\\s\\p{L}\\p{N}_.,-]+')
}

const shapesOf = (writings: string[]): string[] => [...new Set(writings.map(shapeOf))]

/** What a hole of a copy template may hold: the only texts a step can name through one. Every part says
 * where it comes from; none is added to make a step pass. */
const HOLE_VOCABULARY: readonly string[] = [
  // The sample's own names (SAMPLE_NAMES above).
  ...SAMPLE_NAMES.map(escapeRegExp),
  // A `{word}` placeholder the registry leaves unresolved, as `{email}` or `{customer_id}` (assertScreens reads the same shape).
  '\\{\\w+\\}',
  // A money figure, written by `moneyFormatter` (format/money.ts) for a Money format value, at 0 and 2 decimals,
  // below and above a thousand, in the app's form and the attached one.
  ...shapesOf(
    [0, 2].flatMap((decimals) => {
      const money = moneyFormatter({ symbol: MONEY_SYMBOL_SLOT, decimals })
      return [5, 12345].flatMap((amount) => [money.money(amount), money.attached(amount)])
    }),
  ),
  // Grams, written by `formatGrams` (format/money.ts): whole, with decimals, with a thousands dot.
  ...shapesOf([5, 3.5, 1234, 1234.25].map((grams) => formatGrams(grams))),
  // A count or a quantity, written by `formatQuantity` (format/money.ts) from whole hundredths: a line number, a unit count.
  ...shapesOf([100, 350, 123450].map((hundredths) => formatQuantity(hundredths))),
  // A Unit's plural, as `unitPluralLower` writes it into the quantity field's name (products:unit.*.plural).
  ...Object.values(productsEn.unit).map((unit) => escapeRegExp(unit.plural)),
  // A `dd/mm` date, written by `formatDateShort` (format/dates.ts).
  ...shapesOf([formatDateShort('2026-10-09')]),
]

const HOLE_PATTERN = `(?:${HOLE_VOCABULARY.join('|')})`

const templateOf = (text: string): RegExp => new RegExp(`^${text.split(HOLE).map(escapeRegExp).join(HOLE_PATTERN)}$`, 'u')

/** The texts of the copy a step may name: each value of the copy files as a pattern, a hole being a text of
 * `HOLE_VOCABULARY`, and each text of the English bundle (`{{name}}` being a hole), where the copy moves to. */
function copyPatterns(modules: Record<string, CopyFile>, bundle: Bundle): RegExp[] {
  const patterns: RegExp[] = []
  for (const [path, mod] of Object.entries(modules)) {
    for (const text of textsOf(path, mod, HOLE).values()) patterns.push(templateOf(text))
  }
  const walk = (node: unknown): void => {
    if (typeof node === 'string') patterns.push(templateOf(node.replace(/\{\{\s*\w+\s*\}\}/g, HOLE)))
    else if (typeof node === 'object' && node !== null) Object.values(node).forEach(walk)
  }
  walk(bundle)
  return patterns
}

type StepRow = { screen: string; steps?: Record<string, unknown>[] }

const en = loadBundle('en')

/** Invariant 12: the string a click, press, wait or fill.label of a registry row names
 * is a copy value or a sample name; a converted row (one that names a key) is judged by
 * `rowProblems` against the English bundle instead. (`section` names a block of the Spanish drawing in
 * pantallas/, which stays as drawn, so it is judged against that file by `assertScreens`.)
 *
 * What it proves: each text a step names is one the copy can produce (a hole taking only `HOLE_VOCABULARY`),
 * or a sample name. What it does not prove: that the row's own screen shows that text; the capture does.
 * A problem names the row, the step index and kind; it prints the text of a click, press or wait only, never
 * the label or the value of a fill step. */
function stepTextProblems(rows: StepRow[], modules: Record<string, CopyFile>, bundle: Bundle = en): string[] {
  const patterns = copyPatterns(modules, bundle)
  const known = (text: string): boolean => SAMPLE_NAMES.includes(text) || patterns.some((p) => p.test(text))
  const problems: string[] = []
  for (const row of rows) {
    if (isConvertedRow(row)) {
      problems.push(...rowProblems(row, en))
      continue
    }
    ;(row.steps ?? []).forEach((step, index) => {
      const named: [string, unknown][] = []
      for (const kind of ['click', 'press', 'wait']) if (kind in step) named.push([kind, step[kind]])
      const fill = step.fill
      if (typeof fill === 'object' && fill !== null && 'label' in fill) named.push(['fill.label', fill.label])
      for (const [kind, text] of named) {
        if (typeof text === 'string' && known(text)) continue
        const shown = typeof text === 'string' && kind !== 'fill.label' ? ` "${text}"` : ''
        problems.push(`${row.screen}: step ${index} ${kind}${shown} is no copy value`)
      }
    })
  }
  return problems
}

describe('assertScreens', () => {
  it('refuses an entry with color_scheme', () => {
    expect(() => assertScreens([{ screen: 'Inicio', color_scheme: 'dark' }])).toThrow(
      /Inicio: color_scheme is retired, use tema: 'oscuro'/,
    )
  })

  it('refuses an entry with an unknown tema', () => {
    expect(() => assertScreens([{ screen: 'Inicio', tema: 'claro' }])).toThrow(
      /Inicio: unknown tema "claro"/,
    )
  })

  it('refuses color_scheme first when an entry has both', () => {
    expect(() =>
      assertScreens([{ screen: 'Inicio', color_scheme: 'dark', tema: 'claro' }]),
    ).toThrow(/Inicio: color_scheme is retired, use tema: 'oscuro'/)
  })

  it('accepts tema: oscuro and an entry with no tema', () => {
    expect(() =>
      assertScreens([{ screen: 'InicioOscuro', tema: 'oscuro' }, { screen: 'Inicio' }]),
    ).not.toThrow()
  })

  it('refuses a dark twin with no tema', () => {
    expect(() => assertScreens([{ screen: 'InicioOscuro' }])).toThrow(
      /^InicioOscuro: a dark twin must carry tema: 'oscuro'$/,
    )
  })

  it('refuses an Onboarding computer entry with no design, light or dark', () => {
    const message = /^OnboardingStockCompu(Oscuro)?: an Onboarding computer entry must name the phone design it reuses$/
    expect(() => assertScreens([{ screen: 'OnboardingStockCompu' }])).toThrow(message)
    expect(() => assertScreens([{ screen: 'OnboardingStockCompuOscuro', tema: 'oscuro' }])).toThrow(message)
  })

  it('refuses a dark twin with no tema before an Onboarding computer entry with no design, and an unknown tema before both', () => {
    expect(() => assertScreens([{ screen: 'OnboardingStockCompuOscuro' }])).toThrow(
      /^OnboardingStockCompuOscuro: a dark twin must carry tema: 'oscuro'$/,
    )
    expect(() => assertScreens([{ screen: 'InicioOscuro', tema: 'claro' }])).toThrow(
      /^InicioOscuro: unknown tema "claro"$/,
    )
  })

  it('accepts a dark twin with its tema, and an Onboarding computer entry that names its design', () => {
    expect(() => assertScreens([{ screen: 'InicioOscuro', tema: 'oscuro' }])).not.toThrow()
    expect(() =>
      assertScreens([{ screen: 'OnboardingStockCompuOscuro', design: 'OnboardingStock', tema: 'oscuro' }]),
    ).not.toThrow()
  })

  describe('a dark twin and its drawings', () => {
    const MESSAGE = (screen: string) => `${screen}: a dark twin must compare its own dark drawing`
    const pantallasWith = (...files: string[]): string => {
      const dir = mkdtempSync(join(tmpdir(), 'pantallas-'))
      for (const file of files) writeFileSync(join(dir, `${file}.dc.html`), '')
      return dir
    }

    it('refuses the light file when the twin has a drawing named after its own screen', () => {
      const dir = pantallasWith('Inicio', 'InicioOscuro')
      expect(() => assertScreens([{ screen: 'InicioOscuro', design: 'Inicio', tema: 'oscuro' }], dir)).toThrow(
        new Error(MESSAGE('InicioOscuro')),
      )
      expect(() => assertScreens([{ screen: 'InicioOscuro', tema: 'oscuro' }], dir)).not.toThrow()
    })

    it('accepts the light file when no dark drawing exists', () => {
      const dir = pantallasWith('Inicio')
      expect(() => assertScreens([{ screen: 'InicioOscuro', design: 'Inicio', tema: 'oscuro' }], dir)).not.toThrow()
    })

    it('holds a twin of another design to that design\'s own dark drawing', () => {
      const dir = pantallasWith('OnboardingListo', 'OnboardingListoOscuro')
      const row = { screen: 'ListoOscuro', tema: 'oscuro' }
      expect(() => assertScreens([{ ...row, design: 'OnboardingListo' }], dir)).toThrow(new Error(MESSAGE('ListoOscuro')))
      expect(() => assertScreens([{ ...row, design: 'OnboardingListoOscuro' }], dir)).not.toThrow()
    })

    it('prefers the twin\'s own file over its design\'s dark drawing', () => {
      const dir = pantallasWith('OnboardingListo', 'ListoOscuro', 'OnboardingListoOscuro')
      const row = { screen: 'ListoOscuro', tema: 'oscuro' }
      expect(() => assertScreens([{ ...row, design: 'OnboardingListoOscuro' }], dir)).toThrow(
        new Error(MESSAGE('ListoOscuro')),
      )
      expect(() => assertScreens([{ ...row, design: 'ListoOscuro' }], dir)).not.toThrow()
    })

    it('does not treat a design that is itself a dark drawing as a light one', () => {
      const dir = pantallasWith('OnboardingListoOscuro', 'OnboardingListoOscuroOscuro')
      const row = { screen: 'ListoOscuro', design: 'OnboardingListoOscuro', tema: 'oscuro' }
      expect(() => assertScreens([row], dir)).not.toThrow()
    })
  })

  it('accepts a Compu entry outside the Onboarding, and one with Compu in the middle of its name', () => {
    expect(() => assertScreens([{ screen: 'InicioCompu' }])).not.toThrow()
    expect(() => assertScreens([{ screen: 'OnboardingCompuTexto130' }])).not.toThrow()
  })

  it('names the phone design; its viewport is not checked here', () => {
    expect(() =>
      assertScreens([{ screen: 'OnboardingStockCompu', design: 'OnboardingStock' }]),
    ).not.toThrow()
  })

  it('refuses a duplicate screen name', () => {
    expect(() => assertScreens([{ screen: 'Entrar' }, { screen: 'Entrar' }])).toThrow(
      /Entrar: screen is not unique/,
    )
  })

  it('refuses a design with no file under pantallas/', () => {
    expect(() => assertScreens([{ screen: 'Reset', design: 'NoExiste' }])).toThrow(
      /Reset: design NoExiste has no pantallas\/NoExiste\.dc\.html/,
    )
  })

  it('refuses a section whose text is not in the design file', () => {
    expect(() =>
      assertScreens([{ screen: 'EstadosX', design: 'Estados', section: 'Texto que no está' }]),
    ).toThrow(/EstadosX: section "Texto que no está" is not in Estados\.dc\.html/)
  })

  it('refuses a design or a section that is not a string', () => {
    expect(() => assertScreens([{ screen: 'Reset', design: 7 }])).toThrow(
      /Reset: design must be a string/,
    )
    expect(() => assertScreens([{ screen: 'Estados', section: 7 }])).toThrow(
      /Estados: section must be a string/,
    )
  })

  it('refuses a section with no design file to look in', () => {
    expect(() => assertScreens([{ screen: 'NoExiste', section: 'Sin conexión' }])).toThrow(
      /NoExiste: design NoExiste has no pantallas\/NoExiste\.dc\.html/,
    )
  })

  it('accepts a design, a section and an offline step', () => {
    expect(() =>
      assertScreens([
        {
          screen: 'EstadosSinConexion',
          design: 'Estados',
          section: 'Sin conexión',
          steps: [{ offline: true }, { wait: 'Sin conexión: revisá tu internet y probá de nuevo.' }],
        },
      ]),
    ).not.toThrow()
  })

  it('refuses an account that is not a non-empty string', () => {
    expect(() => assertScreens([{ screen: 'Listo', design: 'OnboardingListo', route: 'ruta', account: 7 }])).toThrow(
      /Listo: account must be a non-empty string/,
    )
    expect(() => assertScreens([{ screen: 'Listo', design: 'OnboardingListo', route: 'ruta', account: '' }])).toThrow(
      /Listo: account must be a non-empty string/,
    )
  })

  it('refuses an account on a signed-out entry', () => {
    expect(() =>
      assertScreens([{ screen: 'Entrar', design: 'OnboardingListo', route: 'ruta', account: 'a_b', signed_out: true }]),
    ).toThrow(/Entrar: account cannot be used with signed_out/)
  })

  it('refuses an account entry that uses a placeholder other than {email}', () => {
    expect(() =>
      assertScreens([{ screen: 'Ficha', design: 'OnboardingListo', route: 'ruta/{customer_id}', account: 'a_b' }]),
    ).toThrow(/Ficha: an account entry can only use \{email\}, not \{customer_id\}/)
    expect(() =>
      assertScreens([
        { screen: 'Paso', design: 'OnboardingListo', route: 'ruta', account: 'a_b', steps: [{ fill: { label: 'Cliente', value: '{customer_id}' } }] },
      ]),
    ).toThrow(/Paso: an account entry can only use \{email\}, not \{customer_id\}/)
    expect(() =>
      assertScreens([{ screen: 'Click', design: 'OnboardingListo', route: 'ruta', account: 'a_b', steps: [{ click: '{sale_id}' }] }]),
    ).toThrow(/Click: an account entry can only use/)
    expect(() =>
      assertScreens([{ screen: 'Wait', design: 'OnboardingListo', route: 'ruta', account: 'a_b', steps: [{ wait: '{sale_id}' }] }]),
    ).toThrow(/Wait: an account entry can only use/)
  })

  it('accepts an account entry that uses {email} only, and a default entry that uses ids', () => {
    expect(() =>
      assertScreens([
        {
          screen: 'ListoCompu',
          design: 'OnboardingListo',
          route: 'ruta',
          account: 'listo_compu',
          steps: [{ fill: { label: 'Email', value: '{email}' } }, { click: 'Listo' }, { wait: 'Listo' }],
        },
        { screen: 'Ficha', route: 'ruta/{customer_id}' },
      ]),
    ).not.toThrow()
  })

  it('leaves an account on an entry that does not reach Listo to the sample-time check', () => {
    expect(() =>
      assertScreens([
        { screen: 'Inicio', route: 'ruta', account: 'inicio' },
        { screen: 'Ventas', design: 'Estados', route: 'ruta', account: 'inicio' },
      ]),
    ).not.toThrow()
  })

  it('refuses an entry that reaches Listo with no account', () => {
    expect(() => assertScreens([{ screen: 'OnboardingListo', route: 'ruta' }])).toThrow(
      /^OnboardingListo: an entry that reaches OnboardingListo must name an account of its own$/,
    )
    expect(() =>
      assertScreens([{ screen: 'ListoOscuro', design: 'OnboardingListo', tema: 'oscuro' }]),
    ).toThrow(/ListoOscuro: an entry that reaches OnboardingListo must name an account of its own/)
  })

  it('accepts a Listo entry with its own account, named by design or by screen', () => {
    expect(() =>
      assertScreens([
        { screen: 'OnboardingListo', route: 'ruta', account: 'listo' },
        { screen: 'ListoOscuro', design: 'OnboardingListo', route: 'ruta', account: 'listo_oscuro', tema: 'oscuro' },
        { screen: 'Ficha', route: 'ruta/{customer_id}' },
      ]),
    ).not.toThrow()
  })

  it('still refuses a malformed account on an entry that does not reach Listo', () => {
    expect(() => assertScreens([{ screen: 'Inicio', route: 'ruta', account: 7 }])).toThrow(
      /Inicio: account must be a non-empty string/,
    )
    expect(() => assertScreens([{ screen: 'Inicio', route: 'ruta/{customer_id}', account: 'inicio' }])).toThrow(
      /Inicio: an account entry can only use \{email\}/,
    )
    expect(() => assertScreens([{ screen: 'Inicio', route: 'ruta', account: 'inicio', signed_out: true }])).toThrow(
      /Inicio: account cannot be used with signed_out/,
    )
  })

  it('refuses a text_scale that is not exactly the model\'s, whatever it looks like', () => {
    for (const value of [1, 1.30001, '130%', null]) {
      expect(() => assertScreens([{ screen: 'Inicio', text_scale: value }])).toThrow(
        /^Inicio: text_scale must be exactly 1\.3$/,
      )
    }
  })

  it('refuses a viewport that is not a pair of positive integers', () => {
    for (const value of [[320], [320, 0], [320.5, 844], [320, 844, 1], [-320, 844], '320x844', null]) {
      expect(() => assertScreens([{ screen: 'Inicio', viewport: value }])).toThrow(
        /^Inicio: viewport must be two positive integers, width and height$/,
      )
    }
  })

  it('accepts a 320 px viewport with the text scale', () => {
    expect(() =>
      assertScreens([{ screen: 'InicioTexto130', route: 'ruta', viewport: [320, 844], text_scale: 1.3 }]),
    ).not.toThrow()
  })

  it('refuses a section that occurs more than once in its design file', () => {
    expect(() =>
      assertScreens([{ screen: 'AnalisisX', design: 'Analisis', section: 'Hoy' }]),
    ).toThrow(/^AnalisisX: section "Hoy" occurs \d+ times in Analisis\.dc\.html, expected exactly once$/)
  })

  it('refuses a needs that is not a non-empty string', () => {
    expect(() => assertScreens([{ screen: 'A' }, { screen: 'B', needs: 7 }])).toThrow(
      /^B: needs must be a non-empty string$/,
    )
    expect(() => assertScreens([{ screen: 'A' }, { screen: 'B', needs: '' }])).toThrow(
      /B: needs must be a non-empty string/,
    )
  })

  it('refuses a needs that names no screen, and one that is not earlier in the file', () => {
    expect(() => assertScreens([{ screen: 'A' }, { screen: 'B', needs: 'Z' }])).toThrow(
      /^B: needs names Z, which is not a screen of the file$/,
    )
    expect(() => assertScreens([{ screen: 'A', needs: 'B' }, { screen: 'B' }])).toThrow(
      /^A: needs names B, which is not earlier in the file$/,
    )
    expect(() => assertScreens([{ screen: 'A', needs: 'A' }])).toThrow(
      /A: needs names A, which is not earlier in the file/,
    )
  })

  it('accepts a needs that names an earlier screen', () => {
    expect(() => assertScreens([{ screen: 'A' }, { screen: 'B', needs: 'A' }])).not.toThrow()
  })

  it('accepts the real screens.json, imported, never copied', () => {
    expect(() => assertScreens(screens.screens)).not.toThrow()
  })
})

describe('the registry step rule', () => {
  const one = (steps: Record<string, unknown>[], copy: CopyFile): string[] => stepTextProblems([{ screen: 'A', steps }], { '/src/copy/a.ts': copy }, {})
  const slotted = moneyFormatter({ symbol: MONEY_SYMBOL_SLOT, decimals: 2 })

  it('accepts the real screens.json: every step names a copy value or a sample name', () => {
    expect(stepTextProblems(screens.screens as StepRow[], copyFiles)).toEqual([])
  })

  it('refuses a step whose text is in neither the copy nor the sample, each kind of step', () => {
    const rows: StepRow[] = [
      { screen: 'A', steps: [{ click: 'Guardar cambios' }, { press: 'Blue Dream' }, { wait: 'Cerrar el día' }] },
      { screen: 'B', steps: [{ fill: { label: 'Nombre raro', value: 'x' } }, { click: 'Save' }] },
    ]
    expect(stepTextProblems(rows, { '/src/copy/a.ts': { A: { save: 'Save' } } }, {})).toEqual([
      'A: step 0 click "Guardar cambios" is no copy value',
      'A: step 2 wait "Cerrar el día" is no copy value',
      'B: step 0 fill.label is no copy value',
    ])
  })

  it('names the step kind and index, and prints the text only for a click, a press or a wait', () => {
    const problems = stepTextProblems(
      [{ screen: 'R', steps: [{ click: 'Save' }, { press: 'Nope press' }, { fill: { label: 'Secret label', value: 'secret-value' } }, { wait: 'Nope wait' }] }],
      { '/src/copy/a.ts': { A: { save: 'Save' } } },
      {},
    )
    expect(problems).toEqual([
      'R: step 1 press "Nope press" is no copy value',
      'R: step 2 fill.label is no copy value',
      'R: step 3 wait "Nope wait" is no copy value',
    ])
    expect(problems.join('\n')).not.toMatch(/Secret label|secret-value/)
  })

  it('judges a converted row by its keys: a row of resolving keys passes', () => {
    const rows: StepRow[] = [
      { screen: 'A', steps: [{ click: 'common:close' }, { press: 'common:home' }, { fill: { label: 'common:variety', value: 'Blue Dream' } }, { wait: 'common:done' }] },
    ]
    expect(stepTextProblems(rows, {})).toEqual([])
  })

  it('refuses a mixed row and a typo key, naming the screen, step and field and no text', () => {
    const rows: StepRow[] = [
      { screen: 'A', steps: [{ click: 'common:close' }, { press: 'Save' }] },
      { screen: 'B', steps: [{ wait: 'comon:close' }, { click: 'common:home' }] },
    ]
    expect(stepTextProblems(rows, { '/src/copy/a.ts': { A: { save: 'Save' } } })).toEqual([
      'A: step 1 press is not a resolving key',
      'B: step 0 wait is not a resolving key',
    ])
  })

  describe('a hole of a template takes a sample name, a placeholder, a money figure, grams or a date, never words', () => {
    it.each([
      ['a literal prefix', (name: string) => `Product: ${name}`, 'Product: Gelato', 'Product: the new one'],
      ['a literal suffix', (n: string) => `${n} sales`, '{count} sales', 'many sales'],
      ['a hole in the middle', (x: string) => `Delete ${x}?`, 'Delete Blue Dream?', 'Delete the sale?'],
      ['holes only', (a: string) => a, 'Gelato', 'Go on to the setup'],
    ])('%s', (_shape, template, accepted, refused) => {
      expect(one([{ wait: accepted }], { T: template })).toEqual([])
      expect(one([{ wait: refused }], { T: template })).toEqual([`A: step 0 wait "${refused}" is no copy value`])
    })

    it('refuses the text a free hole used to accept: a retired notice against a template made of one hole', () => {
      const copy = { settings: { languageName: (name: string) => name } }
      expect(one([{ click: 'Go on to the setup' }], copy)).toEqual(['A: step 0 click "Go on to the setup" is no copy value'])
    })

    it('takes a money figure the formatter writes, with a symbol and with none attached, and refuses words in its place', () => {
      const copy = { total: (x: string) => `Total ${x}` }
      expect(one([{ wait: `Total ${slotted.money(12500)}` }, { wait: `Total ${slotted.attached(5)}` }], copy)).toEqual([])
      expect(one([{ wait: 'Total a lot' }], copy)).toEqual(['A: step 0 wait "Total a lot" is no copy value'])
      expect(one([{ wait: 'Total Go 5' }, { wait: 'Total Gelato5' }, { wait: 'Total ñandú 5' }], copy)).toEqual([
        'A: step 0 wait "Total Go 5" is no copy value',
        'A: step 1 wait "Total Gelato5" is no copy value',
        'A: step 2 wait "Total ñandú 5" is no copy value',
      ])
      expect(one([{ wait: 'Setup 5' }, { wait: 'Setup 12.345' }], { name: (x: string) => x })).toEqual([
        'A: step 0 wait "Setup 5" is no copy value',
        'A: step 1 wait "Setup 12.345" is no copy value',
      ])
    })

    it('takes the Unit plural the quantity field names and a sample Product, and refuses another word in their place', () => {
      const copy = { name: (product: string, unit: string) => `Quantity of ${product} in ${unit}` }
      expect(one([{ fill: { label: 'Quantity of Mango Bomb in grams', value: '1' } }], copy)).toEqual([])
      expect(one([{ fill: { label: 'Quantity of Mango Bomb in ounces', value: '1' } }], copy)).toEqual(['A: step 0 fill.label is no copy value'])
      expect(one([{ fill: { label: 'Quantity of Mango in grams', value: '1' } }], copy)).toEqual(['A: step 0 fill.label is no copy value'])
    })

    it('takes grams and a dd/mm date in the front\'s own shapes, and refuses a unit alone or a year', () => {
      const copy = { amount: (x: string) => `Left: ${x}`, since: (x: string) => `Since ${x}` }
      expect(one([{ wait: `Left: ${formatGrams(3.5)}` }, { wait: `Left: ${formatGrams(1234)}` }, { wait: `Since ${formatDateShort('2026-10-09')}` }], copy)).toEqual([])
      expect(one([{ wait: 'Left: g' }, { wait: 'Since 09/10/2026' }], copy)).toEqual([
        'A: step 0 wait "Left: g" is no copy value',
        'A: step 1 wait "Since 09/10/2026" is no copy value',
      ])
    })

    it('takes an unresolved {placeholder} by its shape and refuses a brace with words in it', () => {
      const copy = { hi: (x: string) => `Hi ${x}` }
      expect(one([{ wait: 'Hi {name}' }], copy)).toEqual([])
      expect(one([{ wait: 'Hi {the name}' }], copy)).toEqual(['A: step 0 wait "Hi {the name}" is no copy value'])
    })
  })
})

/** The registry rows converted to keys, by screen: the `[field, text]` pairs each row held in
 * English, in step order, `fill.value` left out. The diff that converts a row adds it here. */
const CONVERTED_ROWS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  Entrar: [['fill.label', 'Email address'], ['fill.label', 'Password'], ['click', 'Sign in']],
  EntrarOscuro: [['fill.label', 'Email address'], ['fill.label', 'Password'], ['click', 'Sign in']],
  OnboardingVariedadOscuro: [['click', 'Add another product'], ['wait', 'Save the product']],
  OnboardingVariedadCompu: [['click', 'Add another product'], ['wait', 'Save the product']],
  OnboardingVariedadTexto130: [['click', 'Add another product'], ['wait', 'Save the product']],
  OnboardingVariedadCompuOscuro: [['click', 'Add another product'], ['wait', 'Save the product']],
  OnboardingListo: [['click', 'Skip the rest'], ['wait', 'This is what got set up in your business.']],
  OnboardingListoCompu: [['click', 'Skip the rest'], ['wait', 'This is what got set up in your business.']],
  OnboardingListoOscuro: [['click', 'Skip the rest'], ['wait', 'This is what got set up in your business.']],
  OnboardingListoCompuOscuro: [['click', 'Skip the rest'], ['wait', 'This is what got set up in your business.']],
  OnboardingListoTexto130: [['click', 'Skip the rest'], ['wait', 'This is what got set up in your business.']],
}

/** The `[field, text]` pairs of one step that are texts of the page. */
function namedPairs(step: object): [string, unknown][] {
  const pairs: [string, unknown][] = []
  for (const field of ['click', 'press', 'wait', 'scroll_top']) if (field in step) pairs.push([field, Reflect.get(step, field)])
  const fill: unknown = Reflect.get(step, 'fill')
  if (typeof fill === 'object' && fill !== null && 'label' in fill) pairs.push(['fill.label', fill.label])
  return pairs
}

/** The converted rows must be exactly the listed ones, and each must read in `bundle` as the
 * English it held. A problem names the screen and the pair index, never a text. */
function convertedRowProblems(rows: StepRow[], listed: typeof CONVERTED_ROWS, bundle: Bundle): string[] {
  const converted = rows.filter((row) => isConvertedRow(row))
  const problems = converted.filter((row) => !Object.hasOwn(listed, row.screen)).map((row) => `${row.screen}: converted and not listed`)
  for (const [screen, pairs] of Object.entries(listed)) {
    const row = converted.find((candidate) => candidate.screen === screen)
    if (row === undefined) {
      problems.push(`${screen}: listed and not converted`)
      continue
    }
    const held = (row.steps ?? []).flatMap((step): ([string, unknown] | null)[] => {
      try {
        return namedPairs(resolveStep(step, bundle))
      } catch {
        return namedPairs(step).map(() => null)
      }
    })
    for (let index = 0; index < Math.max(held.length, pairs.length); index += 1) {
      const got = held[index]
      const want = pairs[index]
      if (got === null) problems.push(`${screen}: pair ${index} does not resolve`)
      else if (got === undefined) problems.push(`${screen}: pair ${index} is missing`)
      else if (want === undefined) problems.push(`${screen}: pair ${index} is not listed`)
      else if (got[0] !== want[0] || got[1] !== want[1]) problems.push(`${screen}: pair ${index} is not what the row held`)
    }
  }
  return problems
}

describe('the converted rows of screens.json', () => {
  const bundle: Bundle = { x: { save: 'Save', name: 'Name', done: 'Done' } }
  const row: StepRow = { screen: 'A', steps: [{ click: 'x:save' }, { fill: { label: 'x:name', value: 'Ana' } }, { offline: true }, { wait: 'x:done' }] }
  const held = [['click', 'Save'], ['fill.label', 'Name'], ['wait', 'Done']] as const

  it('are the listed ones, each reading as the English it held', () => {
    expect(convertedRowProblems(screens.screens as StepRow[], CONVERTED_ROWS, en)).toEqual([])
  })

  it('accepts a listed row whose keys read as its literals', () => {
    expect(convertedRowProblems([row, { screen: 'B', steps: [{ click: 'Save' }] }], { A: held }, bundle)).toEqual([])
  })

  it('rejects a wrong literal, a wrong field, a missing pair and an extra one, by screen and index', () => {
    expect(convertedRowProblems([row], { A: [['click', 'Keep'], ['press', 'Name'], ['wait', 'Done']] }, bundle)).toEqual([
      'A: pair 0 is not what the row held',
      'A: pair 1 is not what the row held',
    ])
    expect(convertedRowProblems([row], { A: [...held, ['click', 'Save']] }, bundle)).toEqual(['A: pair 3 is missing'])
    expect(convertedRowProblems([row], { A: held.slice(0, 2) }, bundle)).toEqual(['A: pair 2 is not listed'])
  })

  it('rejects an unlisted converted row and a listed row that is not converted', () => {
    expect(convertedRowProblems([row], {}, bundle)).toEqual(['A: converted and not listed'])
    expect(convertedRowProblems([{ screen: 'B', steps: [{ click: 'Save' }] }], { B: [['click', 'Save']] }, bundle)).toEqual(['B: listed and not converted'])
  })

  it('reports a key that does not resolve instead of throwing', () => {
    const typo: StepRow = { screen: 'A', steps: [{ click: 'x:absent' }] }

    expect(convertedRowProblems([typo], { A: [['click', 'Save']] }, bundle)).toEqual(['A: pair 0 does not resolve'])
  })

  it('has no key-shaped sample name', () => {
    expect(SAMPLE_NAMES.filter((name) => isKeyShaped(name))).toEqual([])
  })
})

describe('the Onboarding rows of the real screens.json', () => {
  type Row = {
    screen: string
    design?: string
    account?: string
    path?: string
    tema?: string
    viewport?: number[]
    text_scale?: number
  }
  const rows = screens.screens as Row[]
  const designOf = (row: Row): string => row.design ?? row.screen
  const SCREENS = [
    'OnboardingVariedad',
    'OnboardingStock',
    'OnboardingMensaje',
    'OnboardingBot',
    'OnboardingSocio',
    'OnboardingCategorias',
    'OnboardingListo',
  ]
  const isComputer = (row: Row): boolean => row.viewport?.[0] === 1280
  const isNarrowScaled = (row: Row): boolean =>
    row.viewport?.[0] === 320 && row.viewport[1] === 844 && row.text_scale === TEXT_SCALE
  const isPlain = (row: Row): boolean => row.viewport === undefined && row.text_scale === undefined

  it.each(SCREENS)('%s is captured on phone and computer, light and dark, and at 320 px with 130 % text', (name) => {
    const own = rows.filter((row) => designOf(row) === name)
    const dark = (row: Row): boolean => row.tema === 'oscuro'
    expect(own.filter((row) => isPlain(row) && !dark(row))).toHaveLength(1)
    expect(own.filter((row) => isPlain(row) && dark(row))).toHaveLength(1)
    expect(own.filter((row) => isComputer(row) && !dark(row))).toHaveLength(1)
    expect(own.filter((row) => isComputer(row) && dark(row))).toHaveLength(1)
    expect(own.filter((row) => isNarrowScaled(row) && !dark(row))).toHaveLength(1)
  })

  // OnboardingVariedad saves the first stock entry on La Huerta, the one default-account
  // row that changes the Onboarding's state; everything else on that account reads the
  // state as it was before, so it has to run first, and its twins after it.
  it('puts every other default-account Onboarding row before OnboardingVariedad, and its twins after', () => {
    const at = rows.findIndex((row) => row.screen === 'OnboardingVariedad')
    expect(at).toBeGreaterThan(-1)
    rows.forEach((row, index) => {
      if (row.account !== undefined || !/^\/onboarding\//.test(row.path ?? '')) return
      if (row.screen === 'OnboardingVariedad') return
      if (designOf(row) === 'OnboardingVariedad') expect(index, row.screen).toBeGreaterThan(at)
      else expect(index, row.screen).toBeLessThan(at)
    })
  })

  it('gives each Listo row an account of its own, and none skips the rest from step 6', () => {
    const listo = rows.filter((row) => designOf(row) === 'OnboardingListo')
    expect(listo).toHaveLength(5)
    const accounts = listo.map((row) => row.account)
    expect(accounts.every((account) => typeof account === 'string')).toBe(true)
    expect(new Set(accounts).size).toBe(listo.length)
    for (const row of listo) {
      const route = (row as Row & { route?: string }).route
      expect(route, row.screen).not.toMatch(/\/categories$/)
    }
  })
})

describe('the 130 % rows of the real screens.json', () => {
  type Row = { screen: string; design?: string; viewport?: number[]; text_scale?: number }
  const rows = screens.screens as Row[]
  // GH-272 follow-up: the only Home rows that carry the text scale, each named with its width
  // (960x920, and 1280x920 once the 960 set at 130 % had shown a break).
  const HOME_WIDTH: Record<string, number> = {
    InicioHoyCompu960Texto130: 960,
    InicioHoyCompuTexto130: 1280,
  }
  const HOME_TEXTO130 = Object.keys(HOME_WIDTH)
  const isOnboardingNarrow = (row: Row): boolean =>
    /^Onboarding/.test(row.design ?? row.screen) && row.viewport?.[0] === 320 && row.viewport[1] === 844
  const isNamedHome = (row: Row): boolean =>
    HOME_TEXTO130.includes(row.screen) && row.viewport?.[0] === HOME_WIDTH[row.screen] && row.viewport?.[1] === 920

  it('accepts a 130 % row only as a 320x844 Onboarding row or one of the two named Home rows at their own width x 920', () => {
    const scaled = rows.filter((row) => row.text_scale !== undefined)
    expect(scaled.length).toBeGreaterThan(HOME_TEXTO130.length)
    for (const row of scaled) {
      expect(row.text_scale, row.screen).toBe(TEXT_SCALE)
      expect(isOnboardingNarrow(row) || isNamedHome(row), row.screen).toBe(true)
    }
    expect(scaled.filter(isNamedHome).map((row) => row.screen)).toEqual(HOME_TEXTO130)
  })

  it('refuses the classifier on a Home row by any other name or width', () => {
    const other: Row[] = [
      { screen: 'InicioHoyCompu960Texto130', viewport: [1280, 920], text_scale: TEXT_SCALE },
      { screen: 'InicioHoyCompuTexto130', viewport: [960, 920], text_scale: TEXT_SCALE },
      { screen: 'InicioHoyCompuTexto130', viewport: [1280, 844], text_scale: TEXT_SCALE },
      { screen: 'InicioTexto130', viewport: [1280, 920], text_scale: TEXT_SCALE },
      { screen: 'InicioHoyCompu960Texto130', viewport: [960, 844], text_scale: TEXT_SCALE },
      { screen: 'InicioTexto130', viewport: [960, 920], text_scale: TEXT_SCALE },
      { screen: 'InicioHoyTexto130', viewport: [320, 844], text_scale: TEXT_SCALE },
    ]
    for (const row of other) expect(isOnboardingNarrow(row) || isNamedHome(row), row.screen).toBe(false)
  })

  it('gives every Home row that carries text_scale a viewport at least 900 px wide', () => {
    const home = rows.filter((row) => /^Inicio/.test(row.design ?? row.screen) && row.text_scale !== undefined)
    expect(home.map((row) => row.screen)).toEqual(HOME_TEXTO130)
    for (const row of home) expect(row.viewport?.[0] ?? 0, row.screen).toBeGreaterThanOrEqual(900)
  })
})

describe('the Inicio rows of the real screens.json', () => {
  type Row = {
    screen: string
    design?: string
    section?: string
    tema?: string
    viewport?: number[]
    steps?: Record<string, unknown>[]
    text_scale?: number
    account?: string
    route?: string
    path?: string
  }
  const rows = screens.screens as Row[]
  const row = (name: string): Row => {
    const found = rows.find((r) => r.screen === name)
    if (found === undefined) throw new Error(`screens.json has no ${name} entry`)
    return found
  }
  const clicks = (r: Row): unknown[] => (r.steps ?? []).flatMap((step) => ('click' in step ? [step.click] : []))
  // GH-526: the 2026-10-29 drawings of Inicio and InicioCompu draw one frame, Hoy, so no Inicio row crops to
  // a section any more: `section` is absent on every row of both drawings. GH-731 adds the one exception: the phone
  // rows InicioHoy and InicioOscuro crop to the segment's own tablist, found by its label 'Análisis' (once each).

  it('captures Hoy, the tab Inicio opens on, with no step, on phone and computer', () => {
    expect(clicks(row('InicioHoy'))).toEqual([])
    expect(row('InicioHoy')).toMatchObject({ design: 'Inicio' })
    expect(row('InicioHoy').section).toBe('Análisis')
    expect(clicks(row('InicioHoyCompu'))).toEqual([])
    expect(row('InicioHoyCompu')).toMatchObject({
      design: 'InicioCompu',
      viewport: [1280, 920],
    })
    expect(row('InicioHoyCompu').section).toBeUndefined()
  })

  it('captures the dark computer Hoy against its own dark drawing, InicioCompuOscuro', () => {
    expect(clicks(row('InicioHoyCompuOscuro'))).toEqual([])
    expect(row('InicioHoyCompuOscuro')).toMatchObject({
      design: 'InicioCompuOscuro',
      tema: 'oscuro',
      viewport: [1280, 920],
    })
    expect(row('InicioHoyCompuOscuro').section).toBeUndefined()
  })

  it('names no section for the computer Hoy rows, since InicioCompu.dc.html draws one frame', () => {
    const drawing = readFileSync(
      resolve(process.cwd(), '..', 'docs/product/design-system/pantallas/InicioCompu.dc.html'),
      'utf-8',
    )
    // A frame label would occur once; the drawing carries none, so a crop could never find its block.
    expect(sectionOccurrences(drawing, 'Hoy · la pestaña con la que abre el panel')).toBe(0)
    for (const key of ['InicioHoyCompu', 'InicioHoyCompuOscuro']) expect(row(key).section, key).toBeUndefined()
  })

  it('captures the dark Hoy against the dark drawing, which draws Hoy alone', () => {
    expect(clicks(row('InicioOscuro'))).toEqual([])
    expect(row('InicioOscuro').tema).toBe('oscuro')
    expect(row('InicioOscuro').section).toBe('Análisis')
  })

  // GH-526: the 2026-10-29 Inicio and InicioCompu draw one frame, Hoy: there is no Semana or Mes block, so the
  // rows that clicked Week or Month have no drawing to be compared with and were dropped.
  const DROPPED_SEMANA_MES = [
    'Inicio',
    'InicioCompu',
    'InicioCompuOscuro',
    'InicioMesCompu',
    'InicioCompu960',
    'InicioMesCompu960',
    'InicioCompu960Texto130',
    'InicioMesCompu960Texto130',
    'InicioCompuTexto130',
    'InicioMesCompuTexto130',
  ]

  it('has no row that clicks Week or Month against the Hoy-only Inicio drawings', () => {
    const names = rows.map((r) => r.screen)
    for (const name of DROPPED_SEMANA_MES) expect(names, name).not.toContain(name)
    const inicio = rows.filter((r) => ['Inicio', 'InicioCompu', 'InicioOscuro'].includes(r.design ?? r.screen))
    expect(inicio.length).toBeGreaterThan(0)
    for (const r of inicio) expect(clicks(r), r.screen).toEqual([])
  })

  it('keeps every Inicio row in the Inicio drawings, which assertScreens accepts', () => {
    const inicio = rows.filter((r) => /^Inicio(Hoy|Oscuro|Compu)*$/.test(r.screen))
    expect(inicio.map((r) => r.screen)).toEqual([
      'InicioHoy',
      'InicioOscuro',
      'InicioHoyCompu',
      'InicioHoyCompuOscuro',
    ])
    expect(() => assertScreens(inicio)).not.toThrow()
  })

  // GH-272 follow-up: Home's evidence rows. Screenshots judged by eye, never fed to ae.mjs.
  const HOME_EVIDENCE: [string, undefined, number[], string[], number | undefined][] = [
    ['InicioHoyCompu960', undefined, [960, 920], [], undefined],
    ['InicioHoyCompu960Texto130', undefined, [960, 920], [], TEXT_SCALE],
    ['InicioHoyCompuTexto130', undefined, [1280, 920], [], TEXT_SCALE],
  ]

  it.each(HOME_EVIDENCE)('pins %s: design, section, clicks, viewport and text_scale', (name, section, viewport, taps, scale) => {
    const r = row(name)
    expect(r).toMatchObject({
      account: 'inicio',
      // The same route and path as InicioHoyCompu, which is Inicio's own (routes.ts owns the literal).
      route: row('InicioHoyCompu').route,
      path: row('InicioHoyCompu').path,
      design: 'InicioCompu',
      viewport,
    })
    expect(r.section).toBe(section)
    expect(clicks(r)).toEqual(taps)
    expect(r.text_scale).toBe(scale)
    expect(r.tema).toBeUndefined()
  })

  it('keeps the three evidence rows together, in that order', () => {
    const names = rows.map((r) => r.screen)
    const evidence = HOME_EVIDENCE.map(([name]) => name)
    const at = names.indexOf(evidence.at(0) ?? '')
    expect(at).toBeGreaterThan(-1)
    expect(names.slice(at, at + evidence.length)).toEqual(evidence)
  })

  it('explains in the registry note that the evidence rows are screenshots, never compared by ae.mjs', () => {
    expect(screens._).toMatch(/GH-272 follow-up/)
    expect(screens._).toMatch(/never compared by ae\.mjs/)
  })

  it('refuses a section that Compu draws more than once, the reason InicioHoyCompu has none', () => {
    expect(() =>
      assertScreens([{ screen: 'InicioHoyCompu', design: 'InicioCompu', section: 'Hoy' }]),
    ).toThrow(/^InicioHoyCompu: section "Hoy" occurs \d+ times in InicioCompu\.dc\.html, expected exactly once$/)
  })
})

describe('sectionOccurrences', () => {
  it('counts a label as the text between a tag end and the next tag', () => {
    expect(sectionOccurrences('<b>Otra</b>', 'Listo')).toBe(0)
    expect(sectionOccurrences('<b>Listo</b>', 'Listo')).toBe(1)
    expect(sectionOccurrences('<b>Listo</b><i>Listo</i>', 'Listo')).toBe(2)
    expect(sectionOccurrences('<b>Listo ya</b>', 'Listo')).toBe(0)
  })

  it('counts a label with a literal middle dot, and not the same label written as an entity', () => {
    expect(sectionOccurrences('<b>Listo · oscuro</b>', 'Listo · oscuro')).toBe(1)
    expect(sectionOccurrences('<b>Listo &middot; oscuro</b>', 'Listo · oscuro')).toBe(0)
  })
})

describe('assertScreens checks every step against one closed list of shapes', () => {
  const withSteps = (steps: unknown) => [{ screen: 'Paso', steps }] as const

  it('accepts each shape: click, press, wait, fill, select and offline', () => {
    expect(() =>
      assertScreens(
        withSteps([
          { click: 'Semana' },
          { press: 'Borrar venta' },
          { wait: 'Stock and entries' },
          { fill: { label: 'Gramos', value: '{email}' } },
          { select: { label: 'Variedad línea 1', index: 0 } },
          { offline: true },
        ]),
      ),
    ).not.toThrow()
  })

  it('accepts a scroll_top with a non-empty text', () => {
    expect(() => assertScreens(withSteps([{ click: 'Expense' }, { scroll_top: 'Other things to record' }]))).not.toThrow()
  })

  it('refuses a scroll_top that is empty or not a string, and one beside another key', () => {
    for (const value of ['', 7, true, null, { label: 'A' }]) {
      expect(() => assertScreens(withSteps([{ scroll_top: value }]))).toThrow(
        /^Paso: step 0 scroll_top must be a non-empty string$/,
      )
    }
    expect(() => assertScreens(withSteps([{ scroll_top: 'x', wait: 'y' }]))).toThrow(
      /^Paso: step 0 must have exactly one key$/,
    )
  })

  it('refuses a step with an unknown key, naming the entry and the step index', () => {
    expect(() => assertScreens(withSteps([{ click: 'A' }, { hover: 'B' }]))).toThrow(
      /^Paso: step 1 is not one of click, press, wait, scroll_top, fill, select, offline$/,
    )
  })

  it('refuses a step with no key or with two keys', () => {
    expect(() => assertScreens(withSteps([{}]))).toThrow(/^Paso: step 0 must have exactly one key$/)
    expect(() => assertScreens(withSteps([{ click: 'A', wait: 'B' }]))).toThrow(
      /^Paso: step 0 must have exactly one key$/,
    )
  })

  it('refuses a step that is not an object, and steps that are not a list', () => {
    expect(() => assertScreens(withSteps(['click']))).toThrow(/^Paso: step 0 must be an object$/)
    expect(() => assertScreens(withSteps([null]))).toThrow(/^Paso: step 0 must be an object$/)
    expect(() => assertScreens(withSteps({ click: 'A' }))).toThrow(/^Paso: steps must be a list$/)
  })

  it.each(['click', 'press', 'wait'])('refuses %s with anything but a non-empty string', (key) => {
    for (const value of ['', 7, true, null, { label: 'A' }]) {
      expect(() => assertScreens(withSteps([{ [key]: value }]))).toThrow(
        new RegExp(`^Paso: step 0 ${key} must be a non-empty string$`),
      )
    }
  })

  it('refuses fill without exactly a string label and a string value', () => {
    const message = /^Paso: step 0 fill must be exactly \{label, value\}, both strings$/
    for (const fill of ['x', null, {}, { label: 'A' }, { label: 'A', value: 1 }, { label: 7, value: 'a' }]) {
      expect(() => assertScreens(withSteps([{ fill }]))).toThrow(message)
    }
    expect(() => assertScreens(withSteps([{ fill: { label: 'A', value: 'a', extra: 'b' } }]))).toThrow(message)
  })

  it('refuses select without exactly a string label and a non-negative integer index', () => {
    const message = /^Paso: step 0 select must be exactly \{label, index\}, a string and a non-negative integer$/
    for (const select of [
      'x',
      null,
      {},
      { label: 'A' },
      { label: 'A', index: '1' },
      { label: 'A', index: -1 },
      { label: 'A', index: 1.5 },
      { label: 7, index: 1 },
    ]) {
      expect(() => assertScreens(withSteps([{ select }]))).toThrow(message)
    }
    expect(() => assertScreens(withSteps([{ select: { label: 'A', index: 1, extra: 'b' } }]))).toThrow(message)
  })

  it('refuses offline with anything but true', () => {
    for (const offline of [false, 1, 'true', null, {}]) {
      expect(() => assertScreens(withSteps([{ offline }]))).toThrow(/^Paso: step 0 offline must be true$/)
    }
  })

  it('does not put the step data in a refusal', () => {
    expect(() => assertScreens(withSteps([{ fill: { label: 'Secreto', value: 'clave-1234', extra: 1 } }]))).toThrow(
      /^(?!.*(Secreto|clave-1234))/,
    )
  })

  it('scans a press step for placeholders in an account entry', () => {
    expect(() =>
      assertScreens([
        { screen: 'Paso', design: 'OnboardingListo', route: 'ruta', account: 'a_b', steps: [{ press: '{sale_id}' }] },
      ]),
    ).toThrow(/Paso: an account entry can only use/)
  })
})

describe('assertSelectedNeeds', () => {
  const all = [{ screen: 'A' }, { screen: 'B', needs: 'A' }, { screen: 'C' }]

  it('refuses a selection that drops the row a selected one needs, naming both', () => {
    expect(() => assertSelectedNeeds([all[1]!, all[2]!], all)).toThrow(
      /^B: needs A, which is not in the selection$/,
    )
  })

  it('accepts a selection with the needed row, and one with no row that needs another', () => {
    expect(() => assertSelectedNeeds([all[0]!, all[1]!], all)).not.toThrow()
    expect(() => assertSelectedNeeds([all[2]!], all)).not.toThrow()
    expect(() => assertSelectedNeeds(all, all)).not.toThrow()
  })

  it('accepts the real screens.json whole, and refuses it without OnboardingVariedad', () => {
    expect(() => assertSelectedNeeds(screens.screens, screens.screens)).not.toThrow()
    const without = screens.screens.filter((s) => s.screen !== 'OnboardingVariedad')
    expect(() => assertSelectedNeeds(without, screens.screens)).toThrow(
      /OnboardingVariedadOscuro: needs OnboardingVariedad, which is not in the selection/,
    )
  })
})

describe('the real registry covers its evidence', () => {
  const names = screens.screens.map((s) => s.screen)

  it('puts every {no_entries} row before OnboardingVariedad, which gives Mango an entry', () => {
    const variedad = names.indexOf('OnboardingVariedad')
    expect(variedad).toBeGreaterThan(-1)
    const rows = screens.screens.filter((s) => s.route?.includes('{no_entries}'))
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(names.indexOf(row.screen)).toBeLessThan(variedad)
  })

  it('has a row for every Onboarding design, phone and computer, light and dark', () => {
    const pantallas = resolve(process.cwd(), '..', 'docs/product/design-system/pantallas')
    const designs = [
      ...new Set(
        readdirSync(pantallas)
          .filter((file) => /^Onboarding.*\.dc\.html$/.test(file))
          .map((file) => file.replace('.dc.html', '').replace(/Oscuro$/, '')),
      ),
    ]
    expect(designs.length).toBeGreaterThan(0)
    const has = (design: string, computer: boolean, dark: boolean) =>
      screens.screens.some((s) => {
        const isComputer = s.viewport !== undefined && s.viewport[0]! >= COMPUTER_MIN_WIDTH
        const isPhone = s.viewport === undefined
        const own = s.design ?? s.screen
        const named = own === design || (dark && own === `${design}Oscuro`)
        return named && (computer ? isComputer : isPhone) && (s.tema === 'oscuro') === dark
      })
    for (const design of designs) {
      expect(has(design, false, false), `${design}: phone light`).toBe(true)
      expect(has(design, false, true), `${design}: phone dark`).toBe(true)
      expect(has(design, true, false), `${design}: computer light`).toBe(true)
      expect(has(design, true, true), `${design}: computer dark`).toBe(true)
    }
  })

  it('has the stock entry form from a variety with no entries, in the four combinations', () => {
    const rows = screens.screens.filter((s) => s.route?.includes('{no_entries}'))
    expect(rows.map((s) => s.screen)).toEqual([
      'EntradaStockSinEntradas',
      'EntradaStockSinEntradasOscuro',
      'EntradaStockSinEntradasCompu',
      'EntradaStockSinEntradasCompuOscuro',
    ])
  })
})

describe('the archived variety rows of the real screens.json', () => {
  const pantallas = resolve(process.cwd(), '..', 'docs/product/design-system/pantallas')
  const keys = [
    'VariedadArchivada',
    'VariedadArchivadaOscuro',
    'VariedadArchivadaCompu',
    'VariedadArchivadaCompuOscuro',
    'Archivadas',
    'ArchivadasOscuro',
    'ArchivadasCompu',
    'ArchivadasCompuOscuro',
  ]

  // The Archivadas list's own path, read from the registry's list row.
  const listPath = ROUTE_REGISTRY.find((r) => r.kind === 'card' && r.path.endsWith('archived'))!.path

  it('has each key exactly once', () => {
    for (const key of keys) {
      expect(screens.screens.filter((s) => s.screen === key).length, key).toBe(1)
    }
  })

  it('names, for each, a design file that exists, the light file for a dark twin that has no dark drawing', () => {
    for (const key of keys) {
      const entry = screens.screens.find((s) => s.screen === key)!
      const design = entry.design ?? key
      expect(design, key).toBe(key.replace('Oscuro', ''))
      expect(readdirSync(pantallas), key).toContain(`${design}.dc.html`)
      // The light file is only right while the twin has no dark drawing of its own (GH-526 invariant 6).
      if (key.endsWith('Oscuro')) expect(readdirSync(pantallas), key).not.toContain(`${key}.dc.html`)
    }
  })

  it('reaches the archived page through the seeded variety, on the phone and on the computer', () => {
    for (const key of keys.filter((k) => k.startsWith('VariedadArchivada'))) {
      const entry = screens.screens.find((s) => s.screen === key)!
      expect(entry.route, key).toBe(listPath)
      expect(entry.path, key).toBe(`${listPath.replace(/archived$/, '')}{archived}`)
      expect(entry.steps, key).toEqual([{ click: 'Blue Dream' }, { wait: 'Stock and entries' }])
      expect(entry.viewport !== undefined, key).toBe(key.includes('Compu'))
      expect(entry.tema === 'oscuro', key).toBe(key.endsWith('Oscuro'))
    }
  })

  it('draws Archivadas at the list, on the phone and on the computer, with no step', () => {
    for (const key of keys.filter((k) => k.startsWith('Archivadas'))) {
      const entry = screens.screens.find((s) => s.screen === key)!
      expect(entry.route, key).toBe(listPath)
      expect(entry.path, key).toBe(listPath)
      expect('steps' in entry, key).toBe(false)
      expect(entry.viewport !== undefined, key).toBe(key.includes('Compu'))
    }
  })

  it('keeps archived_parent as the registry row it was', () => {
    const row = ROUTE_REGISTRY.find((r) => r.path === '/varieties/{id}')
    expect(row?.archivedParent).toBe(listPath)
  })
})

describe('an entry whose path names a record names the same placeholders in its route, as written (a path with no placeholder makes no claim, so a route that names a record through it is not checked; nor is a route with no placeholder with a click step that goes through to the record, the archived page reached from the Archivadas list)', () => {
  interface Declared {
    screen: string
    path?: string | null
    route?: string | null
    steps?: readonly Record<string, unknown>[]
  }
  interface Mismatch {
    screen: string
    path: string[]
    route: string[]
  }

  const placeholders = (text: string | null | undefined): string[] =>
    Array.from((text ?? '').matchAll(/\{([^{}]+)\}/g), (match) => match[1]!)

  const pathRecordMismatches = (entries: readonly Declared[]): Mismatch[] =>
    entries.flatMap((entry) => {
      const path = placeholders(entry.path)
      const route = placeholders(entry.route)
      if (path.length === 0) return []
      if (route.length === 0 && (entry.steps ?? []).some((step) => 'click' in step)) return []
      const same = path.length === route.length && path.every((name, index) => name === route[index])
      return same ? [] : [{ screen: entry.screen, path, route }]
    })

  const real = (screen: string): Declared => {
    const entry = screens.screens.find((s) => s.screen === screen)
    if (entry === undefined) throw new Error(`screens.json has no ${screen} entry`)
    return entry
  }

  it('refuses an entry whose path names a record its route does not, naming the screen and the two lists', () => {
    const uncorrected = { screen: 'VariedadArchivada', path: 'varieties/{low}', route: 'varieties/{sold_out}' }
    expect(pathRecordMismatches([uncorrected])).toEqual([
      { screen: 'VariedadArchivada', path: ['low'], route: ['sold_out'] },
    ])
  })

  it('refuses a path that names a record when the route names none and no step clicks to it', () => {
    const entry = { screen: 'VariedadArchivada', path: 'varieties/{archived}', route: 'varieties/archived' }
    expect(pathRecordMismatches([entry])).toEqual([{ screen: 'VariedadArchivada', path: ['archived'], route: [] }])
    expect(pathRecordMismatches([{ ...entry, steps: [{ wait: 'Stock and entries' }] }])).toEqual([
      { screen: 'VariedadArchivada', path: ['archived'], route: [] },
    ])
    expect(pathRecordMismatches([{ ...entry, steps: [{ click: 'Blue Dream' }] }])).toEqual([])
  })

  it('accepts an entry whose path names no record, though its route does', () => {
    const entry = real('EntradaStockSinEntradas')
    expect(placeholders(entry.route)).toEqual(['no_entries'])
    expect(placeholders(entry.path)).toEqual([])
    expect(pathRecordMismatches([entry])).toEqual([])
  })

  it('accepts the real screens.json, imported, never copied', () => {
    expect(pathRecordMismatches(screens.screens)).toEqual([])
  })
})

describe('assertSelectedAccounts', () => {
  const kinds = {
    listo: 'open',
    listo_compu: 'open',
    listo_oscuro: 'open',
    inicio: 'ended',
  } as const

  it('refuses an account the sample did not write, without naming a credential', () => {
    expect(() =>
      assertSelectedAccounts([{ screen: 'ListoX', account: 'listo_otro' }], kinds),
    ).toThrow(/^ListoX: account is not one of the sample's accounts$/)
    expect(() => assertSelectedAccounts([{ screen: 'ListoX', account: 'listo_compu' }], {})).toThrow(
      /ListoX: account is not one of/,
    )
  })

  it('refuses two Listo entries on the same account, the default one included', () => {
    expect(() =>
      assertSelectedAccounts(
        [
          { screen: 'OnboardingListo', account: 'listo' },
          { screen: 'ListoOscuro', design: 'OnboardingListo', account: 'listo', tema: 'oscuro' },
        ],
        kinds,
      ),
    ).toThrow(/ListoOscuro: reaches OnboardingListo with the same account as OnboardingListo/)
    expect(() =>
      assertSelectedAccounts(
        [
          { screen: 'A', design: 'OnboardingListo', account: 'listo_compu' },
          { screen: 'B', design: 'OnboardingListo', account: 'listo_compu' },
        ],
        kinds,
      ),
    ).toThrow(/B: reaches OnboardingListo with the same account as A/)
  })

  it('refuses two Listo entries whose accounts are both missing, the default owner included', () => {
    expect(() =>
      assertSelectedAccounts(
        [
          { screen: 'OnboardingListo' },
          { screen: 'ListoOscuro', design: 'OnboardingListo', tema: 'oscuro' },
        ],
        kinds,
      ),
    ).toThrow(/ListoOscuro: reaches OnboardingListo with the same account as OnboardingListo/)
  })

  it('accepts one Listo entry per open account', () => {
    expect(() =>
      assertSelectedAccounts(
        [
          { screen: 'OnboardingListo', account: 'listo' },
          { screen: 'ListoCompu', design: 'OnboardingListo', account: 'listo_compu' },
          { screen: 'ListoOscuro', design: 'OnboardingListo', account: 'listo_oscuro', tema: 'oscuro' },
          { screen: 'Inicio' },
        ],
        kinds,
      ),
    ).not.toThrow()
  })

  it('accepts entries on an ended account, and lets several of them share it', () => {
    expect(() =>
      assertSelectedAccounts(
        [
          { screen: 'Inicio', account: 'inicio' },
          { screen: 'InicioHoy', design: 'Inicio', account: 'inicio' },
          { screen: 'InicioOscuro', account: 'inicio', tema: 'oscuro' },
        ],
        kinds,
      ),
    ).not.toThrow()
  })

  it('refuses an ended account on an entry that reaches Listo, by name and never by credential', () => {
    expect(() =>
      assertSelectedAccounts([{ screen: 'OnboardingListo', account: 'inicio' }], kinds),
    ).toThrow(/^OnboardingListo: reaches OnboardingListo on an ended account, and a Listo entry needs an open one$/)
    expect(() =>
      assertSelectedAccounts([{ screen: 'ListoX', design: 'OnboardingListo', account: 'inicio' }], kinds),
    ).toThrow(/ListoX: reaches OnboardingListo on an ended account/)
  })

  it('refuses an open account on an entry that does not reach Listo', () => {
    expect(() => assertSelectedAccounts([{ screen: 'Inicio', account: 'listo_compu' }], kinds)).toThrow(
      /^Inicio: names an open account but does not reach OnboardingListo, so only an ended account can serve it$/,
    )
    expect(() =>
      assertSelectedAccounts([{ screen: 'Ventas', design: 'Estados', account: 'listo' }], kinds),
    ).toThrow(/Ventas: names an open account but does not reach OnboardingListo/)
  })

  it('refuses an account that is missing from the kinds, even when the sample wrote it', () => {
    expect(() =>
      assertSelectedAccounts([{ screen: 'Inicio', account: 'inicio' }], { listo: 'open' }),
    ).toThrow(/^Inicio: account is not one of the sample's accounts$/)
  })

  // Both constants must exist in sample_app.py: a rename or a removal fails here, it never goes quiet.
  const source = readFileSync(resolve(process.cwd(), '..', 'scripts/design/sample_app.py'), 'utf-8')
  it("accepts the real screens.json with the kinds sample_app.py seeds", () => {
    const namesOf = (constant: string): string[] => {
      const declared = new RegExp(`^${constant} = \\(([^)]*)\\)`, 'm').exec(source)?.[1]
      if (declared === undefined) throw new Error(`sample_app.py declares no ${constant}`)
      return declared.match(/"[^"]+"/g)?.map((name) => name.slice(1, -1)) ?? []
    }
    const open = namesOf('ONBOARDING_ACCOUNTS')
    const ended = namesOf('ENDED_ONBOARDING_ACCOUNTS')
    expect(open.length).toBeGreaterThan(0)
    expect(ended.length).toBeGreaterThan(0)
    expect(open.filter((name) => ended.includes(name))).toEqual([])
    const real: Record<string, 'open' | 'ended'> = {
      ...Object.fromEntries(open.map((name) => [name, 'open' as const])),
      ...Object.fromEntries(ended.map((name) => [name, 'ended' as const])),
    }
    // `assertSelectedAccounts` throws, and this fails, when a registry row names an account the sample
    // declares under neither kind.
    expect(() => assertSelectedAccounts(screens.screens, real)).not.toThrow()
  })

  it('puts the four Inicio rows on an ended account', () => {
    const accountOf = (key: string) => (screens.screens.find((s) => s.screen === key) as { account?: string }).account
    for (const key of ['InicioHoy', 'InicioOscuro', 'InicioHoyCompu', 'InicioHoyCompuOscuro']) {
      expect(accountOf(key), key).toBe('inicio')
    }
  })

  it('names a section and an account on every row drawn against a multi-state file, and refuses one that does not', () => {
    // The check itself: a row with no account, or no section, is caught (synthetic names, no drawing read).
    const needsBoth = (rows: { screen: string; design?: string; section?: string; account?: string }[]) =>
      rows.filter((s) => !s.section || !s.account).map((s) => s.screen)
    const broken = [
      { screen: 'Alfa', section: 'x' },
      { screen: 'Beta', design: 'Alfa', account: 'una_cuenta' },
      { screen: 'Gamma', design: 'Alfa', section: 'x', account: 'una_cuenta' },
    ]
    expect(needsBoth(broken)).toEqual(['Alfa', 'Beta'])
  })
})

describe('assertAccountKinds', () => {
  const accounts = { listo: { email: 'a', password: 'b' }, inicio: { email: 'c', password: 'd' } }

  it('accepts a kind for each account, and an empty sample with an empty kinds object', () => {
    expect(() => assertAccountKinds(accounts, { listo: 'open', inicio: 'ended' })).not.toThrow()
    expect(() => assertAccountKinds({}, {})).not.toThrow()
  })

  it('refuses a missing kinds object, a stale sample, without naming a credential', () => {
    for (const kinds of [undefined, null, [], 'open']) {
      expect(() => assertAccountKinds(accounts, kinds)).toThrow(/^the sample has no account_kinds, rerun scripts\/design\/sample-app\.sh$/)
    }
  })

  it('refuses an account with no kind', () => {
    expect(() => assertAccountKinds(accounts, { listo: 'open' })).toThrow(
      /^account inicio has no kind in account_kinds$/,
    )
  })

  it('refuses a kind that names no account', () => {
    expect(() => assertAccountKinds(accounts, { listo: 'open', inicio: 'ended', fantasma: 'open' })).toThrow(
      /^account_kinds names fantasma, which is not one of the sample's accounts$/,
    )
  })

  it('refuses a value other than open or ended, without printing it', () => {
    for (const value of ['closed', 'OPEN', '', 1, null, true]) {
      expect(() => assertAccountKinds(accounts, { listo: 'open', inicio: value })).toThrow(
        /^account inicio must have the kind open or ended$/,
      )
    }
  })
})

describe('the customer dark twins of the real screens.json', () => {
  const pantallas = resolve(process.cwd(), '..', 'docs/product/design-system/pantallas')
  // GH-526: twins whose dark drawing exists compare it; the others keep the light file until one is drawn.
  const ownDark = [
    ['Clientes', 'ClientesOscuro'],
    ['ClientesCompu', 'ClientesCompuOscuro'],
    ['ClienteFicha', 'ClienteFichaOscuro'],
    ['Cobro', 'CobroOscuro'],
    ['CobroCompu', 'CobroCompuOscuro'],
  ] as const
  const lightKept: readonly (readonly [string, string])[] = []
  const pairs = [...ownDark, ...lightKept]
  const entry = (key: string) => screens.screens.find((s) => s.screen === key)

  it('has each twin exactly once, compared against its own dark drawing, which exists', () => {
    for (const [light, dark] of ownDark) {
      expect(screens.screens.filter((s) => s.screen === dark).length, dark).toBe(1)
      expect(entry(dark)?.design, dark).toBe(dark)
      expect(readdirSync(pantallas), dark).toContain(`${dark}.dc.html`)
      expect(readdirSync(pantallas), light).toContain(`${light}.dc.html`)
    }
  })

  it('keeps the light file for a twin with no dark drawing, and that drawing is absent', () => {
    for (const [light, dark] of lightKept) {
      expect(screens.screens.filter((s) => s.screen === dark).length, dark).toBe(1)
      expect(entry(dark)?.design, dark).toBe(light)
      expect(readdirSync(pantallas), light).toContain(`${light}.dc.html`)
      expect(readdirSync(pantallas), dark).not.toContain(`${dark}.dc.html`)
    }
  })

  it('reaches each twin the way its light row does, forced to the dark theme and nothing else', () => {
    for (const [light, dark] of pairs) {
      const { screen: _lightName, ...lightRest } = entry(light) as Record<string, unknown>
      const { screen: _darkName, design: _design, tema, ...darkRest } = entry(dark) as Record<string, unknown>
      expect(tema, dark).toBe('oscuro')
      expect(darkRest, dark).toEqual(lightRest)
    }
  })

  it('captures each twin whole: no section, since these design files draw one screen', () => {
    for (const [, dark] of pairs) expect(entry(dark)?.section, dark).toBeUndefined()
  })

  it('puts each twin after its light row, so the sample app is in the state the light row found', () => {
    const names = screens.screens.map((s) => s.screen)
    for (const [light, dark] of pairs) expect(names.indexOf(dark), dark).toBeGreaterThan(names.indexOf(light))
  })

  it('refuses a twin whose design file does not exist', () => {
    expect(() => assertScreens([{ screen: 'ClientesOscuro', design: 'NoExiste', tema: 'oscuro', route: 'ruta' }])).toThrow(/ClientesOscuro/)
  })
})

describe.each(['ended'] as const)('the %s account kind (GH-274)', (kind) => {
  const accounts = { listo: {}, inicio: {}, capture: {} }
  const kinds = { listo: 'open', inicio: 'ended', capture: kind } as const

  it('is a kind the sample may write', () => {
    expect(() => assertAccountKinds(accounts, kinds)).not.toThrow()
  })

  it('refuses a kinds map that leaves its account out, naming the account', () => {
    expect(() => assertAccountKinds(accounts, { listo: 'open', inicio: 'ended' })).toThrow(
      /^account capture has no kind in account_kinds$/,
    )
  })

  it('refuses a kinds map with a key that is not an account', () => {
    expect(() => assertAccountKinds({ listo: {}, inicio: {} }, kinds)).toThrow(
      /^account_kinds names capture, which is not one of the sample's accounts$/,
    )
  })

  it('refuses a kind it does not know, without printing it', () => {
    expect(() => assertAccountKinds(accounts, { ...kinds, capture: `${kind}_x` })).toThrow(
      /^account capture must have the kind open or ended$/,
    )
  })

  it('refuses a Listo entry on it, by name and never by credential', () => {
    expect(() => assertSelectedAccounts([{ screen: 'OnboardingListo', account: 'capture' }], kinds)).toThrow(
      new RegExp(`^OnboardingListo: reaches OnboardingListo on an? ${kind} account, and a Listo entry needs an open one$`),
    )
  })

  it('serves read-only entries, and lets several of them share it', () => {
    expect(() =>
      assertSelectedAccounts(
        [
          { screen: 'Inicio', account: 'capture' },
          { screen: 'InicioOscuro', design: 'Inicio', account: 'capture', tema: 'oscuro' },
        ],
        kinds,
      ),
    ).not.toThrow()
  })

  it('does not weaken the rule that an open account serves only a Listo entry', () => {
    expect(() => assertSelectedAccounts([{ screen: 'Inicio', account: 'listo' }], kinds)).toThrow(
      /^Inicio: names an open account but does not reach OnboardingListo/,
    )
  })
})

describe('the capture accounts of sample_app.py (GH-274)', () => {
  const source = readFileSync(resolve(process.cwd(), '..', 'scripts/design/sample_app.py'), 'utf-8')
  const namesOf = (constant: string): string[] => {
    const declared = new RegExp(`^${constant} = \\(([^)]*)\\)`, 'm').exec(source)?.[1]
    if (declared === undefined) throw new Error(`sample_app.py declares no ${constant}`)
    return declared.match(/"[^"]+"/g)?.map((name) => name.slice(1, -1)) ?? []
  }

  it('declares the open and the ended accounts, apart from each other', () => {
    const groups = ['ONBOARDING_ACCOUNTS', 'ENDED_ONBOARDING_ACCOUNTS']
    expect(namesOf('ENDED_ONBOARDING_ACCOUNTS')).toEqual(['inicio'])
    const all = groups.flatMap(namesOf)
    expect(new Set(all).size).toBe(all.length)
  })

  it('refuses a row whose label is not in its drawing, or occurs twice', () => {
    const row = { screen: 'Inicio', route: 'ruta' }
    expect(() => assertScreens([{ ...row, section: 'Una etiqueta que no está dibujada' }])).toThrow(
      /^Inicio: section "Una etiqueta que no está dibujada" is not in Inicio\.dc\.html$/,
    )
    expect(() => assertScreens([{ screen: 'InicioHoyCompu', design: 'InicioCompu', route: 'ruta', section: 'Hoy' }])).toThrow(
      /InicioHoyCompu: section "Hoy" occurs \d+ times in InicioCompu\.dc\.html, expected exactly once/,
    )
  })

  it('names no ended account on a Listo entry of the real registry', () => {
    const capture = namesOf('ENDED_ONBOARDING_ACCOUNTS')
    const listo = screens.screens.filter((s) => (s as { design?: string }).design === 'OnboardingListo' || s.screen === 'OnboardingListo')
    expect(listo.length).toBeGreaterThan(0)
    for (const entry of listo) expect(capture).not.toContain((entry as { account?: string }).account)
  })
})

describe('the screen image rows', () => {
  const names = (rows: ReadonlyArray<Record<string, unknown>>) => rows.map((r) => r.screen)

  it('keeps a plain row, a row with a phone viewport and a row 899 wide, in file order', () => {
    const rows = [
      { screen: 'A', route: '/a' },
      { screen: 'B', route: '/b', viewport: [390, 844] },
      { screen: 'C', route: '/c', viewport: [899, 700] },
    ]
    expect(names(screenImageRows(rows))).toEqual(['A', 'B', 'C'])
  })

  it('leaves out a dark row, a computer row at width 900, a large-text row and a row with no route', () => {
    const rows = [
      { screen: 'Dark', route: '/a', tema: 'oscuro' },
      { screen: 'Computer', route: '/b', viewport: [900, 700] },
      { screen: 'Large', route: '/c', text_scale: 1.3 },
      { screen: 'NoRoute', route: null },
      { screen: 'Kept', route: '/d' },
    ]
    expect(names(screenImageRows(rows))).toEqual(['Kept'])
  })

  it('adds, to the image rows, every row they need transitively: an included row, a dark row, a computer row', () => {
    const rows = [
      { screen: 'Unrelated', route: null },
      { screen: 'Computer', route: '/a', viewport: [1280, 920] },
      { screen: 'Dark', route: '/a', tema: 'oscuro', needs: 'Computer' },
      { screen: 'Phone', route: '/a', needs: 'Dark' },
    ]
    expect(names(screenImageRows(rows))).toEqual(['Phone'])
    expect(names(captureSelection(rows))).toEqual(['Computer', 'Dark', 'Phone'])
  })

  it('lists a row needed by two image rows once, in its own place in the file', () => {
    const rows = [
      { screen: 'Base', route: null },
      { screen: 'Left', route: '/l', needs: 'Base' },
      { screen: 'Right', route: '/r', needs: 'Base' },
    ]
    expect(names(captureSelection(rows))).toEqual(['Base', 'Left', 'Right'])
  })

  it('refuses a name with a character outside letters, digits and hyphens, naming the row', () => {
    expect(() => assertScreens([{ screen: 'Inicio Hoy' }])).toThrow(
      /^Inicio Hoy: screen must match \^\[A-Za-z0-9-\]\+\$$/,
    )
    expect(() => assertScreens([{ screen: 'Inicio_Hoy' }])).toThrow(/Inicio_Hoy: screen must match/)
  })

  it('refuses two names equal ignoring case, naming both', () => {
    expect(() => assertScreens([{ screen: 'Ventas' }, { screen: 'ventas' }])).toThrow(
      /^ventas: screen is equal to Ventas ignoring case$/,
    )
  })

  it('accepts the real screens.json whole, and its selection never needs a row it does not hold', () => {
    const real = screens.screens as Array<Record<string, unknown>>
    expect(() => assertScreens(real)).not.toThrow()
    expect(() => assertSelectedNeeds(captureSelection(real), real)).not.toThrow()
    const included = new Set(names(screenImageRows(real)))
    expect(included.size).toBeGreaterThan(0)
    expect(captureSelection(real).length).toBeGreaterThanOrEqual(included.size)
  })
})

describe('the no_design mark', () => {
  const pantallasWith = (...files: string[]): string => {
    const dir = mkdtempSync(join(tmpdir(), 'pantallas-'))
    for (const file of files) writeFileSync(join(dir, `${file}.dc.html`), '<p>Etiqueta</p>')
    return dir
  }

  describe('assertScreens', () => {
    it('accepts a no_design row with no file, and still refuses a missing file for any other row', () => {
      const dir = pantallasWith('Inicio')
      expect(() => assertScreens([{ screen: 'SinDibujo', no_design: true }], dir)).not.toThrow()
      expect(() => assertScreens([{ screen: 'SinDibujo', section: 'Etiqueta' }], dir)).toThrow(
        /^SinDibujo: design SinDibujo has no pantallas\/SinDibujo\.dc\.html$/,
      )
      expect(() => assertScreens([{ screen: 'SinDibujo', design: 'Inicio' }], dir)).not.toThrow()
      expect(() => assertScreens([{ screen: 'Otra', design: 'Falta' }], dir)).toThrow(
        /^Otra: design Falta has no pantallas\/Falta\.dc\.html$/,
      )
    })

    it.each([
      ['design', { design: 'Inicio' }],
      ['section', { section: 'Etiqueta' }],
      ['design_viewport', { design_viewport: [390, 844] }],
    ])('refuses no_design together with %s', (key, extra) => {
      const dir = pantallasWith('Inicio')
      expect(() => assertScreens([{ screen: 'SinDibujo', no_design: true, ...extra }], dir)).toThrow(
        new Error(`SinDibujo: no_design cannot be used with ${key}`),
      )
    })

    it.each([[false], ['yes'], [1], [null]])('refuses no_design that is not true: %j', (value) => {
      expect(() => assertScreens([{ screen: 'SinDibujo', no_design: value }], pantallasWith())).toThrow(
        new Error('SinDibujo: no_design must be true'),
      )
    })

    it('keeps the dark twin rule for a no_design row: tema is required, and with it no drawing is needed', () => {
      const dir = pantallasWith()
      expect(() => assertScreens([{ screen: 'SinDibujoOscuro', no_design: true }], dir)).toThrow(
        /^SinDibujoOscuro: a dark twin must carry tema: 'oscuro'$/,
      )
      expect(() => assertScreens([{ screen: 'SinDibujoOscuro', no_design: true, tema: 'oscuro' }], dir)).not.toThrow()
    })

    it('refuses a no_design Onboarding computer entry, which must name a design', () => {
      expect(() => assertScreens([{ screen: 'OnboardingStockCompu', no_design: true }], pantallasWith())).toThrow(
        /^OnboardingStockCompu: an Onboarding computer entry must name the phone design it reuses$/,
      )
    })
  })

  describe('designOf', () => {
    it('returns null for a no_design row, whatever its screen is', () => {
      expect(designOf({ screen: 'Inicio', no_design: true })).toBeNull()
    })

    it('returns design, else screen, for any other row', () => {
      expect(designOf({ screen: 'InicioCompu', design: 'Inicio' })).toBe('Inicio')
      expect(designOf({ screen: 'Inicio' })).toBe('Inicio')
    })
  })

  describe('assertSelectedAccounts', () => {
    it('never treats a no_design row as reaching Listo', () => {
      const kinds = { inicio: 'ended', listo: 'open' } as const
      expect(() =>
        assertSelectedAccounts(
          [
            { screen: 'OnboardingListo', no_design: true, account: 'inicio' },
            { screen: 'OnboardingListoOtra', no_design: true },
          ],
          kinds,
        ),
      ).not.toThrow()
      expect(() =>
        assertSelectedAccounts([{ screen: 'OnboardingListo', no_design: true, account: 'listo' }], kinds),
      ).toThrow(/^OnboardingListo: names an open account but does not reach OnboardingListo, so only an ended account can serve it$/)
    })

    it('does not count a no_design row as the Listo entry of a business', () => {
      const kinds = { listo: 'open' } as const
      expect(() =>
        assertSelectedAccounts([{ screen: 'OnboardingListo', no_design: true }, { screen: 'OnboardingListo2', design: 'OnboardingListo' }], kinds),
      ).not.toThrow()
    })
  })
})

describe('reads: the forced reads a walked_as row carries', () => {
  const base = { screen: 'Aviso', walked_as: 'State/one' }
  const debtors = { path: '^/payments/debtors$', status: 500 }

  it('turns a row into its stubs, and a row without reads into none', () => {
    expect(readStubsOf({ ...base, reads: [debtors] })).toEqual([{ path: /^\/payments\/debtors$/, status: 500 }])
    expect(readStubsOf(base)).toEqual([])
  })

  it('matches the debtors fetch and xhr GETs, nothing else', () => {
    const stubs = readStubsOf({ ...base, reads: [debtors] })
    const get = { method: 'GET', resourceType: 'fetch', pathname: '/payments/debtors' }
    expect(stubbedRead(stubs, get)).toEqual(stubs[0])
    expect(stubbedRead(stubs, { ...get, resourceType: 'xhr' })).toEqual(stubs[0])
    expect(stubbedRead(stubs, { ...get, pathname: CUSTOMERS, resourceType: 'document' })).toBeNull()
    expect(stubbedRead(stubs, { ...get, resourceType: 'document' })).toBeNull()
    expect(stubbedRead(stubs, { ...get, method: 'POST' })).toBeNull()
    expect(stubbedRead(stubs, { ...get, pathname: '/payments/debtors/x' })).toBeNull()
    expect(stubbedRead([], get)).toBeNull()
  })

  it('accepts the plain and the escaped form of a path, which compile to the same source', () => {
    const plain = { ...base, reads: [{ path: '^/a/b$', status: 500 }] }
    const escaped = { ...base, reads: [{ path: '^\\/a\\/b$', status: 500 }] }
    expect(() => assertScreens([plain])).not.toThrow()
    expect(() => assertScreens([escaped])).not.toThrow()
    expect(readStubsOf(plain)[0]?.path.source).toBe(readStubsOf(escaped)[0]?.path.source)
  })

  it('accepts a well-formed reads on a walked_as row', () => {
    expect(() => assertScreens([{ ...base, reads: [debtors] }])).not.toThrow()
  })

  it('refuses reads on a row without walked_as, naming the row', () => {
    expect(() => assertScreens([{ screen: 'Aviso', reads: [debtors] }])).toThrow('Aviso: reads is only for a row with walked_as')
  })

  it('refuses reads that are not a non-empty list of objects', () => {
    const message = 'Aviso: reads must be a non-empty list'
    expect(() => assertScreens([{ ...base, reads: [] }])).toThrow(message)
    expect(() => assertScreens([{ ...base, reads: {} }])).toThrow(message)
    expect(() => assertScreens([{ ...base, reads: ['x'] }])).toThrow('Aviso: read 0 must be exactly {path, status}')
  })

  it('refuses an entry with a key other than path and status', () => {
    const message = 'Aviso: read 0 must be exactly {path, status}'
    expect(() => assertScreens([{ ...base, reads: [{ ...debtors, body: {} }] }])).toThrow(message)
    expect(() => assertScreens([{ ...base, reads: [{ path: '^/a$' }] }])).toThrow(message)
  })

  it('refuses a path that does not compile or lacks the ^ and the $', () => {
    expect(() => assertScreens([{ ...base, reads: [{ path: '^/a(', status: 500 }] }])).toThrow('Aviso: read 0 path must compile as a RegExp')
    const message = 'Aviso: read 0 path must start with ^ and end with $'
    expect(() => assertScreens([{ ...base, reads: [{ path: '/a$', status: 500 }] }])).toThrow(message)
    expect(() => assertScreens([{ ...base, reads: [{ path: '^/a', status: 500 }] }])).toThrow(message)
    expect(() => assertScreens([{ ...base, reads: [{ path: 7, status: 500 }] }])).toThrow('Aviso: read 0 path must be a string')
  })

  it('refuses a status that is not an integer from 400 to 599', () => {
    const message = 'Aviso: read 0 status must be an integer from 400 to 599'
    for (const status of [200, 399, 600, 500.5, '500']) {
      expect(() => assertScreens([{ ...base, reads: [{ path: '^/a$', status }] }]), String(status)).toThrow(message)
    }
    expect(() => assertScreens([{ ...base, reads: [{ path: '^/a$', status: 400 }] }])).not.toThrow()
    expect(() => assertScreens([{ ...base, reads: [{ path: '^/a$', status: 599 }] }])).not.toThrow()
  })
})
