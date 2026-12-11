import { afterEach, describe, expect, it, vi } from "vitest"

import {
  detailedGridColumns,
  getHistoryView,
  saveHistoryView,
  simpleGridColumns,
} from "../../apps/web/src/routes/history/lib/history-view"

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

describe("grid columns", () => {
  it("keeps today's detailed grid for the full set of seven columns", () => {
    expect(detailedGridColumns([1, 1, 1.05, 1.1, 1.3, 0.9, 1])).toBe(
      "36px minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1.1fr) minmax(0, 1.3fr) minmax(0, 0.9fr) minmax(0, 1fr)",
    )
  })

  it("shrinks the detailed grid to the columns shown", () => {
    expect(detailedGridColumns([1])).toBe("36px minmax(0, 1fr)")
  })

  it("keeps today's simple grid with weight, fat and muscle", () => {
    expect(simpleGridColumns(3)).toBe("80px repeat(3, minmax(0, 1fr)) 18px")
    expect(simpleGridColumns(1)).toBe("80px repeat(1, minmax(0, 1fr)) 18px")
  })

  it("gives the simple grid's last column 18px per marker slot", () => {
    expect(simpleGridColumns(3, 2)).toBe("80px repeat(3, minmax(0, 1fr)) 36px")
    expect(simpleGridColumns(3, 3)).toBe("80px repeat(3, minmax(0, 1fr)) 54px")
  })

  it("widens the detailed date column by 14px per flag icon shown", () => {
    expect(detailedGridColumns([1], 1)).toBe("50px minmax(0, 1fr)")
    expect(detailedGridColumns([1], 2)).toBe("64px minmax(0, 1fr)")
  })
})
