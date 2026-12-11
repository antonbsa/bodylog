const REMINDER_ON_STORAGE_KEY = "bodylog-reminder-on"

/** This device's last known reminder state; null when unknown. */
export function getCachedReminderOn(): boolean | null {
  try {
    const stored = window.localStorage.getItem(REMINDER_ON_STORAGE_KEY)

    return stored === "true" ? true : stored === "false" ? false : null
  } catch {
    return null
  }
}

export function saveCachedReminderOn(on: boolean) {
  try {
    window.localStorage.setItem(REMINDER_ON_STORAGE_KEY, String(on))
  } catch {
    // Blocked storage only costs the cached first render.
  }
}
