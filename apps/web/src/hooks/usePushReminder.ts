import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { DEFAULT_REMINDER_TIME } from "../../../../domain/reminder"
import { formatApiErrorMessage } from "../../../../infra/errors"
import type { PushSubscriptionRequest } from "../../../../contracts/push"
import { updateProfile } from "../api/auth"
import { getVapidPublicKey, savePushSubscription } from "../api/push"
import { queryKeys } from "../api/queryKeys"
import { getDeviceSubscription, unsubscribeDevice } from "../utils/push-device"
import { isPushSupported, urlBase64ToUint8Array } from "../utils/push-support"
import {
  getCachedReminderOn,
  saveCachedReminderOn,
} from "../utils/reminder-cache"
import { useSessionUser } from "./useSessionUser"
import { useToast } from "./useToast"

/** Subscription state of this device: cached until the browser answers; `null` while neither is known. */
export function usePushReminder() {
  const queryClient = useQueryClient()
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
          savePushSubscription(
            subscription.toJSON() as PushSubscriptionRequest,
          ).catch(() => undefined)
        }
      })
      .catch(() => isCurrent && setIsOn(false))

    return () => {
      isCurrent = false
    }
  }, [isSupported])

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
      const updated = await updateProfile({
        reminderTime: DEFAULT_REMINDER_TIME,
      })

      queryClient.setQueryData(queryKeys.sessionUser, updated)
    }

    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      applicationServerKey: urlBase64ToUint8Array(await getVapidPublicKey()),
      userVisibleOnly: true,
    })

    try {
      await savePushSubscription(
        subscription.toJSON() as PushSubscriptionRequest,
      )
    } catch (error) {
      // A browser subscription without an API row would look on while nothing is sent.
      await subscription.unsubscribe().catch(() => undefined)
      throw error
    }

    setIsOn(true)
  }

  async function disable() {
    await unsubscribeDevice()
    setIsOn(false)
  }

  async function toggle() {
    setIsBusy(true)

    try {
      await (isOn ? disable() : enable())
    } catch (error) {
      toast.showError(formatApiErrorMessage(error))
    } finally {
      setIsBusy(false)
    }
  }

  return { isBusy, isDenied, isOn, isSupported, toggle, user }
}
