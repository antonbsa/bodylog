import { describe, expect, it } from "vitest"

import {
  dayCenter,
  dayStart,
  getAxisDates,
  getTimeAxis,
  nearestDay,
} from "../../apps/web/src/routes/home/lib/time-axis"

// A Friday; its week is Nov 9–15.
const TODAY = "2026-11-13"
const LONG_AGO = "2024-01-01"

describe("getTimeAxis", () => {
  it("runs from the Monday at or before the period's start to this week's Sunday", () => {
    // 90 days back from Friday Nov 13 is Sunday Aug 16.
    expect(getTimeAxis(LONG_AGO, "90", TODAY)).toEqual({
      barUnit: "week",
      clipped: false,
      end: "2026-11-15",
      start: "2026-08-10",
      today: TODAY,
      windowStart: "2026-08-16",
    })
  })

  it("starts on the 1st when the bars are monthly", () => {
    expect(getTimeAxis(LONG_AGO, "365", TODAY)).toMatchObject({
      barUnit: "month",
      end: "2026-11-15",
      start: "2025-11-01",
      windowStart: "2025-11-14",
    })
  })

  it("starts at the first record of a shorter history", () => {
    expect(getTimeAxis("2026-10-29", "365", TODAY)).toMatchObject({
      barUnit: "week",
      clipped: true,
      start: "2026-10-26",
      windowStart: "2026-10-29",
    })
  })

  it("covers the whole history for all, which is never cut", () => {
    expect(getTimeAxis("2026-10-29", "all", TODAY)).toMatchObject({
      clipped: false,
      start: "2026-10-26",
    })
  })
})

describe("positions", () => {
  // Two weeks, Nov 2 to 15.
  const axis = getTimeAxis("2026-11-02", "all", TODAY)

  it("spreads whole days from the start to past the end", () => {
    expect(dayStart(axis, "2026-11-02")).toBe(0)
    expect(dayStart(axis, "2026-11-09")).toBe(0.5)
    expect(dayStart(axis, "2026-11-16")).toBe(1)
    expect(dayCenter(axis, "2026-11-02")).toBeCloseTo(0.5 / 14)
  })

  it("places a weekly average at its days' mean, counted from any date", () => {
    expect(dayCenter(axis, "2026-11-04", 2.5)).toBeCloseTo(5 / 14)
  })

  it("snaps to the nearest recorded day", () => {
    const dates = ["2026-11-03", "2026-11-10"]

    expect(nearestDay(dates, axis, 0)).toBe("2026-11-03")
    expect(nearestDay(dates, axis, 0.4)).toBe("2026-11-10")
    expect(nearestDay(dates, axis, 1.2)).toBe("2026-11-10")
    expect(nearestDay([], axis, 0.5)).toBeNull()
  })

  it("labels from the start to today, without repeating a date", () => {
    expect(getAxisDates(axis).at(0)).toBe("2026-11-02")
    expect(getAxisDates(axis).at(-1)).toBe(TODAY)
    expect(
      getAxisDates(getTimeAxis("2026-11-10", "all", "2026-11-10")),
    ).toEqual(["2026-11-09", "2026-11-10"])
  })
})
