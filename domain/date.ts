// Date-only helpers (YYYY-MM-DD); calendar arithmetic runs in UTC so DST never shifts a day

const DAY_MS = 24 * 60 * 60 * 1000

function toUtcMs(date: string): number {
  const [year, month, day] = date.split("-").map(Number)

  return Date.UTC(year, month - 1, day)
}

/** Whether the value is a real calendar date in `YYYY-MM-DD`. */
export function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  return new Date(toUtcMs(value)).toISOString().slice(0, 10) === value
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS)
}
