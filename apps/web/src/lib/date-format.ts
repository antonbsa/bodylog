import type { Language } from "@contracts/auth"
import { INTL_LOCALES } from "@/lib/language"

type DateFormatOptions = Omit<Intl.DateTimeFormatOptions, "timeZone">

const formatters = new Map<string, Intl.DateTimeFormat>()

/** Formats the UTC calendar day an ISO date names, so no time zone shifts it. */
function dateFormatter(
  language: Language,
  options: DateFormatOptions,
): Intl.DateTimeFormat {
  const cacheKey = `${language}:${JSON.stringify(options)}`
  let formatter = formatters.get(cacheKey)

  if (!formatter) {
    formatter = new Intl.DateTimeFormat(INTL_LOCALES[language], {
      ...options,
      timeZone: "UTC",
    })
    formatters.set(cacheKey, formatter)
  }

  return formatter
}

function utcDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`)
}

const NUMERIC_DATE: DateFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
}

/** A numeric date with a two-digit day and month in every language; `es` would otherwise drop the leading zero. */
function formatNumericDate(
  language: Language,
  options: DateFormatOptions,
  value: string,
): string {
  return dateFormatter(language, options)
    .formatToParts(utcDate(value))
    .map((part) =>
      part.type === "day" || part.type === "month"
        ? part.value.padStart(2, "0")
        : part.value,
    )
    .join("")
}

/** The full numeric date in the language's order, such as "11/12/2026" in `en` and "12/11/2026" in `pt-BR`. */
export function formatDisplayDateFromIso(
  language: Language,
  value: string,
): string {
  return formatNumericDate(language, NUMERIC_DATE, value)
}

/** ISO date of a `Date`'s local calendar day (never `toISOString()`, which shifts by time zone). */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

/** Local-midnight `Date` of an ISO date, for calendar widgets. */
export function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number)

  return new Date(year, month - 1, day)
}

/** First and last ISO date of the month containing `date` (local calendar). */
export function getMonthRange(date: Date): { from: string; to: string } {
  const year = date.getFullYear()
  const month = date.getMonth()

  return {
    from: toIsoDate(new Date(year, month, 1)),
    to: toIsoDate(new Date(year, month + 1, 0)),
  }
}

export function getTodayIsoDate(): string {
  return toIsoDate(new Date())
}

/** The ISO date a typed numeric date means, read in the language's day/month order; null when it isn't a real date. */
export function parseDisplayDate(
  language: Language,
  value: string,
): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim())

  if (!match) {
    return null
  }

  const order = dateFormatter(language, NUMERIC_DATE)
    .formatToParts(utcDate("2026-11-12"))
    .flatMap((part) =>
      part.type === "day" || part.type === "month" || part.type === "year"
        ? [part.type]
        : [],
    )
  const fields = Object.fromEntries(
    order.map((type, index) => [type, match[index + 1]]),
  ) as Record<"day" | "month" | "year", string>
  const { day, month, year } = fields
  const isoDate = `${year}-${month}-${day}`
  const parsedDate = utcDate(isoDate)

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.getUTCFullYear() !== Number(year) ||
    parsedDate.getUTCMonth() + 1 !== Number(month) ||
    parsedDate.getUTCDate() !== Number(day)
  ) {
    return null
  }

  return isoDate
}

/** A short name from `Intl` without the abbreviation dot pt-BR adds ("qui." becomes "qui"), which keeps compact labels compact. */
function shortName(
  language: Language,
  field: "month" | "weekday",
  value: string,
): string {
  return dateFormatter(language, { [field]: "short" })
    .format(utcDate(value))
    .replace(/\.$/, "")
}

/** Whether the language writes the month before the day in a short date ("Nov 12" in `en`, "12 nov" in `pt-BR` and `es`). */
function isMonthFirst(language: Language): boolean {
  return (
    dateFormatter(language, { day: "numeric", month: "short" })
      .formatToParts(utcDate("2026-11-12"))
      .findIndex((part) => part.type === "month") === 0
  )
}

/** "12 nov" in `pt-BR` and `es`, "Nov 12" in `en`: the language's own order, without "de" or dots. */
function shortDayMonth(language: Language, value: string): string {
  const day = String(utcDate(value).getUTCDate())
  const month = shortName(language, "month", value)

  return isMonthFirst(language) ? `${month} ${day}` : `${day} ${month}`
}

/** Short label such as "Thu, Nov 12" or "qui, 12 nov". */
export function formatDayLabel(language: Language, value: string): string {
  return `${shortName(language, "weekday", value)}, ${shortDayMonth(language, value)}`
}

/** Week range such as "Nov 9–15" or "30 nov – 6 dez", spelling both months across a month end. */
export function formatWeekRange(
  language: Language,
  startDate: string,
  endDate: string,
): string {
  const start = shortDayMonth(language, startDate)
  const end = shortDayMonth(language, endDate)
  const sameMonth =
    shortName(language, "month", startDate) ===
    shortName(language, "month", endDate)

  if (!sameMonth) {
    return `${start} – ${end}`
  }

  const days = `${utcDate(startDate).getUTCDate()}–${utcDate(endDate).getUTCDate()}`
  const month = shortName(language, "month", startDate)

  return isMonthFirst(language) ? `${month} ${days}` : `${days} ${month}`
}

/** Chart axis label: "Nov 12", or "Nov 26" (month and two-digit year) for a long range. */
export function formatAxisDate(
  language: Language,
  value: string,
  long: boolean,
): string {
  return long
    ? `${shortName(language, "month", value)} ${String(utcDate(value).getUTCFullYear()).slice(2)}`
    : shortDayMonth(language, value)
}

/** "Nov 2026" or "nov 2026". */
export function formatMonthYear(language: Language, value: string): string {
  return `${shortName(language, "month", value)} ${value.slice(0, 4)}`
}

/** "Nov 12", or the full numeric date for a year other than `today`'s. */
export function formatPastDate(
  language: Language,
  value: string,
  today: string,
): string {
  return value.slice(0, 4) === today.slice(0, 4)
    ? shortDayMonth(language, value)
    : formatDisplayDateFromIso(language, value)
}

/** Day and month in the language's order, such as "11/12" in `en` and "12/11" in `pt-BR`, for dialogs, toasts and row labels. */
export function formatDayMonth(language: Language, value: string): string {
  return formatNumericDate(
    language,
    { day: "2-digit", month: "2-digit" },
    value,
  )
}

/** List row label such as "Mon 11/09" or "seg. 09/11". */
export function formatRowDate(language: Language, value: string): string {
  return `${shortName(language, "weekday", value)} ${formatDayMonth(language, value)}`
}

/** Accepts only a real ISO date that is not in the future. */
export function isPastOrTodayIsoDate(value: string | null): value is string {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const parsed = new Date(`${value}T00:00:00.000Z`)

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value &&
    value <= getTodayIsoDate()
  )
}
