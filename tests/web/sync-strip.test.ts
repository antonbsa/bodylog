import { describe, expect, it } from "vitest"

import {
  SYNCED_VISIBLE_MS,
  syncStripState,
} from "../../apps/web/src/lib/sync-strip"

const base = {
  lastSync: null,
  now: 10_000,
  online: true,
  pendingCount: 0,
  syncing: false,
}

describe("sync strip state", () => {
  it("is hidden when online with nothing to report", () => {
    expect(syncStripState(base)).toBeNull()
  })

  it("is offline first, with the queued count", () => {
    expect(
      syncStripState({
        ...base,
        online: false,
        pendingCount: 2,
        syncing: true,
      }),
    ).toEqual({ count: 2, kind: "offline" })
    expect(syncStripState({ ...base, online: false })).toEqual({
      count: 0,
      kind: "offline",
    })
  })

  it("is syncing before waiting", () => {
    expect(syncStripState({ ...base, pendingCount: 3, syncing: true })).toEqual(
      { count: 3, kind: "syncing" },
    )
  })

  it("stays hidden while a run checks an empty queue", () => {
    expect(syncStripState({ ...base, syncing: true })).toBeNull()
  })

  it("waits when online, idle and changes remain", () => {
    expect(syncStripState({ ...base, pendingCount: 1 })).toEqual({
      count: 1,
      kind: "pending",
    })
  })

  it("confirms only within the window, with the run's count", () => {
    const at = base.now - (SYNCED_VISIBLE_MS - 1)

    expect(syncStripState({ ...base, lastSync: { at, sent: 4 } })).toEqual({
      count: 4,
      kind: "synced",
    })
    expect(
      syncStripState({
        ...base,
        lastSync: { at: base.now - SYNCED_VISIBLE_MS, sent: 4 },
      }),
    ).toBeNull()
  })

  it("never confirms while changes are pending or offline", () => {
    const lastSync = { at: base.now, sent: 1 }

    expect(syncStripState({ ...base, lastSync, pendingCount: 1 })?.kind).toBe(
      "pending",
    )
    expect(syncStripState({ ...base, lastSync, online: false })?.kind).toBe(
      "offline",
    )
  })
})
