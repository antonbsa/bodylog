import { useCallback } from "react"
import { useMutation } from "@tanstack/react-query"

import { getVapidPublicKey, savePushSubscription } from "@/api/push"
import { unsubscribeDevice } from "@/lib/push-device"

/** Registers this device's push subscription with the API. */
export function useSavePushSubscription() {
  return useMutation({ mutationFn: savePushSubscription })
}

/** Drops the browser subscription and its API row. */
export function useUnsubscribeDevice() {
  return useMutation({ mutationFn: unsubscribeDevice })
}

/** A stable callback that fetches the VAPID key fresh on every call; it is only needed when enabling the reminder, so it stays out of the query cache. */
export function useFetchVapidPublicKey() {
  return useCallback(() => getVapidPublicKey(), [])
}
