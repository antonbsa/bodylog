/** The notifications a device can turn on, each on its own. */
export const REMINDERS = ["daily", "water", "weekly"] as const

export type Reminder = (typeof REMINDERS)[number]

const STORAGE_KEYS: Record<Reminder, string> = {
  daily: "weekilo-reminder-on",
  water: "weekilo-water-reminder-on",
  weekly: "weekilo-weekly-summary-on",
}

/** This device's last known state of a reminder; null when unknown. */
export function getCachedReminderOn(reminder: Reminder): boolean | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS[reminder])

    return stored === "true" ? true : stored === "false" ? false : null
  } catch {
    return null
  }
}

/** Stores the same state for every reminder, or one state each. */
export function saveCachedReminders(on: boolean | Record<Reminder, boolean>) {
  for (const reminder of REMINDERS) {
    saveCachedReminderOn(reminder, typeof on === "boolean" ? on : on[reminder])
  }
}

export function saveCachedReminderOn(reminder: Reminder, on: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEYS[reminder], String(on))
  } catch {
    // Blocked storage only costs the cached first render.
  }
}
