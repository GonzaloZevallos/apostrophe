import { describe, expect, test } from 'vitest'
import { COMPUTER_SIZES, RULES, type Rule, type Violation } from '../violation.ts'
import {
  AREA_ISSUES,
  diffOffenders,
  FILES,
  OFFENDERS,
  offendersOfCell,
  parseOffenders,
  type Offender,
} from './index.ts'

/** Every rule's file empty but `rule`'s: the shipped files list real offenders and change with the code. */
function filesWith(rule: Rule, entries: unknown[]): Partial<Record<Rule, unknown>> {
  const empty = Object.fromEntries(RULES.map((name) => [name, []]))
  return { ...FILES, ...empty, [rule]: entries }
}

const violation = (extra: Partial<Violation> = {}): Violation => ({
  screen: 'Entrar',
  size: '320x568',
  theme: 'claro',
  rule: 'touch-target',
  target: 'button:Sign in',
  ...extra,
})

const entry = (extra: Record<string, unknown> = {}) => ({
  screen: 'Entrar',
  rule: 'touch-target',
  target: 'button:Sign in',
  issue: 49,
  ...extra,
})

describe('parseOffenders', () => {
  test('the shipped files parse', () => {
    expect(() => parseOffenders()).not.toThrow()
    expect(OFFENDERS).toEqual(parseOffenders())
  })

  test('an entry without sizes or themes expands into every cell', () => {
    const cells = parseOffenders(filesWith('touch-target', [entry()]))
    expect(cells).toHaveLength(8)
    expect(new Set(cells.map((c) => `${c.size}/${c.theme}`)).size).toBe(8)
  })

  test('an entry without sizes gets exactly the four phone sizes, whether or not its rule may list others', () => {
    const phone = ['320x568', '375x812', '430x932', '246x437']
    for (const [rule, target] of [
      ['touch-target', 'button:Sign in'],
      ['raw-control', 'button:Sign in'],
      ['unreachable', ''],
    ] as const) {
      const cells = parseOffenders(filesWith(rule, [entry({ rule, target })]))
      expect([...new Set(cells.filter((cell) => cell.rule === rule).map((cell) => cell.size))]).toEqual(phone)
    }
  })

  test('a layout rule’s entry may list the four computer sizes', () => {
    const computer = ['1024x700', '1280x620', '1280x920', '1440x900']
    const cells = parseOffenders(filesWith('raw-control', [entry({ rule: 'raw-control', sizes: computer })]))
    expect([...new Set(cells.map((cell) => cell.size))]).toEqual(computer)
  })

  test('an unreachable entry may list a computer size', () => {
    const listed = entry({ rule: 'unreachable', target: '', sizes: ['320x568', '1024x700'] })
    const cells = parseOffenders(filesWith('unreachable', [listed]))
    expect(cells.filter((cell) => cell.rule === 'unreachable').map((cell) => `${cell.size}/${cell.theme}`)).toEqual([
      '320x568/claro',
      '320x568/oscuro',
      '1024x700/claro',
      '1024x700/oscuro',
    ])
  })

  test('refuses a computer size on a rule that is neither a layout rule nor unreachable', () => {
    const listed = entry({ sizes: ['320x568', '1024x700'] })
    expect(() => parseOffenders(filesWith('touch-target', [listed]))).toThrow(
      'touch-target.json #0: touch-target takes no computer size: only a layout rule or unreachable may list one',
    )
  })

  test('listed sizes and themes expand to exactly those cells', () => {
    const cells = parseOffenders(filesWith('touch-target', [entry({ sizes: ['320x568'], themes: ['oscuro'] })]))
    expect(cells).toEqual([{ ...violation({ theme: 'oscuro' }), issue: 49 }])
  })

  test('screens expands into one cell per screen, size and theme', () => {
    const listed = entry({ screen: undefined, screens: ['Entrar', 'InicioHoy'], sizes: ['320x568', '375x812'] })
    const cells = parseOffenders(filesWith('touch-target', [listed]))
    expect(cells.map((c) => `${c.screen}/${c.size}/${c.theme}`)).toEqual([
      'Entrar/320x568/claro',
      'Entrar/320x568/oscuro',
      'Entrar/375x812/claro',
      'Entrar/375x812/oscuro',
      'InicioHoy/320x568/claro',
      'InicioHoy/320x568/oscuro',
      'InicioHoy/375x812/claro',
      'InicioHoy/375x812/oscuro',
    ])
    expect(cells.every((cell) => cell.target === 'button:Sign in' && cell.issue === 49)).toBe(true)
  })

  test('refuses an entry with both screen and screens, or with neither', () => {
    const message = 'touch-target.json #0: give exactly one of screen or screens'
    for (const extra of [{ screens: ['InicioHoy'] }, { screen: undefined }]) {
      expect(() => parseOffenders(filesWith('touch-target', [entry(extra)]))).toThrow(message)
    }
  })

  test('refuses a screens that is empty or not a list', () => {
    for (const screens of [[], 'InicioHoy', null]) {
      expect(() => parseOffenders(filesWith('touch-target', [entry({ screen: undefined, screens })]))).toThrow(
        'touch-target.json #0: screens is not a non-empty list',
      )
    }
  })

  test('refuses an unknown name in screens', () => {
    for (const screens of [['InicioHoy', 'Nope'], [7]]) {
      expect(() => parseOffenders(filesWith('touch-target', [entry({ screen: undefined, screens })]))).toThrow(
        'touch-target.json #0: unknown screen',
      )
    }
  })

  test('refuses a name repeated in screens', () => {
    const repeated = entry({ screen: undefined, screens: ['InicioHoy', 'InicioHoy'] })
    expect(() => parseOffenders(filesWith('touch-target', [repeated]))).toThrow(
      'touch-target.json #0: the same cell is listed twice',
    )
  })

  test('refuses an entry with no issue, a non-integer or a non-positive one', () => {
    for (const issue of [undefined, 0, -3, 1.5, '49', null]) {
      expect(() => parseOffenders(filesWith('touch-target', [entry({ issue })]))).toThrow(/issue/)
    }
  })

  test('refuses an issue outside the fixed area map', () => {
    expect(AREA_ISSUES).toEqual([45, 46, 47, 48, 49, 59, 60, 78, 600, 1859])
    expect(() => parseOffenders(filesWith('touch-target', [entry({ issue: 12 })]))).toThrow(/area map/)
  })

  test('takes a raw-control entry citing its follow-up #1859, and refuses one citing a number beside it', () => {
    const raw = { rule: 'raw-control', target: 'group:L' }
    const parsed = parseOffenders(filesWith('raw-control', [entry({ ...raw, issue: 1859 })]))
    expect(parsed.filter((offender) => offender.rule === 'raw-control').map((offender) => offender.issue)).toContain(1859)
    expect(() => parseOffenders(filesWith('raw-control', [entry({ ...raw, issue: 1860 })]))).toThrow(
      'raw-control.json #0: issue #1860 is not in the area map',
    )
  })

  test('takes a chrome entry citing the chrome follow-up #600, and refuses one citing a number beside it', () => {
    const chrome = { rule: 'chrome-at-load', target: 'chrome:bar' }
    const parsed = parseOffenders(filesWith('chrome-at-load', [entry({ ...chrome, issue: 600 })]))
    // An entry with no sizes or themes lists every cell: all of them cite #600.
    const cells = parsed.filter((offender) => offender.rule === 'chrome-at-load')
    expect(cells).not.toHaveLength(0)
    expect(new Set(cells.map((offender) => offender.issue))).toEqual(new Set([600]))
    expect(() => parseOffenders(filesWith('chrome-at-load', [entry({ ...chrome, issue: 601 })]))).toThrow(
      /#601 is not in the area map/,
    )
  })

  test('refuses an unknown screen, rule, size or theme', () => {
    expect(() => parseOffenders(filesWith('touch-target', [entry({ screen: 'Nope' })]))).toThrow(/screen/)
    expect(() => parseOffenders(filesWith('touch-target', [entry({ rule: 'nope' })]))).toThrow(/rule/)
    expect(() => parseOffenders(filesWith('touch-target', [entry({ sizes: ['100x100'] })]))).toThrow(/sizes/)
    expect(() => parseOffenders(filesWith('touch-target', [entry({ themes: ['sepia'] })]))).toThrow(/themes/)
  })

  test('refuses a rule that sits in another rule’s file', () => {
    expect(() => parseOffenders(filesWith('input-font', [entry()]))).toThrow(/file of input-font/)
  })

  test('a page rule has an empty target and an element rule a non-empty one', () => {
    expect(() =>
      parseOffenders(filesWith('h-scroll', [entry({ rule: 'h-scroll', target: 'main' })])),
    ).toThrow(/page rule/)
    expect(() => parseOffenders(filesWith('touch-target', [entry({ target: '' })]))).toThrow(/element rule/)
    expect(parseOffenders(filesWith('h-scroll', [entry({ rule: 'h-scroll', target: '', issue: 59 })]))).toHaveLength(8)
  })

  test('an entry may carry a reason, and every cell it expands to keeps it', () => {
    const cells = parseOffenders(filesWith('touch-target', [entry({ reason: 'the button measures 40x30' })]))
    expect(cells).toHaveLength(8)
    expect(cells.every((cell) => cell.reason === 'the button measures 40x30')).toBe(true)
    expect(parseOffenders(filesWith('touch-target', [entry()]))[0]).not.toHaveProperty('reason')
  })

  test('refuses a reason that is empty, blank or not a string', () => {
    for (const reason of ['', '   ', 7, null, ['x']]) {
      expect(() => parseOffenders(filesWith('touch-target', [entry({ reason })]))).toThrow(
        /touch-target\.json #0: reason is not a non-empty string/,
      )
    }
  })

  test('refuses a key outside the entry’s own', () => {
    expect(() => parseOffenders(filesWith('touch-target', [entry({ note: 'x' })]))).toThrow(
      /touch-target\.json #0: unknown key note/,
    )
  })

  test('refuses two entries that expand to the same cell', () => {
    expect(() =>
      parseOffenders(filesWith('touch-target', [entry(), entry({ sizes: ['320x568'] })])),
    ).toThrow(/twice/)
  })
})

