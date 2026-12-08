// Must match REMINDER_TAG in public/service-worker.js.
const REMINDER_TAG = "daily-reminder"

type ReminderNavigator = {
  // lib.dom doesn't declare the Badging API yet.
  clearAppBadge?: () => Promise<void>
  serviceWorker?: Pick<ServiceWorkerContainer, "getRegistration">
}

/** Clears the daily reminder's icon badge and notification once `records` include `today`, which also covers a day logged on another device. */
export async function clearReminderOnceLogged(
  records: readonly { date: string }[],
  today: string,
  nav: ReminderNavigator = navigator,
): Promise<void> {
  if (!records.some((record) => record.date === today)) {
    return
  }

  // Stale leftovers are harmless, so a failure is ignored.
  await Promise.all([
    nav.clearAppBadge?.().catch(() => undefined),
    closeReminderNotifications(nav).catch(() => undefined),
  ])
}

async function closeReminderNotifications(nav: ReminderNavigator) {
  const registration = await nav.serviceWorker?.getRegistration()
  const notifications =
    (await registration?.getNotifications({ tag: REMINDER_TAG })) ?? []

  for (const notification of notifications) {
    notification.close()
  }
}
