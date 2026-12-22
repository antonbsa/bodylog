import { useMemo, useSyncExternalStore } from "react"

import { outbox } from "@/api/outbox-store"
import { profileQueue } from "@/api/profile-queue-store"
import { waterQueue } from "@/api/water-queue-store"
import { useSessionUser } from "@/hooks/use-session-user"
import type { LastSync, OutboxEntry } from "@/lib/outbox"
import { mergeLastSync } from "@/lib/sync-strip"

/** The signed-in user's queued changes, oldest date first; stable between changes. */
export function useOutboxEntries(): readonly OutboxEntry[] {
  const all = useSyncExternalStore(outbox.subscribe, outbox.getSnapshot)
  const userId = useSessionUser().data?.id

  return useMemo(
    () => all.filter((entry) => entry.userId === userId),
    [all, userId],
  )
}

/** The queued change of one date, if any. */
export function useOutboxEntry(date: string): OutboxEntry | undefined {
  return useOutboxEntries().find((entry) => entry.date === date)
}

/** How many queued changes wait for a sign-in, whoever queued them; the login screen shows it. */
export function useQueuedChangeCount(): number {
  return (
    useSyncExternalStore(outbox.subscribe, outbox.getSnapshot).length +
    useSyncExternalStore(waterQueue.subscribe, waterQueue.getSnapshot).length +
    usePendingProfileCount()
  )
}

/** 1 while profile edits made offline wait to sync, else 0; they travel as one change. */
export function usePendingProfileCount(): number {
  return useSyncExternalStore(
    profileQueue.subscribe,
    profileQueue.getSnapshot,
  ) === null
    ? 0
    : 1
}

export function useIsSyncing(): boolean {
  const measurements = useSyncExternalStore(
    outbox.subscribe,
    () => outbox.isSyncing,
  )
  const water = useSyncExternalStore(
    waterQueue.subscribe,
    () => waterQueue.isSyncing,
  )

  return measurements || water
}

/** The last runs that sent changes and ended "done", as one; null until one does. */
export function useLastSync(): LastSync | null {
  const measurements = useSyncExternalStore(
    outbox.subscribe,
    () => outbox.lastSync,
  )
  const water = useSyncExternalStore(
    waterQueue.subscribe,
    () => waterQueue.lastSync,
  )

  return useMemo(
    () => mergeLastSync(measurements, water),
    [measurements, water],
  )
}
