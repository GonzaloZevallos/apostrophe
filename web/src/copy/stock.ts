/** The fixed English of the stock entry form and the entries list that is always on
 * screen: help lines, the preview line and the empty state. The screens render these
 * same bindings, and `LIMITED_COPY` lists them for `copy/copyLimits.test.ts`, which
 * measures each with `SAMPLES` (never fixture or API data). */

import { baselineArgs, FIXTURE } from './baselineArgs.ts'
import type * as Self from './stock.ts'
import { SAMPLES, type LimitedCopy } from './limits.ts'
import { COMMON_TEXT } from './common.ts'
import { UNIT_TEXT, type UnitKey } from './units.ts'

export const LANGUAGE: 'es' | 'en' = 'en'

export const COST_REQUIRED_HELP = 'Required for a purchase'

/** The locked (Onboarding) form's line under the cost: the cost is optional and, left out,
 * the lot costs nothing (the entry is posted without `total_cost`). `zero` is the business's
 * zero amount, already formatted (`useMoney().money(0)`). */
export function openingCostHint(zero: string): string {
  return `Optional · if you leave it out, the lot costs ${zero}`
}

/** The refusal of a bad grams amount, shared by the price, stock entry and withdrawal forms. */
export const GRAMS_INVALID = 'Check the grams entered'

/** The grams on hand under the variety picker; `grams` is already formatted from what
 * the API answered (`formatGrams`), so the registry can measure it with `SAMPLES.grams`. */
export function onHandHelp(grams: string): string {
  return `It has ${grams} today`
}

/** The per-gram cost previewed while typing; `perGram` is the front's preview, already
 * formatted (`money.money`), so the registry can measure it with `SAMPLES.amount`. */
export function perGramPreview(perGram: string): string {
  return `It comes to ${perGram} per gram`
}

/**
 * The cost of one `unit` of a Product previewed while typing; `amount` is the front's preview,
 * already formatted. The Unit's lowercase word comes only from `UNIT_TEXT[unit].nameLower()`:
 * the reader takes a Unit, never a bare word.
 */
export function unitCostPreview(amount: string, unit: UnitKey): string {
  return `It comes to ${amount} per ${UNIT_TEXT[unit].nameLower()}`
}

export const LONG_REFUSALS: readonly string[] = []

const { money: M, zero: Z, date: D, grams: G } = FIXTURE

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({
  onHandHelp: [[G]],
  openingCostHint: [[Z]],
  perGramPreview: [[M]],
  unitCostPreview: [
    [M, 'unit'],
    [M, 'gram'],
    [M, 'kilogram'],
    [M, 'liter'],
    [M, 'milliliter'],
    [M, 'meter'],
    [M, 'centimeter'],
  ],
  'STOCK_TEXT.noGramsSince': [[D]],
  'STOCK_TEXT.outSince': [[D]],
  'STOCK_TEXT.warnBelow': [[G]],
  'STOCK_TEXT.daysLeft': [[0], [1], [2]],
  'STOCK_TEXT.warningLow': [[G]],
  'STOCK_TEXT.warnMeBelow': [[G]],
  'STOCK_TEXT.borrasLaEntradaDel': [[D, 'Rosa', G]],
  'STOCK_TEXT.variedadYGramos0': [['2']],
  'STOCK_TEXT.variedad0': [['2']],
  'STOCK_TEXT.gramos0': [['2']],
  'STOCK_TEXT.quitarVariedad0': [['2']],
  'STOCK_TEXT.borrasElRetiroDel': [['Marketing', D, '3\u00a0u · 2\u00a0kg']],
  'STOCK_TEXT.deleteWithdrawalWithoutQuantity': [['Marketing', D]],
  'STOCK_TEXT.onHandToday': [['2,50', 'kg']],
  'STOCK_TEXT.summaryUnitCostWithDate': [[M]],
  'STOCK_TEXT.recordButton': [['2,50', 'Rosa']],
  'STOCK_TEXT.costPerUnit': [[M, 'g']],
  'STOCK_TEXT.deleteEntryWithoutQuantity': [[D, 'Rosa']],
})

