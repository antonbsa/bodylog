import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  ApiError,
  type AppError,
  InternalServerError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../infra/errors"
import { Outbox, type OutboxEntry } from "../../apps/web/src/lib/outbox"
import {
  createOutboxSync,
  type SyncGateway,
} from "../../apps/web/src/lib/outbox-sync"
import type { Measurement } from "../../contracts/measurements"

const record = (updatedAt: string, id = "m1"): Measurement => ({
  alcohol: null,
  bodyFatPercentage: null,
  createdAt: "t0",
  date: "2026-06-10",
  disposition: null,
  energy: null,
  id,
  jointPain: {},
  musclePercentage: null,
  notes: null,
  offProtocol: null,
  restingMetabolismKcal: null,
  sick: null,
  sleepHours: null,
  updatedAt,
  waistCm: null,
  weightKg: 80,
})

const apiError = (error: AppError) => new ApiError(error.toJSON())

let outbox: Outbox
let gateway: { [K in keyof SyncGateway]: ReturnType<typeof vi.fn> }
let sync: ReturnType<typeof createOutboxSync>

beforeEach(() => {
  outbox = new Outbox({
    clear: async () => undefined,
    readAll: async () => [],
    remove: async () => undefined,
    write: async () => undefined,
  })
  gateway = {
    read: vi.fn(async () => null),
    remove: vi.fn(async () => undefined),
    save: vi.fn(async () => record("saved")),
  }
  sync = createOutboxSync(outbox, gateway as unknown as SyncGateway)
})

const entryOf = (date: string): OutboxEntry | undefined => outbox.get(date)

