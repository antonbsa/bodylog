// lib.dom doesn't declare the Badging API yet.
type BadgingNavigator = { clearAppBadge?: () => Promise<void> }

/** Clears the daily reminder's icon badge once `records` include `today`, which also covers a day logged on another device. */
export async function clearReminderOnceLogged(
  records: readonly { date: string }[],
  today: string,
  nav: BadgingNavigator = navigator,
): Promise<void> {
  if (!records.some((record) => record.date === today)) {
    return
  }

  // A stale badge is harmless, so a failure is ignored.
  await nav.clearAppBadge?.().catch(() => undefined)
}
