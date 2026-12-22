import { ApiError } from "@errors"
import type { WaterLogInput } from "@contracts/water"
import { judge, type SyncOutcome, type Verdict } from "@/lib/outbox-sync"
import type { WaterQueue, WaterQueueEntry } from "@/lib/water-queue"

export type WaterSyncGateway = {
  put: (id: string, input: WaterLogInput) => Promise<void>
  remove: (id: string) => Promise<void>
}

export type WaterSyncHooks = {
  /** The server now has the drink, or no longer has it. */
  onSent?: (entry: WaterQueueEntry) => void
}

/** Null when the server took the entry. */
async function sendOne(
  entry: WaterQueueEntry,
  gateway: WaterSyncGateway,
): Promise<Exclude<Verdict, { kind: "sent" }> | null> {
  try {
    if (entry.op === "delete") {
      await gateway.remove(entry.id)
    } else {
      await gateway.put(entry.id, {
        amountMl: entry.amountMl,
        loggedAt: entry.loggedAt,
      })
    }

    return null
  } catch (error) {
    if (
      entry.op === "delete" &&
      error instanceof ApiError &&
      error.statusCode === 404
    ) {
      return null
    }

    return judge(error) as Exclude<Verdict, { kind: "sent" }>
  }
}

/** Builds the Water queue's sync, with the outbox's error policy: pending entries of `userId` go out oldest first, and the run never overlaps itself. */
export function createWaterSync(queue: WaterQueue, gateway: WaterSyncGateway) {
  let inFlight: Promise<SyncOutcome> | null = null
  let passAgain = false

  async function run(
    userId: string,
    hooks: WaterSyncHooks,
  ): Promise<SyncOutcome> {
    queue.setSyncing(true)

    let sent = 0
    let outcome: SyncOutcome = "retry-later"

    try {
      do {
        passAgain = false

        for (const { id } of queue.getSnapshot()) {
          const queued = queue.get(id)

          if (queued?.userId !== userId || queued.status !== "pending") {
            continue
          }

          if (queued.op === "put") {
            // Before the request, so an Undo made while it is in flight queues a delete.
            await queue.markAttempted(id)
          }

          const entry = queue.get(id)

          if (!entry) {
            continue
          }

          const verdict = await sendOne(entry, gateway)

          if (verdict?.kind === "stop") {
            outcome = verdict.outcome

            return outcome
          }

          // Replaced while in flight: the Undo stays queued and gets its own try.
          const isCurrent = queue.get(id) === entry

          if (verdict) {
            if (isCurrent) {
              await queue.markFailed(id, verdict.errorCode)
            }

            continue
          }

          if (isCurrent) {
            await queue.discard(id)
          }

          sent += 1
          hooks.onSent?.(entry)
        }
      } while (passAgain)

      outcome = "done"

      return outcome
    } finally {
      queue.setSyncing(
        false,
        outcome === "done" && sent > 0 ? { at: Date.now(), sent } : undefined,
      )
    }
  }

  return function sync(
    userId: string,
    hooks: WaterSyncHooks = {},
  ): Promise<SyncOutcome> {
    if (inFlight) {
      passAgain = true

      return inFlight
    }

    inFlight = run(userId, hooks).finally(() => {
      inFlight = null
    })

    return inFlight
  }
}
