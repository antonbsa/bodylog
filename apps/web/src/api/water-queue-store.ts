import type { QueryClient } from "@tanstack/react-query"
import { clear, createStore, del, entries, set } from "idb-keyval"

import { ApiError } from "@errors"
import type { SessionUser } from "@contracts/auth"
import type { WaterTodayResponse } from "@contracts/water"
import { isConfirmedSessionUser } from "@/api/auth"
import { isNetworkError } from "@/api/client"
import { queryKeys, resetSessionCache } from "@/api/query-keys"
import { deleteWaterLog, putWaterLog } from "@/api/water"
import { getTodayIsoDate } from "@/lib/date-format"
import {
  WaterQueue,
  type DeviceWaterLog,
  type WaterQueueEntry,
} from "@/lib/water-queue"
import { createWaterSync } from "@/lib/water-sync"

const store = createStore("weekilo-water-queue", "entries")

/** The device's offline Water queue, kept in its own IndexedDB database (ADR 0064). */
export const waterQueue = new WaterQueue({
  clear: () => clear(store),
  readAll: async () =>
    (await entries<string, WaterQueueEntry>(store)).map(([, entry]) => entry),
  remove: (id) => del(id, store),
  write: (entry) => set(entry.id, entry, store),
})

/** Resolves once the stored entries are in memory; reads and writes wait for it so they never run on an empty queue. */
export const waterQueueLoaded = waterQueue.load().catch(() => undefined)

const sync = createWaterSync(waterQueue, {
  put: putWaterLog,
  remove: deleteWaterLog,
})

/** Shows a change the server has taken before today's water is fetched again. */
async function patchToday(
  queryClient: QueryClient,
  log: DeviceWaterLog,
  op: "delete" | "put",
) {
  const queryKey = queryKeys.waterToday(log.date)

  // A fetch in flight may have read before the change, and would answer over it.
  await queryClient.cancelQueries({ queryKey })

  queryClient.setQueryData<WaterTodayResponse>(queryKey, (cached) => {
    // Without this a drink logged on a date never loaded would leave the card until the next fetch.
    const today =
      cached ??
      (op === "put" && log.date === getTodayIsoDate()
        ? { date: log.date, logs: [], totalMl: 0 }
        : undefined)

    if (!today) {
      return today
    }

    const others = today.logs.filter((item) => item.id !== log.id)
    const { amountMl, date, id, loggedAt } = log
    const logs =
      op === "put" ? [...others, { amountMl, date, id, loggedAt }] : others

    return {
      ...today,
      logs,
      totalMl: logs.reduce((total, item) => total + item.amountMl, 0),
    }
  })
}

const refreshToday = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: queryKeys.waterTodayPrefix })

const sessionUserId = (queryClient: QueryClient) =>
  queryClient.getQueryData<SessionUser | null>(queryKeys.sessionUser)?.id ?? ""

/** Sends the signed-in user's pending Water changes; nothing goes out before the server confirms who is signed in. */
export async function syncWaterQueue(queryClient: QueryClient, userId: string) {
  if (!isConfirmedSessionUser(userId)) {
    return
  }

  await waterQueueLoaded
  await waterQueue.discardOtherUsers(userId)

  let sent = false
  const outcome = await sync(userId, {
    onSent: async (entry) => {
      sent = true
      await patchToday(queryClient, entry, entry.op)
    },
  })

  if (sent) {
    await refreshToday(queryClient)
  }

  // The queue stays; the login screen counts what waits for the next sign-in.
  if (outcome === "unauthorized") {
    resetSessionCache(queryClient)
  }
}

function syncInBackground(queryClient: QueryClient) {
  if (navigator.onLine) {
    syncWaterQueue(queryClient, sessionUserId(queryClient)).catch(
      () => undefined,
    )
  }
}

/** A write is queued when offline, before the session is confirmed, or behind changes it would overtake. */
function mustQueue(userId: string) {
  return (
    !navigator.onLine ||
    !isConfirmedSessionUser(userId) ||
    waterQueue.hasPending(userId)
  )
}

/** Logs a drink, queueing it when the server can't be reached; throws only when the server refused it or failed without storing it. */
export async function writeWaterLog(
  queryClient: QueryClient,
  log: DeviceWaterLog,
) {
  await waterQueueLoaded

  const userId = sessionUserId(queryClient)

  if (mustQueue(userId)) {
    await waterQueue.queuePut(userId, log, { attempted: false })
    syncInBackground(queryClient)

    return
  }

  try {
    await putWaterLog(log.id, {
      amountMl: log.amountMl,
      loggedAt: log.loggedAt,
    })
  } catch (error) {
    if (isNetworkError(error)) {
      await waterQueue.queuePut(userId, log, { attempted: true })

      return
    }

    await refreshToday(queryClient)

    // The server may have stored the log before failing.
    const isStored = queryClient
      .getQueryData<WaterTodayResponse>(queryKeys.waterToday(log.date))
      ?.logs.some((item) => item.id === log.id)

    if (!isStored) {
      throw error
    }

    return
  }

  await patchToday(queryClient, log, "put")
  await refreshToday(queryClient)
}

/** Undoes one drink: a queued one leaves the queue, one the server has is deleted now or once it can be reached. */
export async function undoWaterLog(
  queryClient: QueryClient,
  log: DeviceWaterLog,
) {
  await waterQueueLoaded

  const userId = sessionUserId(queryClient)

  if (waterQueue.get(log.id) || mustQueue(userId)) {
    await waterQueue.undo(userId, log)
    syncInBackground(queryClient)

    return
  }

  try {
    await deleteWaterLog(log.id)
  } catch (error) {
    if (isNetworkError(error)) {
      await waterQueue.undo(userId, log)

      return
    }

    // A log that is already gone is undone.
    if (!(error instanceof ApiError && error.statusCode === 404)) {
      throw error
    }
  }

  await patchToday(queryClient, log, "delete")
  await refreshToday(queryClient)
}
