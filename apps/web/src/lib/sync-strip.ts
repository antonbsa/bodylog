import type { LastSync } from "@/lib/outbox"

/** How long the "Synced" confirmation stays after a run that sent changes. */
export const SYNCED_VISIBLE_MS = 3000

export type SyncStripState = {
  count: number
  kind: "offline" | "pending" | "synced" | "syncing"
}

/** Two queues confirm as one: runs that ended within the confirmation window of each other add up. */
export function mergeLastSync(
  a: LastSync | null,
  b: LastSync | null,
): LastSync | null {
  if (!a || !b) {
    return a ?? b
  }

  const [older, newer] = a.at <= b.at ? [a, b] : [b, a]

  return newer.at - older.at < SYNCED_VISIBLE_MS
    ? { at: newer.at, sent: older.sent + newer.sent }
    : newer
}

/** What the strip shows, by precedence: offline, syncing, waiting, then a short "synced"; null hides it. */
export function syncStripState(input: {
  lastSync: LastSync | null
  now: number
  online: boolean
  pendingCount: number
  syncing: boolean
}): SyncStripState | null {
  const { lastSync, now, online, pendingCount, syncing } = input

  if (!online) {
    return { count: pendingCount, kind: "offline" }
  }

  // A run starts on every open and resume, so an empty queue must not flash Syncing.
  if (syncing && pendingCount > 0) {
    return { count: pendingCount, kind: "syncing" }
  }

  if (pendingCount > 0) {
    return { count: pendingCount, kind: "pending" }
  }

  if (lastSync && now - lastSync.at < SYNCED_VISIBLE_MS) {
    return { count: lastSync.sent, kind: "synced" }
  }

  return null
}
