import type { Language } from "./language"

/** The daily reminder's text, shared by the API that sends it and the service worker that falls back to it. */
export const DAILY_REMINDER_BODY: Record<Language, string> = {
  en: "Time to log today's measurement!",
  "pt-BR": "Hora de registrar sua medição de hoje!",
  es: "¡Es hora de registrar tu medición de hoy!",
}

/** The reminder time a device starts with the first time it turns the reminder on. */
export const DEFAULT_REMINDER_TIME = "07:00"

/** The local time the weekly summary arrives on Sundays: after the day's weigh-in and away from the daily reminder (ADR 0072). */
export const WEEKLY_SUMMARY_TIME = "20:00"

const REMINDER_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

/** Whether the value is a 24-hour `HH:MM` time of day. */
export function isReminderTime(value: unknown): value is string {
  return typeof value === "string" && REMINDER_TIME_PATTERN.test(value)
}