/** Every text a person reads in this area that is not a named message above, by key. */
export const STOCK_TEXT = {
  statusNoEntries: 'no entries',
  statusSoldOut: 'sold out',
  statusSoldOutMany: 'sold out',
  statusLow: 'low',
  statusLowMany: 'low',
  statusOk: 'ok',
  varietyOne: 'product',
  varietyMany: 'products',
  allOkSuffix: ' · all ok',
  firstEntry: 'Add its first entry',
  noGrams: 'No grams',
  noGramsSince: (date: string) => `No grams since ${date}`,
  out: 'Out',
  outSince: (date: string) => `Out since ${date}`,
  warnBelowThreshold: 'You are warned below the threshold',
  warnBelow: (grams: string) => `You are warned below ${grams}`,
  atPace: 'At the pace of the last 30 days',
  daysLeft: (days: number) => `${days} days`,
  warningLow: (grams: string) => `Warning: ${grams} left`,
  warnMeBelow: (grams: string) => `Warn me below ${grams}`,
  nuevaEntrada: 'New entry',
  editarEntrada: 'Edit entry',
  descartasLaEntrada: 'Discard the entry?',
  sinCosto: 'No cost',
  borrar: 'Delete',
  antesDeBorrar: 'Before deleting',
  borrasLaEntradaDel: (today: string | number, variety_id: string | number, grams: string | number) => `Delete the ${today} entry of ${variety_id}, ${grams}? ${COMMON_TEXT.cannotUndo}`,
  guardasLosCambios: 'Save the changes?',
  estoActualizaLaEntrada: 'This updates the entry.',
  siGuardar: 'Yes, save',
  noSeguirEditando: COMMON_TEXT.noKeepEditing,
  costoTotal: 'Total cost',
  origen: 'Origin',
  guardaLaEntrada: 'Save the entry',
  borrarEntrada: 'Delete entry',
  motivo: 'Reason',
  variedadYGramos: 'Product and grams',
  variedadYGramos0: (arg1: string | number) => `Product and grams ${arg1}`,
  variedad0: (arg1: string | number) => `Product ${arg1}`,
  gramos0: (arg1: string | number) => `Grams ${arg1}`,
  quitarVariedad0: (arg1: string | number) => `Remove product ${arg1}`,
  guardaElRetiro: 'Save the withdrawal',
  estoActualizaElRetiro: 'This updates the withdrawal and the lots after it.',
  descartasElRetiro: 'Discard the withdrawal?',
  sePierdeLoQue: 'What you changed is lost: the withdrawal stays as it was.',
  unaCompraNecesitaUn: 'A purchase needs a total cost',
  unAjusteNegativoNo: 'A negative adjustment carries no cost',
  retiroEliminado: 'Withdrawal deleted',
  borrasElRetiroDel: (reason: string | number, date: string | number, quantity: string | number) => `Delete the ${reason} withdrawal from ${date}? ${quantity} go back to stock.`,
  deleteWithdrawalWithoutQuantity: (reason: string | number, date: string | number) => `Delete the ${reason} withdrawal from ${date}? What it took goes back to stock.`,
  withdrawalTotalLabel: 'Total',
  retiroGuardado: 'Withdrawal saved',
  oneLess: 'One less',
  oneMore: 'One more',
  entryTitle: 'Stock came in',
  entryTitleEditing: 'Edit stock entry',
  labelWhatCame: 'What came in',
  labelHowMuch: 'How much',
  labelWhereFrom: 'Where from',
  labelHowMuchPaid: 'How much you paid',
  costRequiredTag: '(required for a purchase)',
  onHandToday: (quantity: string, unit: string) => `Has ${quantity} ${unit} today`,
  summaryUnitCostWithDate: (amount: string) => `That is ${amount} each · date: today`,
  summaryDateToday: 'Date: today',
  dateRowLabel: COMMON_TEXT.date,
  dateRowName: 'Entry date',
  errorDateFuture: 'That date is after today. Pick today or an earlier day.',
  errorQuantity: 'Enter a quantity above 0.',
  errorQuantityZero: 'The quantity cannot be 0.',
  errorCostRequired: 'A purchase needs the amount you paid.',
  errorCostNotAllowed: 'A negative adjustment carries no cost.',
  errorCost: 'Enter an amount of 0 or more.',
  errorProduct: 'Choose what came in.',
  recordButton: (quantity: string, product: string) => `Record · ${quantity} ${product} in`,
  recordEntry: 'Record entry',
  saveChanges: 'Save changes',
  deleteEntry: 'Delete entry',
  /** The cost of one unit of a Product: `abbr` is its Unit's abbreviation, written after a slash. */
  costPerUnit: (price: string, abbr: string) => `${price}/${abbr}`,
  /** The entry's delete sentence when its quantity cannot be shown. */
  deleteEntryWithoutQuantity: (date: string, name: string) => `Delete the ${date} entry of ${name}? ${COMMON_TEXT.cannotUndo}`,
  quantityCantBeShown: 'Quantity cannot be shown',
} as const

