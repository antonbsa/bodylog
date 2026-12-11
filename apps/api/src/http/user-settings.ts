import type { User } from "../db/repositories/users"

/** Sets "today" for a user whose device hasn't reported a zone yet (ADR 0046). */
export const DEFAULT_TIME_ZONE = "America/Sao_Paulo"

/** The zone that sets the user's "today" and current week. */
export function userTimeZone(user: User): string {
  return user.timeZone ?? DEFAULT_TIME_ZONE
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
