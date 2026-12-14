import { describe, expect, it } from "vitest"

import { translatorFor } from "../../apps/web/src/lib/language"
import { formatFixed } from "../../apps/web/src/lib/number-format"
import { getVariationChip } from "../../apps/web/src/lib/dashboard-summary"
import { DEFAULT_MEASUREMENT_FIELDS } from "../../domain/measurement-fields"
import {
  filterShownMetrics,
  isMetricShown,
} from "../../apps/web/src/lib/measurement-fields"
import {
  MIN_TREND_POINTS,
  TREND_METRICS,
  getLastValue,
  getMetricPoints,
  getPeriodAverage,
  getTrendMetric,
  getTrendWindow,
  getRecordedJoints,
  getSelectionMetricKey,
  getWeeklyAverages,
  getWindowChip,
  getYAxis,
  type MetricPoint,
} from "../../apps/web/src/routes/trends/lib/trend-metrics"
import type { Measurement } from "../../contracts/measurements"
import type { TrendPoint } from "../../contracts/trends"
import { getWeekRange } from "../../domain/week-range"
import { WeekSummary } from "../../domain/week-summary"

const TODAY = "2026-11-13"
const weight = getTrendMetric("weightKg", "%")

const MEASUREMENT: Measurement = {
  alcohol: null,
  bodyFatPercentage: null,
  createdAt: "2026-06-10T12:00:00.000Z",
  date: "2026-06-10",
  disposition: null,
  energy: null,
  id: "measurement",
  jointPain: {},
  musclePercentage: null,
  notes: null,
  offProtocol: null,
  restingMetabolismKcal: null,
  sick: null,
  sleepHours: null,
  updatedAt: "2026-06-10T12:00:00.000Z",
  waistCm: null,
  weightKg: 70,
}

function point(date: string, overrides: Partial<TrendPoint> = {}): TrendPoint {
  return {
    bmi: null,
    bodyFatPercentage: null,
    date,
    disposition: null,
    energy: null,
    alcohol: null,
    jointPain: {},
    musclePercentage: null,
    restingMetabolismKcal: null,
    sleepHours: null,
    waistCm: null,
    weightKg: 72,
    ...overrides,
  }
}

function values(...entries: Array<[string, number]>): MetricPoint[] {
  return entries.map(([date, value]) => ({ date, value }))
}

describe("getMetricPoints", () => {
  it("keeps only days that have the metric", () => {
    const points = [
      point("2026-11-01", { waistCm: 80 }),
      point("2026-11-02"),
      point("2026-11-03", { waistCm: 0 }),
    ]

    expect(getMetricPoints(points, "waistCm")).toEqual(
      values(["2026-11-01", 80], ["2026-11-03", 0]),
    )
  })
})

describe("metrics and units", () => {
  it("offers the metrics in screen order, the body-state scales last and no flag", () => {
    expect(
      TREND_METRICS.map((item) => item.label(translatorFor("pt-BR"))),
    ).toEqual([
      "Peso",
      "Gordura",
      "Músculo",
      "Cintura",
      "Sono",
      "Disposição",
      "Energia",
      "Álcool",
    ])
    expect(TREND_METRICS.map((item) => item.key)).not.toContain("sick")
  })

  it("lists the body-state scales only when the account enabled them", () => {
    const keys = (enabled: Parameters<typeof filterShownMetrics>[1]) =>
      filterShownMetrics(TREND_METRICS, enabled).map((item) => item.key)

    expect(keys(DEFAULT_MEASUREMENT_FIELDS)).not.toContain("alcohol")
    expect(keys([...DEFAULT_MEASUREMENT_FIELDS, "energy", "alcohol"])).toEqual(
      expect.arrayContaining(["energy", "alcohol"]),
    )
    expect(keys(["alcohol"])).toEqual(["weightKg", "alcohol"])
  })

  it("gives the scales one decimal and a points change unit", () => {
    for (const key of ["energy", "alcohol"] as const) {
      expect(getTrendMetric(key, "%")).toMatchObject({
        changeUnit: "pts",
        decimals: 1,
      })
    }
  })

  it("reads the body-state scales from the points, keeping a 0 value", () => {
    const points = [
      point("2026-11-01", { alcohol: 0 }),
      point("2026-11-02", { alcohol: 3, energy: 4 }),
      point("2026-11-03"),
    ]

    expect(getMetricPoints(points, "alcohol")).toEqual(
      values(["2026-11-01", 0], ["2026-11-02", 3]),
    )
    expect(getMetricPoints(points, "energy")).toEqual(values(["2026-11-02", 4]))
  })

  it("shows fat and muscle in kg with a kg change, in % with p.p.", () => {
    expect(getTrendMetric("bodyFatPercentage", "%")).toMatchObject({
      changeUnit: "p.p.",
      unit: "%",
    })
    expect(getTrendMetric("musclePercentage", "mass")).toMatchObject({
      changeUnit: "kg",
      decimals: 1,
      unit: "kg",
    })
  })

  it("ignores the kg unit for the other metrics", () => {
    expect(getTrendMetric("waistCm", "mass")).toMatchObject({
      changeUnit: "cm",
      unit: "cm",
    })
  })
})