/** Checked by `copy/copyLimits.test.ts`: placeholders filled from `SAMPLES`. */
export const LIMITED_COPY: readonly LimitedCopy[] = [
  { kind: 'help', text: COST_REQUIRED_HELP },
  { kind: 'help', text: openingCostHint(SAMPLES.amount) },
  { kind: 'help', text: GRAMS_INVALID },
  { kind: 'help', text: onHandHelp(SAMPLES.grams) },
  { kind: 'help', text: perGramPreview(SAMPLES.amount) },
  { kind: 'help', text: STOCK_TEXT.entryTitle },
  { kind: 'help', text: STOCK_TEXT.entryTitleEditing },
  { kind: 'help', text: STOCK_TEXT.labelWhatCame },
  { kind: 'help', text: STOCK_TEXT.labelHowMuch },
  { kind: 'help', text: STOCK_TEXT.labelWhereFrom },
  { kind: 'help', text: STOCK_TEXT.labelHowMuchPaid },
  { kind: 'help', text: STOCK_TEXT.costRequiredTag },
  { kind: 'help', text: STOCK_TEXT.onHandToday(SAMPLES.quantity, SAMPLES.name) },
  { kind: 'help', text: STOCK_TEXT.summaryUnitCostWithDate(SAMPLES.amount) },
  { kind: 'help', text: STOCK_TEXT.summaryDateToday },
  { kind: 'help', text: STOCK_TEXT.dateRowLabel },
  { kind: 'help', text: STOCK_TEXT.dateRowName },
  { kind: 'notice', text: STOCK_TEXT.errorDateFuture },
  { kind: 'notice', text: STOCK_TEXT.errorQuantity },
  { kind: 'notice', text: STOCK_TEXT.errorQuantityZero },
  { kind: 'notice', text: STOCK_TEXT.errorCostRequired },
  { kind: 'notice', text: STOCK_TEXT.errorCostNotAllowed },
  { kind: 'notice', text: STOCK_TEXT.errorCost },
  { kind: 'notice', text: STOCK_TEXT.errorProduct },
  // The one button that carries data: the owner allowed it as a named exception to the button
  // limit (GH-1049); no limit kind covers a button, so it is measured as the nearest, `help`.
  { kind: 'help', text: STOCK_TEXT.recordButton(SAMPLES.quantity, SAMPLES.name) },
  { kind: 'help', text: STOCK_TEXT.recordEntry },
  { kind: 'help', text: STOCK_TEXT.saveChanges },
  { kind: 'help', text: STOCK_TEXT.deleteEntry },
]
