import { afterEach, describe, expect, it, vi } from "vitest"

import {
  getCalendarWeekStart,
  saveCalendarWeekStart,
} from "../../apps/web/src/utils/calendar-week-start"

const KEY = "bodylog-calendar-week-start"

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

describe("getCalendarWeekStart", () => {
  it("is monday when nothing is stored", () => {
    stubStorage({ getItem: () => null })

    expect(getCalendarWeekStart()).toBe("monday")
  })

  it("reads a stored sunday", () => {
    stubStorage({ getItem: (key) => (key === KEY ? "sunday" : null) })

    expect(getCalendarWeekStart()).toBe("sunday")
  })

  it("is monday for an unknown stored value", () => {
    stubStorage({ getItem: () => "saturday" })

    expect(getCalendarWeekStart()).toBe("monday")
  })

  it("is monday when storage throws", () => {
    stubStorage(throwingStorage())

    expect(getCalendarWeekStart()).toBe("monday")
  })
})

describe("saveCalendarWeekStart", () => {
  it("writes the value under the calendar week start key", () => {
    const setItem = vi.fn()

    stubStorage({ setItem })
    saveCalendarWeekStart("sunday")

    expect(setItem).toHaveBeenCalledWith(KEY, "sunday")
  })

  it("does not throw when storage is blocked", () => {
    stubStorage(throwingStorage())

    expect(() => saveCalendarWeekStart("sunday")).not.toThrow()
  })
})
