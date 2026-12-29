import type { TFunction } from 'i18next'
import { DATES_TEXT } from '../copy/dates'
/**
 * Formats API dates (`"YYYY-MM-DD"` strings, the business day, ADR-0001) and API
 * months (`"YYYY-MM"`). The front never reads the device's clock, zone or locale here, and
 * never passes an API date to `Date.parse` (plan, invariants): "today" always comes in as a
 * parameter, read from `GET /auth/me`. Every function works on the string's digits alone,
 * except `formatTodayLong`, `formatWeekdayDay` and `formatDateLine` (`relativeDay` is digits only), the ones that build a UTC instant from those digits and read
 * it only in UTC, in the language the screen is shown in (ADR-0049, amendment GH-748).
 */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH_RE = /^(\d{4})-(\d{2})$/

function parseDate(iso: string): { year: string; month: string; day: string } {
  const match = DATE_RE.exec(iso)
  if (match === null) throw new Error(`not an API date: ${iso}`)
  const [, year, month, day] = match
  return { year: year ?? '', month: month ?? '', day: day ?? '' }
}

function splitMonth(month: string): { year: string; monthNumber: number } {
  const match = MONTH_RE.exec(month)
  if (match === null) throw new Error(`not an API month: ${month}`)
  const [, year, monthPart] = match
  const monthNumber = Number(monthPart)
  if (monthNumber < 1 || monthNumber > 12) throw new Error(`not an API month: ${month}`)
  return { year: year ?? '', monthNumber }
}

/** `"2026-10-02"` → `"02/10"`, or `"14/12/2025"` when its year differs from
 * `todayIso`'s. */
export function formatDate(iso: string, todayIso: string): string {
  const { year, month, day } = parseDate(iso)
  const base = `${day}/${month}`
  return year === parseDate(todayIso).year ? base : `${base}/${year}`
}

const ENGLISH = 'en'

/** The part of a date formatter this file reads: a structural type, so the one `Intl` token
 * of the file is the construction below (the locale ban admits exactly one). */
interface LongDateFormatter {
  formatToParts(date: Date): { type: string; value: string }[]
  resolvedOptions(): { locale: string }
}

type DateShape = 'long' | 'weekdayDay'

const formatters = new Map<string, LongDateFormatter>()

/** The formatter of a language tag and shape, cached per both. An unusable tag (`''`,
 * `'en_US'`) gets the English one. The only place a formatter is built. */
function formatterFor(tag: string, shape: DateShape): LongDateFormatter {
  const key = tag.toLowerCase() === 'en-xa' ? ENGLISH : tag
  const cacheKey = `${key}|${shape}`
  const cached = formatters.get(cacheKey)
  if (cached !== undefined) return cached
  let formatter: LongDateFormatter
  try {
    formatter = new Intl.DateTimeFormat(key, {
      weekday: 'long',
      day: 'numeric',
      month: shape === 'long' ? 'long' : undefined,
      timeZone: 'UTC',
    })
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    formatter = formatterFor(ENGLISH, shape)
  }
  formatters.set(cacheKey, formatter)
  return formatter
}

type DatePart = { type: string; value: string }