describe('diffOffenders', () => {
  const listed: Offender = { ...violation(), issue: 49 }

  test('a listed failure is allowed and leaves nothing over', () => {
    expect(diffOffenders([listed], [violation()])).toEqual({ unlisted: [], fixedButListed: [] })
  })

  test('a new offender is unlisted', () => {
    const fresh = violation({ target: 'button:Otro' })
    expect(diffOffenders([listed], [violation(), fresh]).unlisted).toEqual([fresh])
  })

  test('a fixed entry left listed is reported', () => {
    expect(diffOffenders([listed], []).fixedButListed).toEqual([listed])
  })

  test('matches on all five fields: any one differing is a new offender and a fixed entry', () => {
    const variants: Partial<Violation>[] = [
      { screen: 'Home' },
      { size: '375x812' },
      { theme: 'oscuro' },
      { rule: 'input-font' },
      { target: 'button:Entra' },
    ]
    for (const variant of variants) {
      const diff = diffOffenders([listed], [violation(variant)])
      expect(diff.unlisted).toHaveLength(1)
      expect(diff.fixedButListed).toEqual([listed])
    }
  })

  test('the same failure reported twice counts once', () => {
    const fresh = violation({ target: 'button:Otro' })
    expect(diffOffenders([], [fresh, fresh]).unlisted).toEqual([fresh])
  })
})

