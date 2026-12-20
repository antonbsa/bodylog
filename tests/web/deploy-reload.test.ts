import { describe, expect, it, vi } from "vitest"

import {
  createReloadGate,
  hasUnsavedEdits,
  setUnsavedEdits,
} from "../../apps/web/src/lib/deploy-reload"

describe("createReloadGate", () => {
  it("reloads at once when nothing is busy", () => {
    const reload = vi.fn()

    createReloadGate(() => false, reload).request()

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it("waits while busy and reloads once the busy state clears", () => {
    let busy = true
    const reload = vi.fn()
    const gate = createReloadGate(() => busy, reload)

    gate.request()
    gate.recheck()
    expect(reload).not.toHaveBeenCalled()

    busy = false
    gate.recheck()
    gate.recheck()

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it("does nothing without a request", () => {
    const reload = vi.fn()

    createReloadGate(() => false, reload).recheck()

    expect(reload).not.toHaveBeenCalled()
  })
})

describe("unsaved edits flag", () => {
  it("holds while any form has edits", () => {
    setUnsavedEdits("a", true)
    setUnsavedEdits("b", true)
    setUnsavedEdits("a", false)
    expect(hasUnsavedEdits()).toBe(true)

    setUnsavedEdits("b", false)
    expect(hasUnsavedEdits()).toBe(false)
  })
})
