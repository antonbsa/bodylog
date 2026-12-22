import { deletePushSubscription } from "@/api/push"
import { saveCachedReminderOn } from "@/lib/reminder-cache"

/** This browser's push subscription, or null when it has none or push isn't available. */
export async function getDeviceSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) {
    return null
  }

  const registration = await navigator.serviceWorker.getRegistration()

  return (await registration?.pushManager?.getSubscription()) ?? null
}

/**
 * Removes this device's subscription from the browser and the API.
 * A failed API delete is ignored: the unsubscribed endpoint answers 410 and the reminder job deletes the row then.
 */
export async function unsubscribeDevice(): Promise<void> {
  const subscription = await getDeviceSubscription()

  if (!subscription) {
    return
  }

  // The delete goes first, while the session cookie is still valid for sign-out.
  await deletePushSubscription({ endpoint: subscription.endpoint }).catch(
    () => undefined,
  )
  await subscription.unsubscribe()
  // Sign-out also lands here, outside Settings.
  saveCachedReminderOn("daily", false)
  saveCachedReminderOn("water", false)
}
