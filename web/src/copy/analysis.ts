/**
 * The fixed lines of Análisis (empty states and help lines), registered for
 * `copy/copyLimits.test.ts`. `Analisis.tsx` renders these same bindings.
 */

import { baselineArgs, FIXTURE } from './baselineArgs.ts'
import type * as Self from './analysis.ts'
import { INICIO_TEXT } from './inicio.ts'
import { SAMPLES, type LimitedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'

export const VARIETY_TOTAL_NOTE = 'The product table adds up the sales of the month without shipping.'
export const SINCE_FIRST_RECORD_LABEL =
  'Moved since your first record, not the money you have in cash'
export const PURCHASES_NOTE = 'Kept apart, added in Stock'
export const NO_BEST_WEEK_LINE = 'None stood out'

export const COST_OF_GOODS_LABEL = 'Cost of goods sold'
export const SHORTFALL_LABEL = 'Stock shortfall'
const PENDING_ONLY = `${SAMPLES.grams} without cost`
const AMOUNT_AND_PENDING = `${SAMPLES.amount} and ${SAMPLES.grams} without cost`

export const LIMITED_COPY: readonly LimitedCopy[] = [
  { kind: 'help', text: VARIETY_TOTAL_NOTE },
  { kind: 'help', text: SINCE_FIRST_RECORD_LABEL },
  { kind: 'help', text: PURCHASES_NOTE },
  { kind: 'help', text: NO_BEST_WEEK_LINE },
  // The cost lines on the rows, the month header and "Since the first record"
  // (`rowCostParts` / `amountParts`): each label with its longest form, a fully pending one reading
  // only its grams. A withdrawal reason's line is named by the business, so it is sampled with the
  // longest name (`SAMPLES.name`), not with a fixed word.
  ...[COST_OF_GOODS_LABEL, SHORTFALL_LABEL, SAMPLES.name].flatMap(
    (label): LimitedCopy[] => [
      { kind: 'help', text: `${label} ${PENDING_ONLY}` },
      { kind: 'help', text: `${label} ${AMOUNT_AND_PENDING}` },
    ],
  ),
]
export const LONG_REFUSALS: readonly string[] = []


const { grams: G } = FIXTURE
/** Two Units, each with its non-breaking space, in the order the list gives them. */
const MIXED = '1,5\u00a0kg · 3\u00a0u'

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({
  'ANALYSIS_TEXT.porcentaje': [['35']],
  'ANALYSIS_TEXT.pendingSuffix': [[G], [MIXED]],
  'ANALYSIS_TEXT.noCostAlone': [[G], [MIXED]],
})

/** Every text a person reads in this area that is not a named message above, by key. */
export const ANALYSIS_TEXT = {
  vendisteEnElMes: 'You sold in the month',
  ventaPromedio: 'Average sale',
  compras: 'Purchases',
  vendidos: ' sold · ',
  regalados: ' given away',
  /** The same words as Home's (`copyOwnership`: one home per value); read, never edited here. */
  regalaste: INICIO_TEXT.regalaste,
  vendido: 'Sold',
  margenPromedio: ' · average margin',
  porcentaje: (percent: number | string) => `${percent}%`,
  porVariedad: 'By product',
  delMes: '% of the month',
  costo: 'cost ',
  margen: 'margin ',
  parte: 'Part',
  gramosRegalo: 'Gift grams',
  costLabel: 'Cost',
  margen2: 'Margin',
  semanaASemanaUltimas: 'Week by week · last 8',
  gastos: 'expenses ',
  ganancia: 'profit ',
  caja: 'cash ',
  mesAMesUltimos: 'Month by month · last 12',
  porDiaDeLa: 'By day of the week',
  ventas: ' sales',
  gastosDelMes: 'Expenses of the month',
  gastosDesdeElPrimer: 'Expenses since the first record',
  mejorSemana: 'Best week',
  mejorDia: 'Best day',
  lun: 'Mon',
  mar: 'Tue',
  mie: 'Wed',
  jue: 'Thu',
  vie: 'Fri',
  sab: 'Sat',
  dom: 'Sun',
  pendingSuffix: (grams: string) => ` and ${grams} without cost`,
  noCostAlone: (grams: string) => `${grams} without cost`,
  bestInTable: 'best',
} as const
