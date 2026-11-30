/** The reminder time a device starts with the first time it turns the reminder on. */
export const DEFAULT_REMINDER_TIME = "07:00"

const REMINDER_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

/** Whether the value is a 24-hour `HH:MM` time of day. */
export function isReminderTime(value: unknown): value is string {
  return typeof value === "string" && REMINDER_TIME_PATTERN.test(value)
}
