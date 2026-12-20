import type { QueryClient } from "@tanstack/react-query"
import { del, get, set } from "idb-keyval"

import { ApiError } from "@errors"
import type { SessionUser, UpdateProfileRequest } from "@contracts/auth"
import { isConfirmedSessionUser, updateProfile } from "@/api/auth"
import { isNetworkError } from "@/api/client"
import { invalidateMeasurementData, queryKeys } from "@/api/query-keys"
import { ProfileQueue, type PendingProfile } from "@/lib/profile-queue"

const STORAGE_KEY = "bodylog-pending-profile"

/** The device's queue of profile edits made offline, stored apart from the query cache (ADR 0063). */
export const profileQueue = new ProfileQueue({
  clear: () => del(STORAGE_KEY),
  read: async () => (await get<PendingProfile>(STORAGE_KEY)) ?? null,
  write: (pending) => set(STORAGE_KEY, pending),
})

/** Resolves once the stored patch is in memory; reads and writes wait for it so they never run on an empty queue. */
export const profileQueueLoaded = profileQueue.load().catch(() => undefined)

let inFlight: Promise<void> | null = null

async function send(queryClient: QueryClient, userId: string) {
  // As with the outbox: only a user the server confirmed may send, or drop, what is queued.
  if (!isConfirmedSessionUser(userId)) {
    return
  }

  await profileQueueLoaded

  const sent = profileQueue.getSnapshot()

  if (!sent) {
    return
  }

  if (sent.userId !== userId) {
    await profileQueue.clear()

    return
  }

  try {
    const user = await updateProfile(sent.patch)

    await profileQueue.settle(sent)
    queryClient.setQueryData(queryKeys.sessionUser, profileQueue.applyTo(user))

    // BMI on every screen comes from the height.
    if ("heightCm" in sent.patch) {
      await invalidateMeasurementData(queryClient)
    }
  } catch (error) {
    // A refusal never succeeds on replay: the server's profile wins. A 401, a network error or a 5xx stays queued for the next open, resume or reconnect.
    if (
      error instanceof ApiError &&
      error.statusCode >= 400 &&
      error.statusCode < 500 &&
      error.statusCode !== 401
    ) {
      await profileQueue.settle(sent)
      await queryClient.invalidateQueries({ queryKey: queryKeys.sessionUser })
    }
  }
}

/** Sends the waiting profile edits of `userId`; runs never overlap. */
export function flushProfileQueue(queryClient: QueryClient, userId: string) {
  inFlight ??= send(queryClient, userId).finally(() => {
    inFlight = null
  })

  return inFlight
}

/**
 * Saves profile fields. Offline, or behind edits already queued, or after a network error, the edit is queued, applied to the cached user and sent on reconnect.
 * `queued` tells the caller the server has not seen it yet.
 */
export async function saveProfile(
  queryClient: QueryClient,
  update: UpdateProfileRequest,
  signal?: AbortSignal,
): Promise<{ queued: boolean; user: SessionUser }> {
  await profileQueueLoaded

  if (navigator.onLine && !profileQueue.getSnapshot()) {
    try {
      return { queued: false, user: await updateProfile(update, signal) }
    } catch (error) {
      if (!isNetworkError(error)) {
        throw error
      }
    }
  }

  const cached = queryClient.getQueryData<SessionUser | null>(
    queryKeys.sessionUser,
  )

  if (!cached) {
    throw new Error("No signed-in user to save the profile for")
  }

  await profileQueue.queue(cached.id, update)

  if (navigator.onLine) {
    flushProfileQueue(queryClient, cached.id).catch(() => undefined)
  }

  return { queued: true, user: { ...cached, ...update } }
}
