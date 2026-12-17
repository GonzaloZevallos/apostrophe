/**
 * The fixed copy of Inicio's notices and empty state, registered for
 * `copy/copyLimits.test.ts`. `Inicio.tsx` renders these same bindings.
 */

import { baselineArgs, FIXTURE } from './baselineArgs.ts'
import type * as Self from './inicio.ts'
import type { LimitedCopy } from './limits.ts'
import { COMMON_TEXT } from './common.ts'
import { DATES_TEXT } from './dates.ts'

export const LANGUAGE: 'es' | 'en' = 'en'

export const PINNED_CATALOG_OUT_OF_DATE = 'Your Telegram catalog is out of date'

export const CHECKLIST_REQUIRED = 'Required'
export const CHECKLIST_OPTIONAL = 'Optional'
export const CHECKLIST_DONE = COMMON_TEXT.done
export const STEP_STOCK_ENTRY = 'Add what you have today'
export const STEP_SECOND_USER = 'Invite a partner'

export const LIMITED_COPY: readonly LimitedCopy[] = [
  { kind: 'notice', text: PINNED_CATALOG_OUT_OF_DATE },
  { kind: 'help', text: STEP_STOCK_ENTRY },
  { kind: 'help', text: STEP_SECOND_USER },
]
export const LONG_REFUSALS: readonly string[] = []


const { money: M, date: D, grams: G } = FIXTURE

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({
  'INICIO_TEXT.desde0': [[D]],
  'INICIO_TEXT.sinceDate': [[D]],
  'INICIO_TEXT.n0Promedio12': [['12', M, G]],
})

/** Every text a person reads in this area that is not a named message above, by key. */
export const INICIO_TEXT = {
  loQueTeQueda: 'What you have left',
  desde0: (oldest: string | number) => `since ${oldest}`,
  sinceDate: (owing_since: string | number) => ` · since ${owing_since}`,
  vendisteHoy: 'You sold today',
  vendisteEstaSemana: 'You sold this week',
  vendisteEsteMes: 'You sold this month',
  regalaste: 'You gave away',
  giftsWithoutCost: 'without cost',
  /** The sales subtitle's count and average. Home gives it no amount: `SoldQuantity` writes those after it. Amounts
   * given here follow after " · ", only to render the shape `en.baseline.json` records (it never changes): the committed row
   * renders `12 · average $ 11.000 · 3,5 g`, so the baseline test refuses any copy function without that join. Home passes
   * no amount, and `SoldQuantity` writes the separator between the lead and the amounts. */
  n0Promedio12: (count: string | number, average_sale: string | number, ...sold: (string | number)[]) =>
    [`${count} · average ${average_sale}`, ...sold].join(' · '),
  pendingCostNote: 'includes pending cost',
  /** The weekday words of the date line, index 0 = Monday (the order `formatDateLine` reads). */
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  /** The month words of the date line, index 0 = January: the bindings `formatMonthLong` reads. */
  months: [
    DATES_TEXT.enero, DATES_TEXT.febrero, DATES_TEXT.marzo, DATES_TEXT.abril, DATES_TEXT.mayo, DATES_TEXT.junio,
    DATES_TEXT.julio, DATES_TEXT.agosto, DATES_TEXT.septiembre, DATES_TEXT.octubre, DATES_TEXT.noviembre, DATES_TEXT.diciembre,
  ],
} as const