describe("kg series", () => {
  const points = [
    point("2026-11-01", { bodyFatPercentage: 20, weightKg: 80 }),
    point("2026-11-02", { bodyFatPercentage: 25, weightKg: null }),
    point("2026-11-03", { bodyFatPercentage: null, weightKg: 79 }),
    point("2026-11-04", { musclePercentage: 40.5, weightKg: 70 }),
    point("2026-11-09", { bodyFatPercentage: 19, weightKg: 78 }),
  ]

  it("is weight times percentage over 100 per day", () => {
    expect(getMetricPoints(points, "bodyFatPercentage", "mass")).toEqual(
      values(["2026-11-01", 16], ["2026-11-09", 14.82]),
    )
    expect(getMetricPoints(points, "musclePercentage", "mass")).toEqual(
      values(["2026-11-04", 28.35]),
    )
  })

  it("drops days missing the weight or the percentage", () => {
    expect(
      getMetricPoints(points, "bodyFatPercentage", "mass").map(
        (item) => item.date,
      ),
    ).toEqual(["2026-11-01", "2026-11-09"])
  })

  it("keeps the percentages in %", () => {
    expect(getMetricPoints(points, "bodyFatPercentage", "%")).toEqual(
      values(["2026-11-01", 20], ["2026-11-02", 25], ["2026-11-09", 19]),
    )
  })

  it("averages weeks and compares them in kg", () => {
    const metric = getTrendMetric("bodyFatPercentage", "mass")
    const weeks = getWeeklyAverages(
      getMetricPoints(points, "bodyFatPercentage", "mass"),
      "2026-11-01",
    )

    expect(weeks.map((week) => week.average)).toEqual([16, 14.82])
    expect(getWindowChip("pt-BR", weeks, metric)).toEqual({
      direction: "down",
      text: "Caiu 1,2 kg",
    })
  })
})

describe("getLastValue", () => {
  const points = [
    point("2026-11-01", { bodyFatPercentage: 20, weightKg: 80 }),
    point("2026-11-02", { bodyFatPercentage: 25, weightKg: null }),
    point("2026-11-03", { bodyFatPercentage: null, weightKg: 79 }),
  ]

  it("is the most recent day that has the metric", () => {
    expect(getLastValue(points, "weightKg", "%")).toBe(79)
    expect(getLastValue(points, "bodyFatPercentage", "%")).toBe(25)
  })

  it("uses the last day that has both weight and percentage in kg", () => {
    expect(getLastValue(points, "bodyFatPercentage", "mass")).toBe(16)
  })

  it("is null without data", () => {
    expect(getLastValue(points, "waistCm", "%")).toBeNull()
    expect(getLastValue(points, "musclePercentage", "mass")).toBeNull()
    expect(getLastValue([], "weightKg", "%")).toBeNull()
  })
})

