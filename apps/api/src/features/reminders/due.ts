import { DEFAULT_TIME_ZONE } from "../../http/user-settings"

/**
 * Whether `now` falls in the minute of `reminderTime` (`HH:MM`) on the user's local clock.
 * A time the zone skips on its spring-forward day never matches, so that day has no reminder.
 */
export function isReminderDue(
  timeZone: string | null,
  reminderTime: string,
  now: Date,
): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone: timeZone ?? DEFAULT_TIME_ZONE,
  }).formatToParts(now)
  const hour = parts.find((part) => part.type === "hour")?.value
  const minute = parts.find((part) => part.type === "minute")?.value

  return `${hour}:${minute}` === reminderTime
}
