import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  getSessionUser,
  logout as logoutRequest,
  updateProfile,
} from "@/api/auth"
import { queryKeys } from "@/api/query-keys"
import { getTimeZoneToSync } from "@/lib/time-zone-sync"
import { unsubscribeDevice } from "@/lib/push-device"
import type { SessionUser } from "@contracts/auth"

export type SessionStatus = "checking" | "authenticated" | "unauthenticated"

/** Stores the device's zone when it moved, so the API's "today" follows the user; a failed sync keeps the old zone. */
async function syncDeviceTimeZone(user: SessionUser): Promise<SessionUser> {
  const timeZone = getTimeZoneToSync(
    user.timeZone,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  )

  if (timeZone === null) {
    return user
  }

  return updateProfile({ timeZone }).catch(() => user)
}

/** Resolves to the signed-in user, or null when signed out. */
export const sessionQueryOptions = queryOptions({
  // The sync finishes before any screen loads, so the first dashboard already uses the new zone.
  queryFn: async () => {
    const user = await getSessionUser()

    return user ? syncDeviceTimeZone(user) : null
  },
  queryKey: queryKeys.sessionUser,
  staleTime: Infinity,
})

export function useSession() {
  const queryClient = useQueryClient()
  const { data } = useQuery(sessionQueryOptions)

  const status: SessionStatus =
    data === undefined
      ? "checking"
      : data === null
        ? "unauthenticated"
        : "authenticated"

  async function completeLogin() {
    await queryClient.refetchQueries({ queryKey: queryKeys.sessionUser })
  }

  async function logout() {
    // The device unsubscribes while the session is still valid; a failure here never blocks signing out.
    await unsubscribeDevice().catch(() => undefined)
    await logoutRequest()

    // Null goes into the observed query so the gate re-renders; clear() would destroy it and leave the gate stale.
    queryClient.setQueryData(queryKeys.sessionUser, null)
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== queryKeys.sessionUser[0],
    })
    queryClient.getMutationCache().clear()
  }

  return { completeLogin, logout, status }
}
