import type { LastSync } from "@/lib/outbox"

/** A Water log as the device knows it; `date` is the local date it was logged on. */
export type DeviceWaterLog = {
  amountMl: number
  date: string
  id: string
  loggedAt: string
}

/** One offline change to a Water log: the drink itself, or its Undo. Keyed by log id, so no drink replaces another (ADR 0064). */
export type WaterQueueEntry = DeviceWaterLog & {
  /** A request for the log may have reached the server, so only a delete can undo it. */
  attempted: boolean
  /** Error code of a refusal, for the failed state's text. */
  errorCode?: string
  op: "delete" | "put"
  queuedAt: string
  status: "failed" | "pending"
  userId: string
}

export type WaterQueueStorage = {
  clear: () => Promise<void>
  readAll: () => Promise<WaterQueueEntry[]>
  remove: (id: string) => Promise<void>
  write: (entry: WaterQueueEntry) => Promise<void>
}

/** The offline Water queue: append-only, mirrored to `storage` and observable by the screens. */
export class WaterQueue {
  private byId = new Map<string, WaterQueueEntry>()
  private lastSyncRecord: LastSync | null = null
  private listeners = new Set<() => void>()
  private snapshot: readonly WaterQueueEntry[] = []
  private storage: WaterQueueStorage
  private syncing = false

  constructor(storage: WaterQueueStorage) {
    this.storage = storage
  }

  /** Reads the stored entries; call once on app start. */
  async load() {
    const entries = await this.storage.readAll()

    this.byId = new Map(entries.map((entry) => [entry.id, entry]))
    this.publish()
  }

  /** Oldest change first; stable between changes, as `useSyncExternalStore` requires. */
  getSnapshot = (): readonly WaterQueueEntry[] => this.snapshot

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)

    return () => {
      this.listeners.delete(listener)
    }
  }

  get isSyncing() {
    return this.syncing
  }

  get lastSync() {
    return this.lastSyncRecord
  }

  setSyncing(syncing: boolean, lastSync?: LastSync) {
    this.syncing = syncing

    if (lastSync) {
      this.lastSyncRecord = lastSync
    }

    this.publish()
  }

  get(id: string): WaterQueueEntry | undefined {
    return this.byId.get(id)
  }

  /** Whether changes of `userId` still wait, which a direct write would overtake. */
  hasPending(userId: string) {
    return this.snapshot.some(
      (entry) => entry.userId === userId && entry.status === "pending",
    )
  }

  async queuePut(
    userId: string,
    log: DeviceWaterLog,
    { attempted }: { attempted: boolean },
  ) {
    await this.put({
      ...log,
      attempted,
      op: "put",
      queuedAt: log.loggedAt,
      status: "pending",
      userId,
    })
  }

  /** A log the server can't have leaves the queue; any other queues its delete. */
  async undo(userId: string, log: DeviceWaterLog) {
    const existing = this.byId.get(log.id)

    if (
      existing?.op === "put" &&
      (!existing.attempted || existing.status === "failed")
    ) {
      await this.discard(log.id)

      return
    }

    await this.put({
      ...log,
      attempted: false,
      op: "delete",
      queuedAt: new Date().toISOString(),
      status: "pending",
      userId,
    })
  }

  async markAttempted(id: string) {
    const entry = this.byId.get(id)

    if (entry && !entry.attempted) {
      await this.put({ ...entry, attempted: true })
    }
  }

  async markFailed(id: string, errorCode?: string) {
    const entry = this.byId.get(id)

    if (entry) {
      await this.put({ ...entry, errorCode, status: "failed" })
    }
  }

  async discard(id: string) {
    if (this.byId.delete(id)) {
      this.publish()
    }

    await this.storage.remove(id)
  }

  /** Drops the entries made by anyone but `userId`, who just signed in. */
  async discardOtherUsers(userId: string) {
    for (const entry of [...this.byId.values()]) {
      if (entry.userId !== userId) {
        await this.discard(entry.id)
      }
    }
  }

  async clear() {
    this.byId.clear()
    this.publish()
    await this.storage.clear()
  }

  private async put(entry: WaterQueueEntry) {
    this.byId.set(entry.id, entry)
    this.publish()
    await this.storage.write(entry)
  }

  private publish() {
    this.snapshot = [...this.byId.values()].sort((a, b) =>
      a.queuedAt.localeCompare(b.queuedAt),
    )

    for (const listener of this.listeners) {
      listener()
    }
  }
}

/** The date's total as the card shows it: the server's, plus the pending logs it does not list yet, minus the pending deletes of those it does. */
export function shownWaterToday(
  server: { logs: readonly { id: string }[]; totalMl: number },
  entries: readonly WaterQueueEntry[],
  date: string,
): { hasPending: boolean; totalMl: number } {
  const serverIds = new Set(server.logs.map((log) => log.id))
  const pending = entries.filter(
    (entry) => entry.date === date && entry.status === "pending",
  )
  const change = pending.reduce((sum, entry) => {
    if (entry.op === "put") {
      return serverIds.has(entry.id) ? sum : sum + entry.amountMl
    }

    return serverIds.has(entry.id) ? sum - entry.amountMl : sum
  }, 0)

  return {
    hasPending: pending.length > 0,
    totalMl: Math.max(server.totalMl + change, 0),
  }
}
