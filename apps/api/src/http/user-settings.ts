/** Sets "today" for a user whose device hasn't reported a zone yet (ADR 0046). */
const DEFAULT_TIME_ZONE = "America/Sao_Paulo"

/** The zone that sets the user's "today" and current week: the stored one, else the fallback. */
export function resolveTimeZone(timeZone: string | null): string {
  return timeZone ?? DEFAULT_TIME_ZONE
}

/** The user's `YYYY-MM-DD` today, in their stored zone or the fallback. */
export function userToday(timeZone: string | null, now = new Date()): string {
  return getCurrentDateOnly(resolveTimeZone(timeZone), now)
}

/** The `YYYY-MM-DD` date it is in `timeZone` at `now`. */
export function getCurrentDateOnly(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(now)
  const year = parts.find((part) => part.type === "year")?.value
  const month = parts.find((part) => part.type === "month")?.value
  const day = parts.find((part) => part.type === "day")?.value

  if (!year || !month || !day) {
    throw new Error("Unable to derive current date for configured time zone")
  }

  return `${year}-${month}-${day}`
}
