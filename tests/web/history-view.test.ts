import { afterEach, describe, expect, it, vi } from "vitest"

import {
  getHistoryView,
  saveHistoryView,
} from "../../apps/web/src/utils/history-view"

const KEY = "bodylog-history-view"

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

describe("getHistoryView", () => {
  it("is simple when nothing is stored", () => {
    stubStorage({ getItem: () => null })

    expect(getHistoryView()).toBe("simple")
  })

  it("reads a stored detailed view", () => {
    stubStorage({ getItem: (key) => (key === KEY ? "detailed" : null) })

    expect(getHistoryView()).toBe("detailed")
  })

  it("is simple for an unknown stored value", () => {
    stubStorage({ getItem: () => "compact" })

    expect(getHistoryView()).toBe("simple")
  })

  it("is simple when storage throws", () => {
    stubStorage(throwingStorage())

    expect(getHistoryView()).toBe("simple")
  })
})

describe("saveHistoryView", () => {
  it("writes the view under the history key", () => {
    const setItem = vi.fn()

    stubStorage({ setItem })
    saveHistoryView("detailed")

    expect(setItem).toHaveBeenCalledWith(KEY, "detailed")
  })

  it("does not throw when storage is blocked", () => {
    stubStorage(throwingStorage())

    expect(() => saveHistoryView("detailed")).not.toThrow()
  })
})
