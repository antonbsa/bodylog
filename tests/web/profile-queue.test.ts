import { beforeEach, describe, expect, it } from "vitest"

import type { SessionUser } from "../../contracts/auth"
import {
  needsServerAnswer,
  ProfileQueue,
  type PendingProfile,
} from "../../apps/web/src/lib/profile-queue"

let stored: PendingProfile | null
let queue: ProfileQueue

const user = {
  heightCm: 170,
  id: "u1",
  language: "en",
  lengthUnit: "cm",
} as SessionUser

beforeEach(() => {
  stored = null
  queue = new ProfileQueue({
    clear: async () => {
      stored = null
    },
    read: async () => stored,
    write: async (pending) => {
      stored = pending
    },
  })
})

describe("ProfileQueue", () => {
  it("merges edits into one patch, the latest value of a field winning", async () => {
    await queue.queue("u1", { heightCm: 171, language: "pt-BR" })
    await queue.queue("u1", { heightCm: 172 })

    expect(queue.getSnapshot()?.patch).toEqual({
      heightCm: 172,
      language: "pt-BR",
    })
    expect(stored).toEqual(queue.getSnapshot())
  })

  it("starts over when another user's edits were waiting", async () => {
    await queue.queue("u2", { language: "es" })
    await queue.queue("u1", { heightCm: 171 })

    expect(queue.getSnapshot()).toEqual({
      patch: { heightCm: 171 },
      userId: "u1",
    })
  })

  it("restores the stored patch on load", async () => {
    stored = { patch: { language: "es" }, userId: "u1" }
    await queue.load()

    expect(queue.getSnapshot()).toBe(stored)
  })

  it("puts the waiting edits on top of the server's user, for that user only", async () => {
    await queue.queue("u1", { heightCm: 180 })

    expect(queue.applyTo(user).heightCm).toBe(180)
    expect(queue.applyTo({ ...user, id: "u2" }).heightCm).toBe(170)
  })

  it("settles a sent patch but keeps one that grew meanwhile", async () => {
    await queue.queue("u1", { heightCm: 171 })
    const sent = queue.getSnapshot() as PendingProfile

    await queue.queue("u1", { language: "es" })
    await queue.settle(sent)

    expect(queue.getSnapshot()?.patch).toEqual({
      heightCm: 171,
      language: "es",
    })

    await queue.settle(queue.getSnapshot() as PendingProfile)

    expect(queue.getSnapshot()).toBeNull()
    expect(stored).toBeNull()
  })

  it("tells listeners when the queue changes", async () => {
    let calls = 0
    const unsubscribe = queue.subscribe(() => (calls += 1))

    await queue.queue("u1", { heightCm: 171 })
    await queue.clear()
    unsubscribe()
    await queue.queue("u1", { heightCm: 172 })

    expect(calls).toBe(2)
  })
})

describe("needsServerAnswer", () => {
  const off = { waterTargetMl: null } as SessionUser
  const setUp = { waterTargetMl: 2500 } as SessionUser

  it("holds only for turning Water on for the first time", () => {
    expect(needsServerAnswer({ waterEnabled: true }, off)).toBe(true)
    expect(needsServerAnswer({ waterEnabled: true }, setUp)).toBe(false)
    expect(needsServerAnswer({ waterEnabled: false }, setUp)).toBe(false)
    expect(needsServerAnswer({ language: "en" }, off)).toBe(false)
  })
})
