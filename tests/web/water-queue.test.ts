import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  shownWaterToday,
  WaterQueue,
  type WaterQueueEntry,
} from "../../apps/web/src/lib/water-queue"

const log = (id: string, amountMl: number, hour = 10) => ({
  amountMl,
  date: "2026-06-10",
  id,
  loggedAt: `2026-06-10T${String(hour).padStart(2, "0")}:00:00.000Z`,
})

let stored: Map<string, WaterQueueEntry>
let queue: WaterQueue

const makeQueue = () =>
  new WaterQueue({
    clear: async () => stored.clear(),
    readAll: async () => [...stored.values()],
    remove: async (id) => {
      stored.delete(id)
    },
    write: async (entry) => {
      stored.set(entry.id, entry)
    },
  })

beforeEach(() => {
  stored = new Map()
  queue = makeQueue()
})

const ops = () => queue.getSnapshot().map(({ id, op }) => `${op} ${id}`)

describe("water queue", () => {
  it("keeps every drink of a day, oldest first, across a reload", async () => {
    await queue.queuePut("u1", log("b", 250, 11), { attempted: false })
    await queue.queuePut("u1", log("a", 500, 9), { attempted: false })

    const reopened = makeQueue()

    await reopened.load()

    expect(reopened.getSnapshot().map((entry) => entry.id)).toEqual(["a", "b"])
  })

  it("drops a never-sent log on Undo, so nothing is sent for it", async () => {
    await queue.queuePut("u1", log("a", 500), { attempted: false })
    await queue.undo("u1", log("a", 500))

    expect(ops()).toEqual([])
    expect(stored.size).toBe(0)
  })

  it("queues a delete on Undo of a log the server has", async () => {
    await queue.undo("u1", log("a", 500))

    expect(ops()).toEqual(["delete a"])
  })

  it("queues a delete on Undo of a log that was sent without an answer", async () => {
    await queue.queuePut("u1", log("a", 500), { attempted: true })
    await queue.undo("u1", log("a", 500))

    expect(ops()).toEqual(["delete a"])
  })

  it("drops a refused log on Undo, since the server never stored it", async () => {
    await queue.queuePut("u1", log("a", 500), { attempted: true })
    await queue.markFailed("a", "WATER_LOG_TIME_OUT_OF_RANGE")
    await queue.undo("u1", log("a", 500))

    expect(ops()).toEqual([])
  })

  it("drops another user's entries and tells listeners", async () => {
    const listener = vi.fn()

    await queue.queuePut("u1", log("a", 500), { attempted: false })
    await queue.queuePut("u2", log("b", 250), { attempted: false })
    queue.subscribe(listener)
    await queue.discardOtherUsers("u2")

    expect(ops()).toEqual(["put b"])
    expect(listener).toHaveBeenCalled()
  })
})

describe("today's shown water", () => {
  const today = { logs: [log("server", 300)], totalMl: 300 }
  const shown = (date = "2026-06-10", server = today) =>
    shownWaterToday(server, queue.getSnapshot(), date)

  it("adds the date's pending logs to the server total", async () => {
    await queue.queuePut("u1", log("a", 500), { attempted: false })
    await queue.queuePut("u1", log("b", -100), { attempted: false })

    expect(shown()).toEqual({ hasPending: true, totalMl: 700 })
  })

  it("starts a new date at zero plus that date's pending logs", async () => {
    await queue.queuePut("u1", log("a", 500), { attempted: false })

    expect(shown("2026-06-11", { logs: [], totalMl: 0 })).toEqual({
      hasPending: false,
      totalMl: 0,
    })
  })

  it("counts a sent log once when the server already lists it", async () => {
    await queue.queuePut("u1", log("server", 300), { attempted: true })

    expect(shown().totalMl).toBe(300)
  })

  it("subtracts a pending delete of a server log only", async () => {
    await queue.undo("u1", log("server", 300))
    await queue.undo("u1", log("unknown", 200))

    expect(shown().totalMl).toBe(0)
  })

  it("leaves refused logs out", async () => {
    await queue.queuePut("u1", log("a", 500), { attempted: true })
    await queue.markFailed("a", "INVALID_WATER_LOG")

    expect(shown()).toEqual({ hasPending: false, totalMl: 300 })
  })
})
