import { ApiError } from "@errors"
import { normalizeNotes } from "@domain/measurement"
import type {
  JointKey,
  Measurement,
  MeasurementInput,
} from "@contracts/measurements"
import type { Outbox, OutboxEntry } from "@/lib/outbox"
import { measurementFromEntry } from "@/lib/outbox-overlay"

/** The API calls a sync makes; injected so the policy runs without a network. */
export type SyncGateway = {
  /** The date's current record, or null when it has none. */
  read: (date: string) => Promise<Measurement | null>
  remove: (id: string) => Promise<void>
  save: (date: string, input: MeasurementInput) => Promise<Measurement>
}

export type SyncHooks = {
  /** A change reached the server: `measurement` is its answer, or null for a record that is gone. */
  onSent?: (entry: OutboxEntry, measurement: Measurement | null) => void
}

/** `unauthorized` and `retry-later` stop the run with the rest of the queue kept; the next open, resume or reconnect tries again. */
export type SyncOutcome = "done" | "retry-later" | "unauthorized"

export type Verdict =
  | { kind: "sent"; measurement: Measurement | null }
  | { kind: "failed"; failure: "conflict" | "rejected"; errorCode?: string }
  | { kind: "stop"; outcome: Exclude<SyncOutcome, "done"> }

/** How a failed request decides the entry's fate (ADR 0063): 401 stops and waits, other 4xx fail for good, network errors and 5xx stay pending. */
export function judge(error: unknown): Verdict {
  if (error instanceof ApiError) {
    if (error.statusCode === 401) {
      return { kind: "stop", outcome: "unauthorized" }
    }

    if (error.statusCode >= 400 && error.statusCode < 500) {
      return { errorCode: error.code, failure: "rejected", kind: "failed" }
    }
  }

  return { kind: "stop", outcome: "retry-later" }
}

/** The server wins when its record changed after the offline edit, or exists where the edit knew of none. */
function conflicts(entry: OutboxEntry, current: Measurement | null): boolean {
  return (current?.updatedAt ?? null) !== entry.baseUpdatedAt
}

/** Whether the server's record already holds a save's values, as it does when the save was applied but its answer never arrived. */
function holdsValuesOf(entry: OutboxEntry, current: Measurement): boolean {
  const { jointPain, notes, ...values } = measurementFromEntry(entry, current)
  const joints = Object.entries(jointPain)

  return (
    Object.entries(values).every(
      ([field, value]) => current[field as keyof typeof values] === value,
    ) &&
    (notes === null ? null : normalizeNotes(notes)) === current.notes &&
    joints.length === Object.keys(current.jointPain).length &&
    joints.every(
      ([joint, level]) => current.jointPain[joint as JointKey] === level,
    )
  )
}

async function sendOne(
  entry: OutboxEntry,
  gateway: SyncGateway,
): Promise<Verdict> {
  try {
    const current = await gateway.read(entry.date)

    // A delete of a record that is already gone is done.
    if (entry.op === "delete" && current === null) {
      return { kind: "sent", measurement: null }
    }

    if (conflicts(entry, current)) {
      if (entry.op === "put" && current && holdsValuesOf(entry, current)) {
        return { kind: "sent", measurement: current }
      }

      return { failure: "conflict", kind: "failed" }
    }

    if (entry.op === "delete") {
      await gateway.remove(entry.id ?? "")

      return { kind: "sent", measurement: null }
    }

    const measurement = await gateway.save(
      entry.date,
      entry.input as MeasurementInput,
    )

    return { kind: "sent", measurement }
  } catch (error) {
    if (
      entry.op === "delete" &&
      error instanceof ApiError &&
      error.statusCode === 404
    ) {
      return { kind: "sent", measurement: null }
    }

    return judge(error)
  }
}

/**
 * Builds the sync: pending entries of `userId` go out one by one, oldest date first, and the run never overlaps itself.
 * A call made while a run is in flight makes that run pass over the queue once more, so a change queued meanwhile does not wait for the next trigger.
 */
export function createOutboxSync(outbox: Outbox, gateway: SyncGateway) {
  let inFlight: Promise<SyncOutcome> | null = null
  let passAgain = false

  async function run(userId: string, hooks: SyncHooks): Promise<SyncOutcome> {
    outbox.setSyncing(true)

    let sent = 0
    let outcome: SyncOutcome = "retry-later"

    try {
      do {
        passAgain = false

        for (const { date } of outbox.getSnapshot()) {
          // Read the date's entry at its turn: an earlier send may have given time to replace or drop it.
          const entry = outbox.get(date)

          if (entry?.userId !== userId || entry.status !== "pending") {
            continue
          }

          const verdict = await sendOne(entry, gateway)

          if (verdict.kind === "stop") {
            outcome = verdict.outcome

            return outcome
          }

          // A failure belongs to the values sent; a newer edit made meanwhile still gets its own try.
          if (verdict.kind === "failed" && outbox.get(entry.date) !== entry) {
            continue
          }

          if (verdict.kind === "failed") {
            await outbox.markFailed(
              entry.date,
              verdict.failure,
              verdict.errorCode,
            )
            continue
          }

          // An entry replaced while it was in flight is a newer edit: it stays queued, on top of what the server now holds.
          if (outbox.get(entry.date) === entry) {
            await outbox.discard(entry.date)
          } else {
            await outbox.rebase(
              entry.date,
              verdict.measurement && {
                id: verdict.measurement.id,
                updatedAt: verdict.measurement.updatedAt,
              },
            )
          }

          sent += 1
          hooks.onSent?.(entry, verdict.measurement)
        }
      } while (passAgain)

      outcome = "done"

      return outcome
    } finally {
      outbox.setSyncing(
        false,
        outcome === "done" && sent > 0 ? { at: Date.now(), sent } : undefined,
      )
    }
  }

  return function sync(
    userId: string,
    hooks: SyncHooks = {},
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