/** The parts of a date's UTC instant, built from its digits, in `language` and `shape`. */
function partsOf(iso: string, language: string, shape: DateShape): { parts: DatePart[]; spanish: boolean } {
  const { year, month, day } = parseDate(iso)
  const formatter = formatterFor(language, shape)
  const instant = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  return {
    parts: formatter.formatToParts(instant),
    spanish: formatter.resolvedOptions().locale.split('-')[0]?.toLowerCase() === 'es',
  }
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Spanish writes the weekday in lower case and joins it to the date with a comma or a
 * non-breaking space: one plain space after the weekday, and a capital first letter. */
function spanishText(parts: DatePart[]): string {
  const text = parts
    .map((part, index) => (part.type === 'literal' && parts[index - 1]?.type === 'weekday' ? ' ' : part.value))
    .join('')
  return capitalise(text)
}

/** `"2026-10-29"` → `"Jueves 29 de octubre"` in Spanish, `"Thursday, October 29"` in English,
 * the locale's own long form in any other language: weekday, day and month, no year. The
 * names come from `Intl` in `language`, over a UTC instant built from the date's digits, so
 * neither the device's zone nor its locale can move it. */
export function formatTodayLong(iso: string, language: string): string {
  const { parts, spanish } = partsOf(iso, language, 'long')
  return spanish ? spanishText(parts) : parts.map((part) => part.value).join('')
}

/** `"2026-11-24"` → `"Tuesday 24"` in English, `"Martes 24"` in Spanish: the weekday and the
 * day, no month, always in that order. Same `Intl` and UTC instant as `formatTodayLong`. */
export function formatWeekdayDay(iso: string, language: string): string {
  const { parts, spanish } = partsOf(iso, language, 'weekdayDay')
  const weekday = parts.find((part) => part.type === 'weekday')?.value ?? ''
  const day = parts.find((part) => part.type === 'day')?.value ?? ''
  const text = `${weekday} ${day}`
  return spanish ? capitalise(text) : text
}

const WEEKDAY_KEYS = [
  'inicio:weekday.monday',
  'inicio:weekday.tuesday',
  'inicio:weekday.wednesday',
  'inicio:weekday.thursday',
  'inicio:weekday.friday',
  'inicio:weekday.saturday',
  'inicio:weekday.sunday',
] as const

const MONTH_KEYS = [
  'inicio:month.january',
  'inicio:month.february',
  'inicio:month.march',
  'inicio:month.april',
  'inicio:month.may',
  'inicio:month.june',
  'inicio:month.july',
  'inicio:month.august',
  'inicio:month.september',
  'inicio:month.october',
  'inicio:month.november',
  'inicio:month.december',
] as const

/** `"2026-10-29"` → `"Thursday 29 October"`: the weekday, the day with no leading zero and the
 * month, no comma, no year, in that order in every language. The weekday is read in UTC from an
 * instant built from the date's digits, so the device's zone cannot move it. The caller passes its
 * `t`, so both words are resolved on that render and follow a language switch. */
export function formatDateLine(iso: string, t: TFunction): string {
  const { year, month, day } = parseDate(iso)
  if (!isIsoDate(iso)) throw new Error(`not an API date: ${iso}`)
  const sundayFirst = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).getUTCDay()
  const weekdayKey = WEEKDAY_KEYS[(sundayFirst + 6) % 7]
  const monthKey = MONTH_KEYS[Number(month) - 1]
  if (weekdayKey === undefined || monthKey === undefined) throw new Error(`not an API date: ${iso}`)
  return `${t(weekdayKey)} ${Number(day)} ${t(monthKey)}`
}

/** `"2026-10-09"` → `"09/10"`, with no "today" to compare against: for a footer
 * written while signed out (an invitation link), where there is no session to read
 * one from. */
export function formatDateShort(iso: string): string {
  const { day, month } = parseDate(iso)
  return `${day}/${month}`
}

/** A date field's text: `"Today 15/10"` for today, else `formatDate`, so another year shows.
 * Equality is the whole date, so the same day of another year is not today. The caller passes
 * its `t`, so the word "Today" is resolved on that render and follows a language switch. */
export function chipDate(iso: string, todayIso: string, t: TFunction): string {
  return iso === todayIso ? t('common:todayWith', { date: formatDateShort(iso) }) : formatDate(iso, todayIso)
}

/** Always with the year: for a card or a detail with no "today" to compare against. */
export function formatDateLong(iso: string): string {
  const { year, month, day } = parseDate(iso)
  return `${day}/${month}/${year}`
}

/** `"desde el 02/10"`, for a price's "Rige desde". */
export function sinceWhen(iso: string, todayIso: string): string {
  return `desde el ${formatDate(iso, todayIso)}`
}

const MONTH_NAMES = [
  DATES_TEXT.enero, DATES_TEXT.febrero, DATES_TEXT.marzo, DATES_TEXT.abril, DATES_TEXT.mayo, DATES_TEXT.junio,
  DATES_TEXT.julio, DATES_TEXT.agosto, DATES_TEXT.septiembre, DATES_TEXT.octubre, DATES_TEXT.noviembre, DATES_TEXT.diciembre,
]

const SEARCH_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** The month Gastos shows: the first `month` value of the search that is a valid
 * `YYYY-MM`, else the month of `today`. The one reader of `?month=` (future months
 * stay allowed). */
export function parseMonth(search: URLSearchParams, today: string): string {
  const valid = search.getAll('month').find((value) => SEARCH_MONTH_RE.test(value))
  return valid ?? today.slice(0, 7)
}

/** `"2026-10"` → `"Octubre 2026"`, for Gastos's month header. */
export function formatMonthLong(month: string): string {
  const { year, monthNumber } = splitMonth(month)
  return `${MONTH_NAMES[monthNumber - 1]} ${year}`
}

/** The month before or after `month` (`delta` in either direction), for moving
 * between months in Gastos. */
export function shiftMonth(month: string, delta: number): string {
  const { year, monthNumber } = splitMonth(month)
  const total = Number(year) * 12 + (monthNumber - 1) + delta
  const shiftedYear = Math.floor(total / 12)
  const shiftedMonth = ((total % 12) + 12) % 12
  return `${String(shiftedYear).padStart(4, '0')}-${String(shiftedMonth + 1).padStart(2, '0')}`
}

/* ------------------------------------------------------------------ */
/* Periods (plan, invariants): Hoy, Semana, Mes, Fechas' defaults and the form's max   */
/* date are all computed here, on an API date's digits alone, from `me.today`, never  */
/* `new Date()` or `Date.parse`. The day-count conversion below is Howard Hinnant's    */
/* "days from/to civil" algorithm (proleptic Gregorian, integer arithmetic only), the  */
/* same shape used to implement `Date` itself, just without constructing one.         */
/* ------------------------------------------------------------------ */

