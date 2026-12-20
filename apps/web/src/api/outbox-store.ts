import type { QueryClient } from "@tanstack/react-query"
import { clear, createStore, del, entries, set } from "idb-keyval"

import {
  deleteMeasurement,
  getMeasurementByDate,
  saveMeasurementByDate,
} from "@/api/measurements"
import { isConfirmedSessionUser } from "@/api/auth"
import {
  invalidateMeasurementData,
  queryKeys,
  resetSessionCache,
} from "@/api/query-keys"
import { Outbox, type OutboxBase, type OutboxEntry } from "@/lib/outbox"
import { createOutboxSync, type SyncOutcome } from "@/lib/outbox-sync"
import type { SessionUser } from "@contracts/auth"
import type {
  MeasurementInput,
  MeasurementLookup,
} from "@contracts/measurements"

const store = createStore("bodylog-outbox", "entries")

/** The device's offline write queue, kept in its own IndexedDB database apart from the query cache (ADR 0063). */
export const outbox = new Outbox({
  clear: () => clear(store),
  readAll: async () =>
    (await entries<string, OutboxEntry>(store)).map(([, entry]) => entry),
  remove: (date) => del(date, store),
  write: (entry) => set(entry.date, entry, store),
})

/** Resolves once the stored entries are in memory; a sync must wait for it so it never runs on an empty queue. */
export const outboxLoaded = outbox.load().catch(() => undefined)

const sync = createOutboxSync(outbox, {
  read: async (date) => (await getMeasurementByDate(date))?.item ?? null,
  remove: deleteMeasurement,
  save: saveMeasurementByDate,
})

/** Sends the signed-in user's pending changes and refreshes what they touched; resolves with how the run ended. */
export async function syncOutbox(
  queryClient: QueryClient,
  userId: string,
): Promise<SyncOutcome> {
  // Requests carry the server's cookie, which may belong to someone else than the user restored from the device.
  if (!isConfirmedSessionUser(userId)) {
    return "retry-later"
  }

  await outboxLoaded

  await outbox.discardOtherUsers(userId)

  let sent = false
  const outcome = await sync(userId, {
    onSent: (entry, measurement) => {
      sent = true
      queryClient.setQueryData<MeasurementLookup | null>(
        queryKeys.measurementByDate(entry.date),
        (cached) =>
          measurement
            ? { heightCm: cached?.heightCm ?? null, item: measurement }
            : null,
      )
    },
  })

  if (sent) {
    await invalidateMeasurementData(queryClient)
  }

  // The outbox stays; the login screen counts what waits for the next sign-in.
  if (outcome === "unauthorized") {
    resetSessionCache(queryClient)
  }

  return outcome
}

const sessionUserId = (queryClient: QueryClient) =>
  queryClient.getQueryData<SessionUser | null>(queryKeys.sessionUser)?.id ?? ""

/** The server's record of the date as the cache last saw it, which a queued change is based on. */
function cachedBase(queryClient: QueryClient, date: string): OutboxBase | null {
  const item = queryClient.getQueryData<MeasurementLookup | null>(
    queryKeys.measurementByDate(date),
  )?.item

  return item ? { id: item.id, updatedAt: item.updatedAt } : null
}

/** A write goes through the outbox when the device is offline, or when the date already has a queued change that a direct write would overtake. */
export function shouldQueueWrite(date: string): boolean {
  return !navigator.onLine || outbox.get(date) !== undefined
}

function syncInBackground(queryClient: QueryClient) {
  if (navigator.onLine) {
    syncOutbox(queryClient, sessionUserId(queryClient)).catch(() => undefined)
  }
}

export async function queueSave(
  queryClient: QueryClient,
  date: string,
  input: MeasurementInput,
) {
  await outboxLoaded
  await outbox.queueSave(
    sessionUserId(queryClient),
    date,
    input,
    cachedBase(queryClient, date),
  )
  syncInBackground(queryClient)
}

export async function queueDelete(queryClient: QueryClient, date: string) {
  await outboxLoaded
  await outbox.queueDelete(
    sessionUserId(queryClient),
    date,
    cachedBase(queryClient, date),
  )
  syncInBackground(queryClient)
}

/** Puts a failed change back in the queue on top of the server's record as it is now; throws when the server can't be asked. */
export async function retryFailedChange(
  queryClient: QueryClient,
  date: string,
) {
  const current = (await getMeasurementByDate(date))?.item

  await outbox.retry(
    date,
    current ? { id: current.id, updatedAt: current.updatedAt } : null,
  )
  syncInBackground(queryClient)
}
