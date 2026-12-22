import { useCallback, useEffect, useRef, useState } from "react"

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
  saveCachedReminders,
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
  // What the server last answered for this device, never a guess; read after awaits, where `isOn` is stale.
  const confirmedRef = useRef(isSupported ? getCachedReminders() : ALL_OFF)

  const confirm = useCallback((next: RemindersOn) => {
    confirmedRef.current = next
    saveCachedReminders(next)
    setIsOn(next)
  }, [])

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
        confirm(ALL_OFF)

        return
      }

      const cached = getCachedReminders()
      // With nothing known to be on, the server keeps what it has, or turns the daily reminder on.
      const known = cached?.daily || cached?.water ? cached : null

      const flags = await saveSubscription({
        ...toRequest(subscription),
        ...(known && {
          dailyReminder: known.daily,
          waterReminder: known.water,
        }),
      }).catch(() => null)

      if (!isCurrent) {
        return
      }

      if (flags) {
        confirm(toRemindersOn(flags))
      } else if (!known) {
        // Shown, but neither cached nor sent back: the server may hold something else.
        setIsOn({ daily: true, water: false })
      }
    }

    syncRef.current = sync().catch(() => {
      if (isCurrent) {
        confirm(ALL_OFF)
      }
    })

    return () => {
      isCurrent = false
    }
  }, [confirm, isSupported, saveSubscription])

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
    const existing = await registration.pushManager.getSubscription()
    const subscription = await registration.pushManager.subscribe({
      applicationServerKey: urlBase64ToUint8Array(await fetchVapidPublicKey()),
      userVisibleOnly: true,
    })

    const confirmed = confirmedRef.current

    try {
      const flags = await saveSubscription({
        ...toRequest(subscription),
        // The other reminder goes along, so a row the API lost comes back whole.
        ...(confirmed && {
          dailyReminder: confirmed.daily,
          waterReminder: confirmed.water,
        }),
        [`${reminder}Reminder`]: true,
      })

      confirm(toRemindersOn(flags))
    } catch (error) {
      // A browser subscription without an API row would look on while nothing is sent.
      if (!existing) {
        await subscription.unsubscribe().catch(() => undefined)
      }

      throw error
    }
  }

  async function disable(reminder: Reminder) {
    const other: Reminder = reminder === "daily" ? "water" : "daily"
    const confirmed = confirmedRef.current
    // With the other one possibly on, only the server can tell whether the row survives.
    const subscription =
      confirmed && !confirmed[other] ? null : await getDeviceSubscription()

    // The last reminder going off drops the subscription altogether.
    if (!subscription) {
      await unsubscribe()
      confirm(ALL_OFF)

      return
    }

    const flags = await saveSubscription({
      ...toRequest(subscription),
      [`${reminder}Reminder`]: false,
    })

    if (!flags.dailyReminder && !flags.waterReminder) {
      await unsubscribe()
    }

    confirm(toRemindersOn(flags))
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
