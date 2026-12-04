import { afterEach, describe, expect, it, vi } from "vitest"

import {
  getCachedReminderOn,
  saveCachedReminderOn,
} from "../../apps/web/src/utils/reminder-cache"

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

    expect(getCachedReminderOn()).toBeNull()
  })

  it("reads a stored on and off", () => {
    stubStorage({ getItem: (key) => (key === KEY ? "true" : null) })
    expect(getCachedReminderOn()).toBe(true)

    stubStorage({ getItem: (key) => (key === KEY ? "false" : null) })
    expect(getCachedReminderOn()).toBe(false)
  })

  it("is null for an unknown stored value", () => {
    stubStorage({ getItem: () => "yes" })

    expect(getCachedReminderOn()).toBeNull()
  })

  it("is null when storage throws", () => {
    stubStorage(throwingStorage())

    expect(getCachedReminderOn()).toBeNull()
  })
})

describe("saveCachedReminderOn", () => {
  it("writes the state under the reminder key", () => {
    const setItem = vi.fn()

    stubStorage({ setItem })
    saveCachedReminderOn(false)

    expect(setItem).toHaveBeenCalledWith(KEY, "false")
  })

  it("ignores a storage that throws", () => {
    stubStorage(throwingStorage())

    expect(() => saveCachedReminderOn(true)).not.toThrow()
  })
})