export interface DateRange {
  start: string
  end: string
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0')
}

function formatIso(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`
}

/** Days since 1970-01-01, proleptic Gregorian, for a `year`/`month`(1-12)/`day`. */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor((y >= 0 ? y : y - 399) / 400)
  const yoe = y - era * 400 // [0, 399]
  const mp = (month + 9) % 12 // [0, 11]: Mar=0 .. Feb=11
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1 // [0, 365]
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy // [0, 146096]
  return era * 146097 + doe - 719468
}

/** The inverse of `daysFromCivil`. */
function civilFromDays(z: number): { year: number; month: number; day: number } {
  const zAdj = z + 719468
  const era = Math.floor((zAdj >= 0 ? zAdj : zAdj - 146096) / 146097)
  const doe = zAdj - era * 146097 // [0, 146096]
  const yoe =
    Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365) // [0, 399]
  const y = yoe + era * 400
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)) // [0, 365]
  const mp = Math.floor((5 * doy + 2) / 153) // [0, 11]
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1 // [1, 31]
  const month = mp < 10 ? mp + 3 : mp - 9 // [1, 12]
  const year = month <= 2 ? y + 1 : y
  return { year, month, day }
}

function addDays(iso: string, delta: number): string {
  const { year, month, day } = parseDate(iso)
  const days = daysFromCivil(Number(year), Number(month), Number(day)) + delta
  const civil = civilFromDays(days)
  return formatIso(civil.year, civil.month, civil.day)
}

type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Monday = 0 .. Sunday = 6, from an API date's digits, with no `Date`. */
function weekday(iso: string): Weekday {
  const { year, month, day } = parseDate(iso)
  const days = daysFromCivil(Number(year), Number(month), Number(day))
  // 1970-01-01 (days = 0) was a Thursday, index 3 in a Monday-first week.
  // The double modulo leaves exactly 0..6.
  return ((((days + 3) % 7) + 7) % 7) as Weekday
}

/** A date as the Expenses list names it: `today`, or its short weekday (0 = Monday .. 6 = Sunday)
 * with `dd/mm`. There is no "yesterday": it is a weekday like any other. */
export type RelativeDay = { kind: 'today' } | { kind: 'weekday'; weekday: Weekday; date: string }

/** `spentOn` relative to `todayIso`, on the digits of both, with no `Date`. */
export function relativeDay(spentOn: string, todayIso: string): RelativeDay {
  if (spentOn === todayIso) return { kind: 'today' }
  return { kind: 'weekday', weekday: weekday(spentOn), date: formatDateShort(spentOn) }
}

/** "Hoy": today to today. */
export function todayRange(todayIso: string): DateRange {
  return { start: todayIso, end: todayIso }
}

/** "Semana": the Monday-to-Sunday week containing `todayIso`. */
export function weekRange(todayIso: string): DateRange {
  const start = addDays(todayIso, -weekday(todayIso))
  const end = addDays(start, 6)
  return { start, end }
}

/** "Mes", and the range Fechas opens with: the calendar month containing `todayIso`,
 * first day to last. */
export function monthRange(todayIso: string): DateRange {
  const { year, month } = parseDate(todayIso)
  const y = Number(year)
  const m = Number(month)
  const start = formatIso(y, m, 1)
  // The day before the first of next month is always this month's last day.
  const nextMonthFirst = m === 12 ? daysFromCivil(y + 1, 1, 1) : daysFromCivil(y, m + 1, 1)
  const lastDay = civilFromDays(nextMonthFirst - 1)
  const end = formatIso(lastDay.year, lastDay.month, lastDay.day)
  return { start, end }
}

/** The form's own date field can never be later than today (sales.md: a sale cannot
 * be dated in the future). */
export function maxSaleDate(todayIso: string): string {
  return todayIso
}

/** Whether `text` is a real calendar day written `YYYY-MM-DD`: the year is at least 1 (the API's
 * `date` has no year 0) and the civil-day arithmetic gives back the same year, month and day, so
 * `2026-02-30` is refused. It never builds a `Date`. */
export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const year = Number(text.slice(0, 4))
  const month = Number(text.slice(5, 7))
  const day = Number(text.slice(8, 10))
  if (year < 1) return false
  const civil = civilFromDays(daysFromCivil(year, month, day))
  return civil.year === year && civil.month === month && civil.day === day
}

/** Whether the ISO day `iso` falls after the business's `today`, both `"YYYY-MM-DD"`: the strings
 * compare in calendar order, so no `Date` is built. The caller checks `iso` is a real day. */
export function isAfterToday(iso: string, today: string): boolean {
  return iso > today
}