describe("outbox sync", () => {
  it("sends a save for a new date and drops the entry", async () => {
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)
    const onSent = vi.fn()

    expect(await sync("u1", { onSent })).toBe("done")
    expect(gateway.save).toHaveBeenCalledWith("2026-06-10", { weightKg: 80 })
    expect(outbox.getSnapshot()).toEqual([])
    expect(onSent).toHaveBeenCalledWith(
      expect.objectContaining({ date: "2026-06-10" }),
      record("saved"),
    )
  })

  it("sends a save when the server record still has the base's updatedAt", async () => {
    gateway.read.mockResolvedValue(record("t1"))
    await outbox.queueSave(
      "u1",
      "2026-06-10",
      { weightKg: 80 },
      {
        id: "m1",
        updatedAt: "t1",
      },
    )

    expect(await sync("u1")).toBe("done")
    expect(gateway.save).toHaveBeenCalled()
  })

  it("fails the entry as a conflict, keeping its values, when the server record changed", async () => {
    gateway.read.mockResolvedValue(record("t2"))
    await outbox.queueSave(
      "u1",
      "2026-06-10",
      { weightKg: 81 },
      {
        id: "m1",
        updatedAt: "t1",
      },
    )

    expect(await sync("u1")).toBe("done")
    expect(gateway.save).not.toHaveBeenCalled()
    expect(entryOf("2026-06-10")).toMatchObject({
      failure: "conflict",
      input: { weightKg: 81 },
      status: "failed",
    })
  })

  it("counts a save as sent when the changed server record already holds its values", async () => {
    const applied: Measurement = {
      alcohol: null,
      bodyFatPercentage: 20.5,
      createdAt: "t0",
      date: "2026-06-10",
      disposition: null,
      energy: null,
      id: "m1",
      jointPain: { kneeLeft: 2 },
      musclePercentage: null,
      notes: "after run",
      offProtocol: true,
      restingMetabolismKcal: null,
      sick: null,
      sleepHours: null,
      updatedAt: "t2",
      waistCm: null,
      weightKg: 80,
    }

    gateway.read.mockResolvedValue(applied)
    await outbox.queueSave(
      "u1",
      "2026-06-10",
      {
        bodyFatPercentage: 20.5,
        jointPain: { kneeLeft: 2, neck: null },
        notes: " after run ",
        offProtocol: true,
        sick: false,
        weightKg: 80,
      },
      { id: "m1", updatedAt: "t1" },
    )

    expect(await sync("u1")).toBe("done")
    expect(gateway.save).not.toHaveBeenCalled()
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("fails the entry as a conflict when a record exists where the entry knew of none", async () => {
    gateway.read.mockResolvedValue(record("t1"))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 81 }, null)

    await sync("u1")

    expect(gateway.save).not.toHaveBeenCalled()
    expect(entryOf("2026-06-10")?.failure).toBe("conflict")
  })

  it("fails a save as a conflict when its record was deleted on the server", async () => {
    await outbox.queueSave(
      "u1",
      "2026-06-10",
      { weightKg: 80 },
      {
        id: "m1",
        updatedAt: "t1",
      },
    )

    await sync("u1")

    expect(entryOf("2026-06-10")?.failure).toBe("conflict")
  })

  it("sends a delete of the record it was based on", async () => {
    gateway.read.mockResolvedValue(record("t1"))
    await outbox.queueDelete("u1", "2026-06-10", { id: "m1", updatedAt: "t1" })

    await sync("u1")

    expect(gateway.remove).toHaveBeenCalledWith("m1")
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("counts a delete as sent when the record is already gone", async () => {
    await outbox.queueDelete("u1", "2026-06-10", { id: "m1", updatedAt: "t1" })

    await sync("u1")

    expect(gateway.remove).not.toHaveBeenCalled()
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("counts a delete answered with 404 as sent", async () => {
    gateway.read.mockResolvedValue(record("t1"))
    gateway.remove.mockRejectedValue(apiError(new NotFoundError()))
    await outbox.queueDelete("u1", "2026-06-10", { id: "m1", updatedAt: "t1" })

    expect(await sync("u1")).toBe("done")
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("fails the entry for good on a 4xx other than 401", async () => {
    gateway.save.mockRejectedValue(apiError(new ValidationError()))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    expect(await sync("u1")).toBe("done")
    expect(entryOf("2026-06-10")).toMatchObject({
      errorCode: "VALIDATION_FAILED",
      failure: "rejected",
      status: "failed",
    })
  })

  it("keeps the entry pending and stops on a 5xx", async () => {
    gateway.save.mockRejectedValue(apiError(new InternalServerError()))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)
    await outbox.queueSave("u1", "2026-06-11", { weightKg: 81 }, null)

    expect(await sync("u1")).toBe("retry-later")
    expect(outbox.getSnapshot().map((entry) => entry.status)).toEqual([
      "pending",
      "pending",
    ])
    expect(gateway.save).toHaveBeenCalledTimes(1)
  })

  it("keeps the entry pending on a network error", async () => {
    gateway.read.mockRejectedValue(new TypeError("Failed to fetch"))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    expect(await sync("u1")).toBe("retry-later")
    expect(entryOf("2026-06-10")?.status).toBe("pending")
  })

  it("stops on a 401 and keeps the whole outbox", async () => {
    gateway.read.mockRejectedValue(apiError(new UnauthorizedError()))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)
    await outbox.queueSave("u1", "2026-06-11", { weightKg: 81 }, null)

    expect(await sync("u1")).toBe("unauthorized")
    expect(outbox.getSnapshot()).toHaveLength(2)
    expect(outbox.getSnapshot().every((e) => e.status === "pending")).toBe(true)
  })

  it("skips failed entries and entries of another user", async () => {
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)
    await outbox.markFailed("2026-06-10", "rejected")
    await outbox.queueSave("u2", "2026-06-11", { weightKg: 81 }, null)

    await sync("u1")

    expect(gateway.read).not.toHaveBeenCalled()
  })

  it("flags the sync as in flight while it runs and never overlaps itself", async () => {
    let release = () => {}

    gateway.save.mockImplementation(
      () => new Promise((resolve) => (release = () => resolve(record("s")))),
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    const first = sync("u1")
    const second = sync("u1")

    await vi.waitFor(() => expect(gateway.save).toHaveBeenCalled())
    expect(outbox.isSyncing).toBe(true)
    release()
    await Promise.all([first, second])

    expect(outbox.isSyncing).toBe(false)
    expect(gateway.save).toHaveBeenCalledTimes(1)
  })

  it("keeps an entry saved again while its older version was in flight, on top of the server's answer", async () => {
    let release = () => {}

    gateway.save.mockImplementation(
      () =>
        new Promise((resolve) => (release = () => resolve(record("t-sent")))),
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    const running = sync("u1")

    await vi.waitFor(() => expect(gateway.save).toHaveBeenCalled())
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 85 }, null)
    release()
    await running

    expect(entryOf("2026-06-10")).toMatchObject({
      baseUpdatedAt: "t-sent",
      id: "m1",
      input: { weightKg: 85 },
    })
  })

  it("keeps an entry saved again while its older version was rejected in flight pending", async () => {
    let fail: (error: unknown) => void = () => {}

    gateway.save.mockImplementationOnce(
      () => new Promise((_resolve, reject) => (fail = reject)),
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 999 }, null)

    const running = sync("u1")

    await vi.waitFor(() => expect(gateway.save).toHaveBeenCalled())
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 85 }, null)
    const again = sync("u1")

    fail(apiError(new ValidationError()))
    await Promise.all([running, again])

    expect(gateway.save).toHaveBeenLastCalledWith("2026-06-10", {
      weightKg: 85,
    })
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("never sends a save deleted before its turn in a run", async () => {
    let release = () => {}

    gateway.save.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(record("t1")))),
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)
    await outbox.queueSave("u1", "2026-06-11", { weightKg: 81 }, null)

    const running = sync("u1")

    await vi.waitFor(() => expect(gateway.save).toHaveBeenCalled())
    await outbox.queueDelete("u1", "2026-06-11", null)
    const again = sync("u1")

    release()
    await Promise.all([running, again])

    expect(gateway.save).toHaveBeenCalledTimes(1)
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("deletes the record a save in flight creates when the date is deleted meanwhile", async () => {
    let release = () => {}

    gateway.save.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(record("t1")))),
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    const running = sync("u1")

    await vi.waitFor(() => expect(gateway.save).toHaveBeenCalled())
    gateway.read.mockResolvedValue(record("t1"))
    await outbox.queueDelete("u1", "2026-06-10", null)
    const again = sync("u1")

    release()
    await Promise.all([running, again])

    expect(gateway.remove).toHaveBeenCalledWith("m1")
    expect(outbox.getSnapshot()).toEqual([])
  })

  it("sends changes queued while a run was in flight before it ends", async () => {
    let release = () => {}

    gateway.save.mockImplementationOnce(
      () =>
        new Promise((resolve) => (release = () => resolve(record("t-sent")))),
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    const running = sync("u1")

    await vi.waitFor(() => expect(gateway.save).toHaveBeenCalled())
    gateway.read.mockImplementation(async (date: string) =>
      date === "2026-06-10" ? record("t-sent") : null,
    )
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 85 }, null)
    await outbox.queueSave("u1", "2026-06-11", { weightKg: 81 }, null)
    const again = sync("u1")

    release()
    await Promise.all([running, again])

    expect(gateway.save).toHaveBeenCalledWith("2026-06-10", { weightKg: 85 })
    expect(gateway.save).toHaveBeenCalledWith("2026-06-11", { weightKg: 81 })
    expect(outbox.getSnapshot()).toEqual([])
  })
})

describe("outbox last sync", () => {
  it("records how many changes a done run sent", async () => {
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)
    await outbox.queueSave("u1", "2026-06-11", { weightKg: 81 }, null)

    expect(outbox.lastSync).toBeNull()
    expect(await sync("u1")).toBe("done")
    expect(outbox.lastSync).toEqual({ at: expect.any(Number), sent: 2 })
    expect(outbox.isSyncing).toBe(false)
  })

  it("leaves it alone when a done run sent nothing", async () => {
    expect(await sync("u1")).toBe("done")
    expect(outbox.lastSync).toBeNull()
  })

  it("leaves it alone when the run stops to retry later", async () => {
    gateway.save.mockRejectedValue(apiError(new InternalServerError()))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    expect(await sync("u1")).toBe("retry-later")
    expect(outbox.lastSync).toBeNull()
  })

  it("leaves it alone when the session is unauthorized", async () => {
    gateway.save.mockRejectedValue(apiError(new UnauthorizedError()))
    await outbox.queueSave("u1", "2026-06-10", { weightKg: 80 }, null)

    expect(await sync("u1")).toBe("unauthorized")
    expect(outbox.lastSync).toBeNull()
  })
})
