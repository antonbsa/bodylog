import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  ApiError,
  type AppError,
  InternalServerError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../infra/errors"
import { WaterQueue } from "../../apps/web/src/lib/water-queue"
import {
  createWaterSync,
  type WaterSyncGateway,
} from "../../apps/web/src/lib/water-sync"

const log = (id: string, hour = 10) => ({
  amountMl: 500,
  date: "2026-06-10",
  id,
  loggedAt: `2026-06-10T${String(hour).padStart(2, "0")}:00:00.000Z`,
})

const apiError = (error: AppError) => new ApiError(error.toJSON())

let queue: WaterQueue
let gateway: { [K in keyof WaterSyncGateway]: ReturnType<typeof vi.fn> }
let sync: ReturnType<typeof createWaterSync>

beforeEach(() => {
  queue = new WaterQueue({
    clear: async () => undefined,
    readAll: async () => [],
    remove: async () => undefined,
    write: async () => undefined,
  })
  gateway = {
    put: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
  }
  sync = createWaterSync(queue, gateway as unknown as WaterSyncGateway)
})

const addDrinks = async () => {
  await queue.queuePut("u1", log("a", 9), { attempted: false })
  await queue.queuePut("u1", log("b", 11), { attempted: false })
}

const ids = () => queue.getSnapshot().map((entry) => entry.id)

describe("water sync", () => {
  it("sends each drink once, oldest first, with its id and device time", async () => {
    await addDrinks()

    expect(await sync("u1")).toBe("done")
    expect(await sync("u1")).toBe("done")
    expect(gateway.put.mock.calls).toEqual([
      ["a", { amountMl: 500, loggedAt: log("a", 9).loggedAt }],
      ["b", { amountMl: 500, loggedAt: log("b", 11).loggedAt }],
    ])
    expect(ids()).toEqual([])
  })

  it("never sends another user's entries", async () => {
    await addDrinks()

    await sync("u2")

    expect(gateway.put).not.toHaveBeenCalled()
  })

  it("stops on a 401 and keeps the queue", async () => {
    gateway.put.mockRejectedValue(apiError(new UnauthorizedError()))
    await addDrinks()

    expect(await sync("u1")).toBe("unauthorized")
    expect(gateway.put).toHaveBeenCalledTimes(1)
    expect(ids()).toEqual(["a", "b"])
  })

  it("marks a refused entry failed and goes on", async () => {
    gateway.put.mockRejectedValueOnce(apiError(new ValidationError()))
    await addDrinks()

    expect(await sync("u1")).toBe("done")
    expect(queue.get("a")?.status).toBe("failed")
    expect(ids()).toEqual(["a"])
  })

  it.each([
    ["a network error", new TypeError("Failed to fetch")],
    ["a 5xx", apiError(new InternalServerError())],
  ])("keeps the entry pending after %s, marked as sent once", async (_, e) => {
    gateway.put.mockRejectedValue(e)
    await addDrinks()

    expect(await sync("u1")).toBe("retry-later")
    expect(queue.get("a")).toMatchObject({ attempted: true, status: "pending" })
    expect(queue.get("b")).toMatchObject({ attempted: false })
  })

  it("counts a delete answered with 404 as sent", async () => {
    gateway.remove.mockRejectedValue(apiError(new NotFoundError()))
    await queue.undo("u1", log("a"))

    expect(await sync("u1")).toBe("done")
    expect(ids()).toEqual([])
  })

  it("sends the delete of a drink undone while it was in flight", async () => {
    await queue.queuePut("u1", log("a"), { attempted: false })
    gateway.put.mockImplementationOnce(async () => {
      await queue.undo("u1", log("a"))
      sync("u1").catch(() => undefined)
    })

    expect(await sync("u1")).toBe("done")
    expect(gateway.remove).toHaveBeenCalledWith("a")
    expect(ids()).toEqual([])
  })

  it("reports each sent entry", async () => {
    const onSent = vi.fn()

    await queue.queuePut("u1", log("a"), { attempted: false })
    await sync("u1", { onSent })

    expect(onSent).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a", op: "put" }),
    )
    expect(queue.lastSync?.sent).toBe(1)
  })
})

describe("water sync hand-over", () => {
  it("reports a sent entry while it is still queued, so the total never dips", async () => {
    let queuedWhenReported = false

    await queue.queuePut("u1", log("a"), { attempted: false })
    await sync("u1", {
      onSent: async () => {
        queuedWhenReported = queue.get("a") !== undefined
      },
    })

    expect(queuedWhenReported).toBe(true)
    expect(ids()).toEqual([])
  })
})
