import { useEffect, useRef, useState } from "react"

import { useLanguage } from "@/hooks/use-language"
import { DEFAULT_REMINDER_TIME } from "@domain/reminder"
import { formatApiErrorMessage } from "@/lib/error-text"
import type {
  PushSubscriptionRequest,
  PushSubscriptionResponse,
} from "@contracts/push"
import { getDeviceSubscription } from "@/lib/push-device"
import {
  isPushSupported,
  urlBase64ToUint8Array,
} from "@/routes/settings/lib/push-support"
import {
  getCachedReminderOn,
  type Reminder,
  saveCachedReminderOn,
} from "@/lib/reminder-cache"
import {
  useFetchVapidPublicKey,
  useSavePushSubscription,
  useUnsubscribeDevice,
} from "@/hooks/use-push"
import { useSessionUser, useUpdateProfile } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"

type RemindersOn = Record<Reminder, boolean>

const ALL_OFF: RemindersOn = { daily: false, water: false }

/** This device's cached switches; null when neither is known. */
function getCachedReminders(): RemindersOn | null {
  const daily = getCachedReminderOn("daily")
  const water = getCachedReminderOn("water")

  return daily === null && water === null
    ? null
    : { daily: daily === true, water: water === true }
}

function toRemindersOn(flags: PushSubscriptionResponse): RemindersOn {
  return { daily: flags.dailyReminder, water: flags.waterReminder }
}

function toRequest(subscription: PushSubscription): PushSubscriptionRequest {
  return subscription.toJSON() as PushSubscriptionRequest
}

/** This device's reminder switches, sharing one push subscription: cached until the server answers; `null` while neither is known. */
export function usePushReminder() {
  const updateProfile = useUpdateProfile()
  const { mutateAsync: saveSubscription } = useSavePushSubscription()
  const { mutateAsync: unsubscribe } = useUnsubscribeDevice()
  const fetchVapidPublicKey = useFetchVapidPublicKey()
  const { language } = useLanguage()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const isSupported = isPushSupported(window)
  const [isOn, setIsOn] = useState<RemindersOn | null>(() =>
    isSupported ? getCachedReminders() : ALL_OFF,
  )
  const [isDenied, setIsDenied] = useState(
    isSupported && Notification.permission === "denied",
  )
  const [isBusy, setIsBusy] = useState(false)
  const syncRef = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    if (isOn !== null) {
      saveCachedReminderOn("daily", isOn.daily)
      saveCachedReminderOn("water", isOn.water)
    }
  }, [isOn])

  // A subscription the browser already holds is re-sent silently, so a row the API lost comes back.
  useEffect(() => {
    if (!isSupported) {
      return
    }

    let isCurrent = true

    async function sync() {
      const subscription = await getDeviceSubscription()

      if (!isCurrent) {
        return
      }

      if (!subscription) {
        setIsOn(ALL_OFF)

        return
      }

      const cached = getCachedReminders()
      // With nothing known to be on, the server keeps what it has, or turns the daily reminder on.
      const known = cached?.daily || cached?.water ? cached : null

      setIsOn(known ?? { daily: true, water: false })

      const flags = await saveSubscription({
        ...toRequest(subscription),
        ...(known && {
          dailyReminder: known.daily,
          waterReminder: known.water,
        }),
      }).catch(() => null)

      if (flags && isCurrent) {
        setIsOn(toRemindersOn(flags))
      }
    }

    syncRef.current = sync().catch(() => {
      if (isCurrent) {
        setIsOn(ALL_OFF)
      }
    })

    return () => {
      isCurrent = false
    }
  }, [isSupported, saveSubscription])

  async function enable(reminder: Reminder) {
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission()

      if (permission !== "granted") {
        setIsDenied(permission === "denied")

        return
      }
    }

    // The first time on saves the default time; later times keep the stored one.
    if (reminder === "daily" && user?.reminderTime === null) {
      await updateProfile.mutateAsync({ reminderTime: DEFAULT_REMINDER_TIME })
    }

    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      applicationServerKey: urlBase64ToUint8Array(await fetchVapidPublicKey()),
      userVisibleOnly: true,
    })

    try {
      const flags = await saveSubscription({
        ...toRequest(subscription),
        [`${reminder}Reminder`]: true,
      })

      setIsOn(toRemindersOn(flags))
    } catch (error) {
      // A browser subscription without an API row would look on while nothing is sent.
      if (!isOn?.daily && !isOn?.water) {
        await subscription.unsubscribe().catch(() => undefined)
      }

      throw error
    }
  }

  async function disable(reminder: Reminder) {
    const other: Reminder = reminder === "daily" ? "water" : "daily"
    const subscription = isOn?.[other] ? await getDeviceSubscription() : null

    // The last reminder going off drops the subscription altogether.
    if (!subscription) {
      await unsubscribe()
      setIsOn(ALL_OFF)

      return
    }

    const flags = await saveSubscription({
      ...toRequest(subscription),
      [`${reminder}Reminder`]: false,
    })

    setIsOn(toRemindersOn(flags))
  }

  async function toggle(reminder: Reminder) {
    setIsBusy(true)

    try {
      // The silent re-send must reach the API first, or it would undo this change.
      await syncRef.current
      await (isOn?.[reminder] ? disable(reminder) : enable(reminder))
    } catch (error) {
      toast.showError(formatApiErrorMessage(language, error))
    } finally {
      setIsBusy(false)
    }
  }

  return { isBusy, isDenied, isOn, isSupported, toggle, user }
}
