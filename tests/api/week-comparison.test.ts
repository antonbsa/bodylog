import { describe, expect, it } from "vitest"

import type { Measurement } from "../../contracts/measurements"
import { compareWeeks, variationOf } from "../../domain/week-comparison"

const HEIGHT_CM = 168

describe("variationOf", () => {
  it("is stable when the change rounds to zero at the displayed precision", () => {
    expect(variationOf(73.04, 73, 1)).toEqual({
      direction: "stable",
      change: 0,
    })
  })

  it("compares the rounded values", () => {
    expect(variationOf(73.06, 73.04, 1)).toEqual({
      direction: "up",
      change: 0.1,
    })
  })

  it("reports a decrease with a negative change", () => {
    expect(variationOf(72, 72.4, 1)).toEqual({
      direction: "down",
      change: -0.4,
    })
  })

  it("has no comparison when either side is missing", () => {
    const none = { direction: "none", change: 0 }

    expect(variationOf(null, 73, 1)).toEqual(none)
    expect(variationOf(73, undefined, 1)).toEqual(none)
    expect(variationOf(undefined, null, 1)).toEqual(none)
  })

  it("uses zero decimals for kcal-like values", () => {
    expect(variationOf(1500.4, 1500, 0)).toEqual({
      direction: "stable",
      change: 0,
    })
    expect(variationOf(1502, 1500, 0)).toEqual({ direction: "up", change: 2 })
  })
})

describe("compareWeeks", () => {
  it("compares the current partial week against the previous full week", () => {
    const { current, previous } = compareWeeks(
      [
        measurement({ date: "2026-06-01", weightKg: 71 }),
        measurement({ date: "2026-06-07", weightKg: 73 }),
        measurement({ date: "2026-06-08", weightKg: 74 }),
      ],
      { currentDate: "2026-06-10", heightCm: HEIGHT_CM },
    )

    expect(current.weekStartDate).toBe("2026-06-08")
    expect(current.weekEndDate).toBe("2026-06-14")
    expect(current.isCurrentWeek).toBe(true)
    expect(current.isPartialWeek).toBe(true)
    expect(previous.weekStartDate).toBe("2026-06-01")
    expect(previous.weekEndDate).toBe("2026-06-07")
    expect(previous.isCurrentWeek).toBe(false)
    expect(previous.isPartialWeek).toBe(false)
    expect(previous.averages.weightKg).toBe(72)
  })

  it("derives a variation per metric from the week averages", () => {
    const { variations } = compareWeeks(
      [
        measurement({
          date: "2026-06-03",
          weightKg: 72,
          restingMetabolismKcal: 1500,
        }),
        measurement({
          date: "2026-06-10",
          weightKg: 72.4,
          restingMetabolismKcal: 1500.4,
        }),
      ],
      { currentDate: "2026-06-10", heightCm: HEIGHT_CM },
    )

    expect(variations.weightKg).toEqual({ direction: "up", change: 0.4 })
    expect(variations.restingMetabolismKcal).toEqual({
      direction: "stable",
      change: 0,
    })
    expect(variations.waistCm).toEqual({ direction: "none", change: 0 })
  })
})

function measurement(input: {
  date: string
  restingMetabolismKcal?: number | null
  weightKg: number
}): Measurement {
  return {
    id: `measurement-${input.date}`,
    date: input.date,
    weightKg: input.weightKg,
    bodyFatPercentage: null,
    musclePercentage: null,
    restingMetabolismKcal: input.restingMetabolismKcal ?? null,
    waistCm: null,
    sleepHours: null,
    disposition: null,
    energy: null,
    alcohol: null,
    offProtocol: null,
    sick: null,
    jointPain: {},
    notes: null,
    createdAt: "2026-06-10T12:00:00.000Z",
    updatedAt: "2026-06-10T12:00:00.000Z",
  }
}