describe("getTrendWindow", () => {
  const history = values(
    ["2026-01-05", 75],
    ["2026-10-20", 74],
    ["2026-11-01", 73],
    ["2026-11-13", 72],
  )

  it("covers the last N days including today", () => {
    const window = getTrendWindow(history, "14", TODAY)

    expect(window.start).toBe("2026-10-31")
    expect(window.end).toBe(TODAY)
    expect(window.clipped).toBe(false)
    expect(window.points.map((item) => item.date)).toEqual([
      "2026-11-01",
      "2026-11-13",
    ])
  })

  it("clips to the first record when history is shorter than the period", () => {
    const window = getTrendWindow(
      values(["2026-11-01", 73], ["2026-11-13", 72]),
      "90",
      TODAY,
    )

    expect(window.clipped).toBe(true)
    expect(window.start).toBe("2026-11-01")
    expect(window.firstDate).toBe("2026-11-01")
  })

  it("does not clip when the first record is before the window start", () => {
    const window = getTrendWindow(
      values(["2025-06-01", 76], ["2026-11-13", 72]),
      "365",
      TODAY,
    )

    expect(window.clipped).toBe(false)
    expect(window.start).toBe("2025-11-14")
  })

  it("starts Tudo at the first record without clipping", () => {
    const window = getTrendWindow(history, "all", TODAY)

    expect(window.start).toBe("2026-01-05")
    expect(window.clipped).toBe(false)
    expect(window.points).toHaveLength(4)
  })

  it("ignores records after today and handles no data", () => {
    const future = values(["2026-11-14", 70])

    expect(getTrendWindow(future, "30", TODAY).points).toEqual([])
    expect(getTrendWindow([], "30", TODAY).firstDate).toBeNull()
    expect(getTrendWindow([], "all", TODAY).start).toBe("2026-10-31")
  })

  it("flags fewer than the minimum points", () => {
    const window = getTrendWindow(
      values(["2026-11-12", 72], ["2026-11-13", 72]),
      "30",
      TODAY,
    )

    expect(window.points.length).toBeLessThan(MIN_TREND_POINTS)
  })
})

describe("weekly averages", () => {
  const points = values(
    ["2026-11-02", 74],
    ["2026-11-08", 73],
    ["2026-11-09", 72],
    ["2026-11-11", 71],
    ["2026-11-13", 70],
  )

  it("averages each Monday-start week and positions it at the mean day", () => {
    const weeks = getWeeklyAverages(points, "2026-11-02")

    expect(weeks.map((week) => week.weekStartDate)).toEqual([
      "2026-11-02",
      "2026-11-09",
    ])
    expect(weeks[0]).toMatchObject({
      average: 73.5,
      count: 2,
      offset: 3,
      weekEndDate: "2026-11-08",
    })
    expect(weeks[1]?.average).toBeCloseTo(71, 5)
    expect(weeks[1]?.offset).toBeCloseTo(9, 5)
  })

  it("averages the whole period over the in-window points", () => {
    expect(getPeriodAverage(points)).toBeCloseTo(72, 5)
  })

  it("rounds weekly and period averages to 2 decimals like History", () => {
    // The unrounded mean 70.2466.. shows 70,2 at 1 decimal; the rounded 70.25 shows 70,3
    const rounding = values(
      ["2026-11-02", 70.24],
      ["2026-11-03", 70.25],
      ["2026-11-04", 70.25],
    )
    const weekAverage = getWeeklyAverages(rounding, "2026-11-02")[0]?.average

    expect(weekAverage).toBe(70.25)
    expect(getPeriodAverage(rounding)).toBe(70.25)
    expect(formatFixed("pt-BR", weekAverage ?? 0, 1)).toBe("70,3")
  })

  it("buckets weeks like WeekSummary, across a year boundary", () => {
    const dates = ["2026-12-28", "2026-12-31", "2027-01-01", "2027-01-03"]
    const weeks = getWeeklyAverages(
      dates.map((date, index) => ({ date, value: 70 + index })),
      "2026-12-28",
    )
    const summary = WeekSummary.forRange(
      dates.map((date, index) => ({
        ...MEASUREMENT,
        date,
        weightKg: 70 + index,
      })),
      getWeekRange("2026-12-30"),
      { currentDate: "2027-01-10", heightCm: null, isCurrentWeek: false },
    )

    expect(weeks).toHaveLength(1)
    expect(weeks[0]).toMatchObject({
      average: summary.averages.weightKg,
      count: summary.measurementCount,
      weekEndDate: summary.weekEndDate,
      weekStartDate: summary.weekStartDate,
    })
    expect(weeks[0]?.weekEndDate).toBe("2027-01-03")
  })
})

