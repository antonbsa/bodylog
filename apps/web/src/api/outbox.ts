import type { QueryClient } from "@tanstack/react-query"
import { clear, createStore, del, entries, set } from "idb-keyval"

import {
  deleteMeasurement,
  getMeasurementByDate,
  saveMeasurementByDate,
} from "@/api/measurements"
import { invalidateMeasurementData, queryKeys } from "@/api/query-keys"
import { Outbox, type OutboxEntry } from "@/lib/outbox"
import { createOutboxSync } from "@/lib/outbox-sync"
import type { MeasurementLookup } from "@contracts/measurements"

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
export async function syncOutbox(queryClient: QueryClient, userId: string) {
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

  return outcome
}
