import { toMinutes } from "../../../../../domain/water"
import { resolveTimeZone } from "../../http/user-settings"

/** The minute of the day `now` is on the user's local clock. */
export function localMinuteOfDay(timeZone: string | null, now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone: resolveTimeZone(timeZone),
  }).formatToParts(now)
  const hour = parts.find((part) => part.type === "hour")?.value
  const minute = parts.find((part) => part.type === "minute")?.value

  return toMinutes(`${hour}:${minute}`)
}

/**
 * Whether `now` falls in the minute of `reminderTime` (`HH:MM`) on the user's local clock.
 * A time the zone skips on its spring-forward day never matches, so that day has no reminder.
 */
export function isReminderDue(
  timeZone: string | null,
  reminderTime: string,
  now: Date,
): boolean {
  return localMinuteOfDay(timeZone, now) === toMinutes(reminderTime)
}
