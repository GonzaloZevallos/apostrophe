/**
 * The one way a test builds a `Debtors`: `debtorsOf(over)` spreads the API fixture and then `over`,
 * so a new field of the type lands in the fixture once and every test has it. The fixture's
 * `standing` is a plain string in JSON; `narrowStanding` checks it against `Standing`, so adding or
 * removing a `Standing` value breaks `tsc` here instead of casting the fixture.
 */

import debtorsFixture from '../api/fixtures/debtors.json'
import type { Debtor, DebtorBucket, Debtors, Standing } from '../api/payments'

const STANDING_VALUES: Record<Standing, true> = { owes: true, credit: true, settled: true }

function narrowStanding(value: string): Standing {
  for (const standing of Object.keys(STANDING_VALUES) as Standing[]) {
    if (standing === value) return standing
  }
  throw new Error(`The debtors fixture holds an unknown standing: ${value}`)
}

const BUCKETS: DebtorBucket[] = ['this_week', 'days_8_30', 'over_30']

function narrowBucket(value: string): DebtorBucket {
  const found = BUCKETS.find((bucket) => bucket === value)
  if (found === undefined) throw new Error(`The debtors fixture holds an unknown bucket: ${value}`)
  return found
}

function fixtureDebtors(): Debtors {
  const rows: Debtor[] = debtorsFixture.debtors.map((row) => ({
    ...row,
    standing: narrowStanding(row.standing),
    bucket: narrowBucket(row.bucket),
  }))
  return { ...debtorsFixture, debtors: rows }
}

export function debtorsOf(over: Partial<Debtors> = {}): Debtors {
  return { ...fixtureDebtors(), ...over }
}

export const NO_DEBTORS = debtorsOf({
  total_owed: 0,
  sales_owing_count: 0,
  debtor_count: 0,
  buckets: { this_week: 0, days_8_30: 0, over_30: 0 },
  debtors: [],
})

function firstFixtureDebtor(): Debtor {
  const first = fixtureDebtors().debtors[0]
  if (first === undefined) throw new Error('The debtors fixture holds no debtor')
  return first
}

const BASE_DEBTOR: Debtor = firstFixtureDebtor()

/** One debtor row of the fixture with `over` spread on top, so a new field lands once. */
export function debtorOf(over: Partial<Debtor> = {}): Debtor {
  return { ...BASE_DEBTOR, ...over }
}

/** A debtor with a Customer type and a phone that has digits. */
export const typedDebtorWithPhone: Debtor = debtorOf({
  customer: { id: 11, name: 'Ana Pérez', phone: '+59899123456' },
  customer_type_id: 7,
})

/** A debtor with no phone: the Reminder shares or copies instead of opening WhatsApp. */
export const debtorWithoutPhone: Debtor = debtorOf({
  customer: { id: 12, name: 'Beto Gómez', phone: null },
  customer_type_id: null,
})

/** A 60-character name and nine-digit figures: the widest row the screen has to hold. */
export const longNameDebtor: Debtor = debtorOf({
  customer: { id: 13, name: 'Maria de los Angeles Fernandez de la Vega y Santa Cruz Ortiz', phone: '+59899123457' },
  balance: 123456789,
  still_owing: [{ sale_number: 4, date: '2026-08-01', remaining: 123456789 }],
})

/** A debtor whose sale lines are empty: the Reminder text cannot be built. */
export const unbuiltDebtor: Debtor = debtorOf({
  customer: { id: 14, name: 'Carla Ruiz', phone: '+59899123458' },
  still_owing: [],
})
