import {
  queryOptions,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  deleteAccount as deleteAccountRequest,
  getSessionUser,
  logout as logoutRequest,
  updateProfile,
} from "@/api/auth"
import { outbox } from "@/api/outbox-store"
import { profileQueue, profileQueueLoaded } from "@/api/profile-queue-store"
import { queryPersister } from "@/api/persist"
import { waterQueue } from "@/api/water-queue-store"
import { queryKeys, resetSessionCache } from "@/api/query-keys"
import { getTimeZoneToSync } from "@/lib/time-zone-sync"
import { unsubscribeDevice } from "@/lib/push-device"
import type { SessionUser } from "@contracts/auth"

/** `offline` is a session check that got no answer and has no stored user to fall back on. */
export type SessionStatus =
  | "checking"
  | "authenticated"
  | "offline"
  | "unauthenticated"

/** Stores the device's zone when it moved, so the API's "today" follows the user; a failed sync keeps the old zone. */
async function syncDeviceTimeZone(
  queryClient: QueryClient,
  user: SessionUser,
): Promise<SessionUser> {
  const timeZone = getTimeZoneToSync(
    user.timeZone,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  )

  if (timeZone === null) {
    return user
  }

  try {
    const updated = await updateProfile({ timeZone })

    // Screens restored from the device may already be loading the previous zone's "today".
    for (const queryKey of [queryKeys.waterTodayPrefix, queryKeys.dashboard]) {
      queryClient
        .cancelQueries({ queryKey })
        .then(() => queryClient.invalidateQueries({ queryKey }))
        .catch(() => undefined)
    }

    return updated
  } catch {
    return user
  }
}

/** Resolves to the signed-in user, or null when signed out; with no answer from the server it keeps the stored user and errors only when there is none. */
export const sessionQueryOptions = queryOptions({
  // The sync finishes before any screen loads, so the first dashboard already uses the new zone.
  queryFn: async ({ client }) => {
    const user = await getSessionUser()

    await profileQueueLoaded

    // Edits still waiting to sync stay on top of what the server returns.
    return user
      ? profileQueue.applyTo(await syncDeviceTimeZone(client, user))
      : null
  },
  queryKey: queryKeys.sessionUser,
  staleTime: Infinity,
})

export function useSession() {
  const queryClient = useQueryClient()
  const { data, isError, isFetching, refetch } = useQuery(sessionQueryOptions)

  const status: SessionStatus =
    data === undefined
      ? isError && !isFetching
        ? "offline"
        : "checking"
      : data === null
        ? "unauthenticated"
        : "authenticated"

  async function completeLogin() {
    await queryClient.refetchQueries({ queryKey: queryKeys.sessionUser })
  }

  /** Shows the login screen and leaves nothing of the account on the device (ADR 0063). */
  async function forgetAccount() {
    resetSessionCache(queryClient)
    await Promise.all([
      outbox.clear(),
      waterQueue.clear(),
      profileQueue.clear(),
      queryPersister.removeClient(),
    ])
  }

  async function logout() {
    // The device unsubscribes while the session is still valid; a failure here never blocks signing out.
    await unsubscribeDevice().catch(() => undefined)
    await logoutRequest()
    await forgetAccount()
  }

  async function deleteAccount() {
    // The account goes first, so a failed deletion leaves the device's reminders on.
    await deleteAccountRequest()
    await unsubscribeDevice().catch(() => undefined)
    await forgetAccount()
  }

  return {
    completeLogin,
    deleteAccount,
    logout,
    retry: () => {
      refetch()
    },
    status,
  }
}