describe('offendersOfCell', () => {
  test('keeps only the entries of one screen, size and theme', () => {
    const cells = parseOffenders(filesWith('touch-target', [entry()]))
    const mine = offendersOfCell(cells, { screen: 'Entrar', size: '375x812', theme: 'oscuro' })
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({ size: '375x812', theme: 'oscuro' })
    expect(offendersOfCell(cells, { screen: 'Home', size: '375x812', theme: 'oscuro' })).toEqual([])
  })
})

describe('tabular-figures is fixed, never listed', () => {
  const figure = entry({ rule: 'tabular-figures', target: 'span:$ #' })

  test('refuses an entry for it, in its own file or in another rule’s', () => {
    const message = 'tabular-figures has no offenders file; fix the figure, never list it'
    expect(() => parseOffenders({ ...filesWith('touch-target', []), 'tabular-figures': [figure] })).toThrow(message)
    expect(() => parseOffenders(filesWith('touch-target', [figure]))).toThrow(message)
  })

  test('has no offenders file, and the shipped table holds none for it', () => {
    const names = Object.keys(import.meta.glob('./*.json', { eager: true }))
    expect(names).not.toContain('./tabular-figures.json')
    expect(Object.keys(FILES)).not.toContain('tabular-figures')
    expect(OFFENDERS.filter((offender) => offender.rule === 'tabular-figures')).toEqual([])
  })
})

