import { beforeEach, describe, expect, it } from "vitest"

import {
  Outbox,
  type OutboxEntry,
  type OutboxStorage,
} from "../../apps/web/src/lib/outbox"

function memoryStorage() {
  const stored = new Map<string, OutboxEntry>()
  const storage: OutboxStorage = {
    clear: async () => stored.clear(),
    readAll: async () => [...stored.values()],
    remove: async (date) => {
      stored.delete(date)
    },
    write: async (entry) => {
      stored.set(entry.date, entry)
    },
  }

  return { stored, storage }
}

const input = (weightKg: number) => ({ weightKg })
const base = { id: "m1", updatedAt: "2026-06-10T08:00:00.000Z" }

let outbox: Outbox
let stored: Map<string, OutboxEntry>

beforeEach(() => {
  const memory = memoryStorage()

  outbox = new Outbox(memory.storage)
  stored = memory.stored
})

describe("Outbox", () => {
  it("keeps one entry per date: a second save replaces the first", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)
    await outbox.queueSave("u1", "2026-06-10", input(81), null)

    expect(outbox.getSnapshot()).toHaveLength(1)
    expect(outbox.get("2026-06-10")?.input).toEqual(input(81))
    expect(stored.size).toBe(1)
  })

  it("keeps the base of the first offline edit when the date is saved again", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), base)
    await outbox.queueSave("u1", "2026-06-10", input(81), {
      id: "m1",
      updatedAt: "later",
    })

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: base.updatedAt,
      id: "m1",
    })
  })

  it("stores no base for a date with no cached record", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: null,
      op: "put",
      status: "pending",
      userId: "u1",
    })
  })

  it("leaves nothing after a save and a delete of a date never sent", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)
    await outbox.queueDelete("u1", "2026-06-10", null)

    expect(outbox.getSnapshot()).toEqual([])
    expect(stored.size).toBe(0)
  })

  it("turns a delete after an edit of a sent record into a delete of that record", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), base)
    await outbox.queueDelete("u1", "2026-06-10", base)

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: base.updatedAt,
      id: "m1",
      op: "delete",
    })
    expect(outbox.get("2026-06-10")?.input).toBeUndefined()
  })

  it("queues a delete of a cached record", async () => {
    await outbox.queueDelete("u1", "2026-06-10", base)

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: base.updatedAt,
      id: "m1",
      op: "delete",
    })
  })

  it("turns a save after a queued delete into a save on the deleted record", async () => {
    await outbox.queueDelete("u1", "2026-06-10", base)
    await outbox.queueSave("u1", "2026-06-10", input(82), null)

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: base.updatedAt,
      op: "put",
    })
  })

  it("rebases a failed entry on the record the server holds now when saved again", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), base)
    await outbox.markFailed("2026-06-10", "conflict")

    const next = { id: "m1", updatedAt: "newer" }

    await outbox.queueSave("u1", "2026-06-10", input(81), next)

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: "newer",
      status: "pending",
    })
    expect(outbox.get("2026-06-10")?.failure).toBeUndefined()
  })

  it("keeps the values of a failed entry until it is retried or discarded", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)
    await outbox.markFailed("2026-06-10", "rejected", "VALIDATION_FAILED")

    expect(outbox.get("2026-06-10")).toMatchObject({
      errorCode: "VALIDATION_FAILED",
      failure: "rejected",
      input: input(80),
      status: "failed",
    })

    await outbox.retry("2026-06-10", base)

    expect(outbox.get("2026-06-10")).toMatchObject({
      baseUpdatedAt: base.updatedAt,
      input: input(80),
      status: "pending",
    })

    await outbox.discard("2026-06-10")

    expect(outbox.getSnapshot()).toEqual([])
  })

  it("scopes entries to their user: signing in as another user discards them", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)
    await outbox.queueSave("u2", "2026-06-11", input(70), null)
    await outbox.discardOtherUsers("u2")

    expect(outbox.getSnapshot().map((entry) => entry.userId)).toEqual(["u2"])
    expect([...stored.keys()]).toEqual(["2026-06-11"])
  })

  it("restores the entries from storage", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)

    const restored = new Outbox({
      clear: async () => undefined,
      readAll: async () => [...stored.values()],
      remove: async () => undefined,
      write: async () => undefined,
    })

    await restored.load()

    expect(restored.getSnapshot()).toEqual(outbox.getSnapshot())
  })

  it("clears the queue and the storage on sign-out", async () => {
    await outbox.queueSave("u1", "2026-06-10", input(80), null)
    await outbox.clear()

    expect(outbox.getSnapshot()).toEqual([])
    expect(stored.size).toBe(0)
  })

  it("notifies subscribers with a new snapshot on each change", async () => {
    let calls = 0
    const unsubscribe = outbox.subscribe(() => calls++)
    const before = outbox.getSnapshot()

    await outbox.queueSave("u1", "2026-06-10", input(80), null)

    expect(calls).toBe(1)
    expect(outbox.getSnapshot()).not.toBe(before)

    unsubscribe()
    await outbox.discard("2026-06-10")

    expect(calls).toBe(1)
  })
})
