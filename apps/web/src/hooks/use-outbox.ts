import { useMemo, useSyncExternalStore } from "react"

import { outbox } from "@/api/outbox-store"
import { useSessionUser } from "@/hooks/use-session-user"
import type { LastSync, OutboxEntry } from "@/lib/outbox"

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
  return useSyncExternalStore(outbox.subscribe, outbox.getSnapshot).length
}

export function useIsSyncing(): boolean {
  return useSyncExternalStore(outbox.subscribe, () => outbox.isSyncing)
}

/** The last run that sent changes and ended "done"; null until one does. */
export function useLastSync(): LastSync | null {
  return useSyncExternalStore(outbox.subscribe, () => outbox.lastSync)
}
