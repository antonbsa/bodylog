import { describe, expect, it } from "vitest"

import {
  getPeriodChange,
  getPeriodName,
} from "../../apps/web/src/routes/home/lib/period-change"
import {
  getTrendMetric,
  getWindowChip,
  type WeeklyAverage,
} from "../../apps/web/src/lib/trend-metrics"

const weight = getTrendMetric("weightKg", "%")

const weeks = (...averages: number[]): WeeklyAverage[] =>
  averages.map((average, index) => ({
    average,
    count: 3,
    offset: index * 7,
    weekEndDate: "2026-11-15",
    weekStartDate: "2026-11-09",
  }))

describe("getPeriodChange", () => {
  it("compares the last weekly average with the first", () => {
    expect(getPeriodChange("en", weeks(78, 90, 76.5), weight)).toBe(
      "1.5 kg less",
    )
    expect(getPeriodChange("pt-BR", weeks(76.5, 78), weight)).toBe(
      "1,5 kg a mais",
    )
  })

  it("agrees with the chip Trends shows for the same weeks", () => {
    // 0.04 apart, but the shown values 76.4 and 76.5 are not equal.
    const near = weeks(76.44, 76.48)

    expect(getWindowChip("en", near, weight).text).toBe("Up 0.1 kg")
    expect(getPeriodChange("en", near, weight)).toBe("0.1 kg more")
  })

  it("says when nothing changed or there is nothing to compare", () => {
    expect(getPeriodChange("en", weeks(76, 76.04), weight)).toBe("No change")
    expect(getPeriodChange("en", weeks(76), weight)).toBe("No comparison")
    expect(getPeriodChange("en", [], weight)).toBe("No comparison")
  })
})

describe("getPeriodName", () => {
  const start = "2026-10-29"

  it("names the period, or the first record of a shorter history", () => {
    expect(
      getPeriodName("en", "90", { clipped: false, start }, "2026-11-13"),
    ).toBe("In 90 days")
    expect(
      getPeriodName("en", "90", { clipped: true, start }, "2026-11-13"),
    ).toBe("Since Oct 29")
    expect(
      getPeriodName("pt-BR", "all", { clipped: false, start }, "2026-11-13"),
    ).toBe("Desde o início")
  })
})