describe("getWindowChip", () => {
  function weeks(first: number, last: number) {
    return getWeeklyAverages(
      values(["2026-11-02", first], ["2026-11-10", last]),
      "2026-11-02",
    )
  }

  it("compares the last week against the first", () => {
    expect(getWindowChip("pt-BR", weeks(74, 72.6), weight)).toEqual({
      direction: "down",
      text: "Caiu 1,4 kg",
    })
  })

  it("has no comparison with fewer than two weeks", () => {
    expect(
      getWindowChip(
        "pt-BR",
        getWeeklyAverages(values(["2026-11-02", 74]), "2026-11-02"),
        weight,
      ),
    ).toEqual({ direction: "none", text: "Sem comparação" })
  })

  it("is stable when the change rounds to zero at the displayed precision", () => {
    expect(getWindowChip("pt-BR", weeks(72.04, 72.01), weight).text).toBe(
      "Estável",
    )
  })

  it("uses whole numbers when the metric has no decimals", () => {
    expect(getVariationChip("pt-BR", 1650.4, 1650.1, "kcal", 0).text).toBe(
      "Estável",
    )
    expect(getVariationChip("pt-BR", 1712, 1650, "kcal", 0)).toEqual({
      direction: "up",
      text: "Subiu 62 kcal",
    })
  })

  it("keeps the one-decimal default for existing callers", () => {
    expect(getVariationChip("pt-BR", 1650.4, 1650.1, "kcal").text).toBe(
      "Subiu 0,3 kcal",
    )
  })
})

describe("getYAxis", () => {
  it("widens a flat series and returns nice ticks", () => {
    const axis = getYAxis([72, 72])

    expect(axis.min).toBeLessThanOrEqual(71.5)
    expect(axis.max).toBeGreaterThanOrEqual(72.5)
    expect(axis.ticks.length).toBeGreaterThan(1)
  })

  it("starts a 0-based scale at 0", () => {
    const axis = getYAxis([0, 2, 5])

    expect(axis.min).toBe(0)
    expect(axis.max).toBeGreaterThanOrEqual(5)
    expect(axis.ticks[0]).toBe(0)
  })

  it("keeps an all-zero series from showing a negative tick", () => {
    const axis = getYAxis([0, 0, 0])

    expect(axis.min).toBe(0)
    expect(axis.max).toBeGreaterThan(axis.min)
    expect(axis.ticks.every((tick) => tick >= 0)).toBe(true)
    expect(axis.ticks.length).toBeGreaterThan(1)
  })

  it("still lets a series with negative values go below 0", () => {
    expect(getYAxis([-2, 1]).min).toBeLessThan(0)
  })

  it("rounds the range out to the step", () => {
    const axis = getYAxis([71.2, 74.6])

    expect(axis.step).toBe(1)
    expect(axis.ticks).toEqual([71, 72, 73, 74, 75])
  })
})

describe("joint pain trends", () => {
  const points = [
    point("2026-11-01", { jointPain: { kneeRight: 2 } }),
    point("2026-11-02", { jointPain: { kneeRight: 4, neck: 1 } }),
    point("2026-11-03"),
  ]

  it("lists the joints with a level in the records, in catalog order", () => {
    expect(getRecordedJoints(points)).toEqual(["neck", "kneeRight"])
    expect(getRecordedJoints(undefined)).toEqual([])
  })

  it("plots the picked joint for joint pain and the metric itself otherwise", () => {
    expect(getSelectionMetricKey("jointPain", "kneeRight")).toBe(
      "jointPain:kneeRight",
    )
    expect(getSelectionMetricKey("jointPain", undefined)).toBe("jointPain:neck")
    expect(getSelectionMetricKey("sleepHours", "kneeRight")).toBe("sleepHours")
    expect(getTrendMetric("jointPain:neck", "%")).toMatchObject({
      changeUnit: "pts",
      decimals: 1,
      unit: "/5",
    })
  })

  it("reads a joint's levels from the points and resolves its metric", () => {
    expect(getMetricPoints(points, "jointPain:kneeRight")).toEqual(
      values(["2026-11-01", 2], ["2026-11-02", 4]),
    )
    expect(
      getTrendMetric("jointPain:kneeRight", "%").label(translatorFor("pt-BR")),
    ).toBe("Dor · Joelho direito")
    expect(
      getTrendMetric("jointPain:kneeRight", "%").label(translatorFor("en")),
    ).toBe("Pain · Right knee")
  })

  it("shows the joint metrics only when the joint pain field is enabled", () => {
    expect(isMetricShown(DEFAULT_MEASUREMENT_FIELDS, "jointPain:neck")).toBe(
      false,
    )
    expect(isMetricShown(["jointPain"], "jointPain:neck")).toBe(true)
  })
})
