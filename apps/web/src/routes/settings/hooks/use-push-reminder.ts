import { useEffect, useState } from "react"

import { useLanguage } from "@/hooks/use-language"
import { DEFAULT_REMINDER_TIME } from "@domain/reminder"
import { formatApiErrorMessage } from "@/lib/error-text"
import type { PushSubscriptionRequest } from "@contracts/push"
import { getDeviceSubscription } from "@/lib/push-device"
import {
  isPushSupported,
  urlBase64ToUint8Array,
} from "@/routes/settings/lib/push-support"
import { getCachedReminderOn, saveCachedReminderOn } from "@/lib/reminder-cache"
import {
  useFetchVapidPublicKey,
  useSavePushSubscription,
  useUnsubscribeDevice,
} from "@/hooks/use-push"
import { useSessionUser, useUpdateProfile } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"

/** Subscription state of this device: cached until the browser answers; `null` while neither is known. */
export function usePushReminder() {
  const updateProfile = useUpdateProfile()
  const { mutateAsync: saveSubscription } = useSavePushSubscription()
  const { mutateAsync: unsubscribe } = useUnsubscribeDevice()
  const fetchVapidPublicKey = useFetchVapidPublicKey()
  const { language } = useLanguage()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const isSupported = isPushSupported(window)
  const [isOn, setIsOn] = useState<boolean | null>(() =>
    isSupported ? getCachedReminderOn() : false,
  )
  const [isDenied, setIsDenied] = useState(
    isSupported && Notification.permission === "denied",
  )
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    if (isOn !== null) {
      saveCachedReminderOn(isOn)
    }
  }, [isOn])

  // A subscription the browser already holds is re-sent silently, so a row the API lost comes back.
  useEffect(() => {
    if (!isSupported) {
      return
    }

    let isCurrent = true

    getDeviceSubscription()
      .then((subscription) => {
        if (!isCurrent) {
          return
        }

        setIsOn(subscription !== null)

        if (subscription) {
          saveSubscription(
            subscription.toJSON() as PushSubscriptionRequest,
          ).catch(() => undefined)
        }
      })
      .catch(() => isCurrent && setIsOn(false))

    return () => {
      isCurrent = false
    }
  }, [isSupported, saveSubscription])

  async function enable() {
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission()

      if (permission !== "granted") {
        setIsDenied(permission === "denied")

        return
      }
    }

    // The first time on saves the default time; later times keep the stored one.
    if (user?.reminderTime === null) {
      await updateProfile.mutateAsync({ reminderTime: DEFAULT_REMINDER_TIME })
    }

    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      applicationServerKey: urlBase64ToUint8Array(await fetchVapidPublicKey()),
      userVisibleOnly: true,
    })

    try {
      await saveSubscription(subscription.toJSON() as PushSubscriptionRequest)
    } catch (error) {
      // A browser subscription without an API row would look on while nothing is sent.
      await subscription.unsubscribe().catch(() => undefined)
      throw error
    }

    setIsOn(true)
  }

  async function disable() {
    await unsubscribe()
    setIsOn(false)
  }

  async function toggle() {
    setIsBusy(true)

    try {
      await (isOn ? disable() : enable())
    } catch (error) {
      toast.showError(formatApiErrorMessage(language, error))
    } finally {
      setIsBusy(false)
    }
  }

  return { isBusy, isDenied, isOn, isSupported, toggle, user }
}
