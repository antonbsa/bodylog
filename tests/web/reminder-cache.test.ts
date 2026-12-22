import { afterEach, describe, expect, it, vi } from "vitest"

import {
  getCachedReminderOn,
  saveCachedReminderOn,
} from "../../apps/web/src/lib/reminder-cache"

const KEY = "bodylog-reminder-on"

function stubStorage(storage: Partial<Storage>) {
  vi.stubGlobal("window", { localStorage: storage })
}

function throwingStorage() {
  const fail = () => {
    throw new Error("storage blocked")
  }

  return { getItem: fail, setItem: fail }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("getCachedReminderOn", () => {
  it("is null when nothing is stored", () => {
    stubStorage({ getItem: () => null })

    expect(getCachedReminderOn("daily")).toBeNull()
  })

  it("reads a stored on and off", () => {
    stubStorage({ getItem: (key) => (key === KEY ? "true" : null) })
    expect(getCachedReminderOn("daily")).toBe(true)

    stubStorage({ getItem: (key) => (key === KEY ? "false" : null) })
    expect(getCachedReminderOn("daily")).toBe(false)
  })

  it("is null for an unknown stored value", () => {
    stubStorage({ getItem: () => "yes" })

    expect(getCachedReminderOn("daily")).toBeNull()
  })

  it("is null when storage throws", () => {
    stubStorage(throwingStorage())

    expect(getCachedReminderOn("daily")).toBeNull()
  })
})

describe("saveCachedReminderOn", () => {
  it("writes the state under the reminder key", () => {
    const setItem = vi.fn()

    stubStorage({ setItem })
    saveCachedReminderOn("daily", false)

    expect(setItem).toHaveBeenCalledWith(KEY, "false")
  })

  it("keeps the water reminder under its own key", () => {
    const setItem = vi.fn()

    stubStorage({ setItem })
    saveCachedReminderOn("water", true)

    expect(setItem).toHaveBeenCalledWith("bodylog-water-reminder-on", "true")
  })

  it("ignores a storage that throws", () => {
    stubStorage(throwingStorage())

    expect(() => saveCachedReminderOn("daily", true)).not.toThrow()
  })
})
