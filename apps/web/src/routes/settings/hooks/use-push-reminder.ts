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
  REMINDERS,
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

const ALL_OFF: RemindersOn = { daily: false, water: false, weekly: false }

const FLAGS = {
  daily: "dailyReminder",
  water: "waterReminder",
  weekly: "weeklySummary",
} as const satisfies Record<Reminder, keyof PushSubscriptionResponse>

/** This device's cached switches; null when none is known. */
function getCachedReminders(): RemindersOn | null {
  const [daily, water, weekly] = REMINDERS.map(getCachedReminderOn)

  return daily === null && water === null && weekly === null
    ? null
    : {
        daily: daily === true,
        water: water === true,
        weekly: weekly === true,
      }
}

function toRemindersOn(flags: PushSubscriptionResponse): RemindersOn {
  return {
    daily: flags.dailyReminder,
    water: flags.waterReminder,
    weekly: flags.weeklySummary,
  }
}

function toFlags(on: RemindersOn): PushSubscriptionResponse {
  return {
    dailyReminder: on.daily,
    waterReminder: on.water,
    weeklySummary: on.weekly,
  }
}

function isAnyOn(on: RemindersOn | null): on is RemindersOn {
  return on !== null && REMINDERS.some((reminder) => on[reminder])
}

function toRequest(subscription: PushSubscription): PushSubscriptionRequest {
  return subscription.toJSON() as PushSubscriptionRequest
}

/** This device's reminder switches, sharing one push subscription: cached until the server answers; `null` while none is known. */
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
      const known = isAnyOn(cached) ? cached : null

      const flags = await saveSubscription({
        ...toRequest(subscription),
        ...(known && toFlags(known)),
      }).catch(() => null)

      if (!isCurrent) {
        return
      }

      if (flags) {
        confirm(toRemindersOn(flags))
      } else if (!known) {
        // Shown, but neither cached nor sent back: the server may hold something else.
        setIsOn({ ...ALL_OFF, daily: true })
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
        // The others go along, so a row the API lost comes back whole.
        ...(confirmed
          ? toFlags({ ...confirmed, [reminder]: true })
          : { [FLAGS[reminder]]: true }),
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
    const confirmed = confirmedRef.current
    const isLast =
      confirmed !== null && !isAnyOn({ ...confirmed, [reminder]: false })
    // With another one possibly on, only the server can tell whether the row survives.
    const subscription = isLast ? null : await getDeviceSubscription()

    // The last reminder going off drops the subscription altogether.
    if (!subscription) {
      await unsubscribe()
      confirm(ALL_OFF)

      return
    }

    const flags = await saveSubscription({
      ...toRequest(subscription),
      [FLAGS[reminder]]: false,
    })

    const next = toRemindersOn(flags)

    if (!isAnyOn(next)) {
      await unsubscribe()
    }

    confirm(next)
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
