export type CalendarWeekStart = "monday" | "sunday"

const CALENDAR_WEEK_START_STORAGE_KEY = "bodylog-calendar-week-start"

/** The first column of the date picker calendar; anything unreadable or unknown is "monday". */
export function getCalendarWeekStart(): CalendarWeekStart {
  try {
    const stored = window.localStorage.getItem(CALENDAR_WEEK_START_STORAGE_KEY)

    return stored === "sunday" ? "sunday" : "monday"
  } catch {
    return "monday"
  }
}

export function saveCalendarWeekStart(value: CalendarWeekStart) {
  try {
    window.localStorage.setItem(CALENDAR_WEEK_START_STORAGE_KEY, value)
  } catch {
    // Storage can be blocked; the choice still applies for this page view.
  }
}