describe('the offender files', () => {
  const files = import.meta.glob('./*.json', { eager: true })

  test('there is a file for every rule and none for a rule that does not exist', () => {
    const names = Object.keys(files)
      .map((path) => path.replace(/^\.\//, '').replace(/\.json$/, ''))
      .sort()
    expect(names).toEqual([...RULES].sort())
  })

  test('the table holds one entry per rule', () => {
    expect(Object.keys(FILES).sort()).toEqual([...RULES].sort())
  })
})

/**
 * The rows new to the screens registry whose real cells came in with the change that added
 * them (`docs/product/gate.md`, "Una fila nueva del registro trae sus celdas"). Each states the
 * fault its entries observed. When an area issue removes a screen's last entry, its name goes.
 */
const NEW_ROW_SCREENS: readonly string[] = []

/** The cells of `screen` that state no fault. */
function withoutReason(offenders: readonly Offender[], screen: string): Offender[] {
  return offenders.filter(
    (offender) => offender.screen === screen && (offender.reason === undefined || offender.reason.trim() === ''),
  )
}

describe('the offenders of a row new to the registry', () => {
  test('the check names the cells that state no fault', () => {
    const stated: Offender = { ...violation({ screen: 'InicioChecklist' }), issue: 45, reason: 'measures 40x30' }
    const silent: Offender = { ...stated, target: 'button:Other' }
    delete silent.reason
    const blank: Offender = { ...stated, target: 'button:Blank', reason: '  ' }
    expect(withoutReason([stated, silent, blank], 'InicioChecklist')).toEqual([silent, blank])
    expect(withoutReason([silent], 'InicioImportado')).toEqual([])
  })

  for (const screen of NEW_ROW_SCREENS) {
    test(`${screen} is listed`, () => {
      expect(OFFENDERS.some((offender) => offender.screen === screen)).toBe(true)
    })

    test(`every ${screen} entry states the fault the check observed`, () => {
      expect(withoutReason(OFFENDERS, screen)).toEqual([])
    })
  }
})

/**
 * Collect's walked sheet states: the sheet draws them (ADR-0062), so the faults of its own markup
 * are fixed, not listed. The one exception is Save's `pending-state`: a pending state needs a
 * word the idle button does not say, and this change adds no visible text.
 */
const COLLECT_SHEET_STATES = ['Cobro', 'CobroDesdeClientes', 'CobroDesdeInicio']

/** The entries that name one of `screens`, other than the allowed `pending-state` of Save. */
function sheetEntries(offenders: readonly Offender[], screens: readonly string[]): Offender[] {
  return offenders.filter(
    (offender) =>
      screens.includes(offender.screen) && !(offender.rule === 'pending-state' && offender.target === 'button:Save'),
  )
}

describe("Collect's walked sheet states", () => {
  test('no entry names them but the pending state of Save', () => {
    expect(sheetEntries(OFFENDERS, COLLECT_SHEET_STATES)).toEqual([])
  })

  test('the check rejects an entry that does name one of them', () => {
    const listed: Offender = { ...violation({ screen: 'CobroDesdeClientes', rule: 'autocomplete', target: 'textbox:Amount' }), issue: 46 }
    const pending: Offender = { ...listed, rule: 'pending-state', target: 'button:Save' }
    expect(sheetEntries([listed, pending], COLLECT_SHEET_STATES)).toEqual([listed])
    expect(sheetEntries([{ ...listed, screen: 'Entrar' }], COLLECT_SHEET_STATES)).toEqual([])
  })
})

/** The cells listed at a computer size. */
function computerCells(offenders: readonly Offender[]): Offender[] {
  return offenders.filter((offender) => COMPUTER_SIZES.some((size) => size === offender.size))
}

/** No walk visits a computer size yet. The part that adds the computer walk removes this block. */
describe('no computer cell is listed yet', () => {
  test('the shipped files hold none', () => {
    expect(computerCells(OFFENDERS)).toEqual([])
  })

  test('the check names a cell listed at a computer size', () => {
    const phone: Offender = { ...violation({ rule: 'raw-control' }), issue: 49 }
    const computer: Offender = { ...phone, size: '1440x900' }
    expect(computerCells([phone, computer])).toEqual([computer])
  })
})
