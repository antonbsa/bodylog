import { useMemo, useSyncExternalStore } from "react"

import { waterQueue } from "@/api/water-queue-store"
import { useSessionUser } from "@/hooks/use-session-user"
import type { WaterQueueEntry } from "@/lib/water-queue"

/** The signed-in user's queued Water changes, oldest first; stable between changes. */
export function useWaterQueueEntries(): readonly WaterQueueEntry[] {
  const all = useSyncExternalStore(waterQueue.subscribe, waterQueue.getSnapshot)
  const userId = useSessionUser().data?.id

  return useMemo(
    () => all.filter((entry) => entry.userId === userId),
    [all, userId],
  )
}
