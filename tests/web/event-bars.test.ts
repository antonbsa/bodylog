import { describe, expect, it } from "vitest"

import type { MarkedTrendPoint } from "../../apps/web/src/lib/outbox-overlay"
import {
  getDaysAxis,
  getEventBars,
  getEventBarsFrom,
  getEventMetric,
  getEventSeriesKey,
  getLastOccurrence,
  type EventSeriesKey,
} from "../../apps/web/src/lib/event-bars"
import type { TrendPeriod } from "../../apps/web/src/lib/trend-metrics"
import { addDays } from "../../domain/date"
import {
  occurrenceLevel,
  type EventMetricKey,
} from "../../domain/event-metrics"
import type { Measurement } from "../../contracts/measurements"
import { getWeekRange } from "../../domain/week-range"
import { WeekSummary } from "../../domain/week-summary"

// A Friday; its week is Nov 9–15.
const TODAY = "2026-11-13"

function point(
  date: string,
  overrides: Partial<MarkedTrendPoint> = {},
): MarkedTrendPoint {
  return {
    alcohol: null,
    bmi: null,
    bodyFatPercentage: null,
    date,
    disposition: null,
    energy: null,
    jointPain: {},
    musclePercentage: null,
    offProtocol: null,
    restingMetabolismKcal: null,
    sick: null,
    sleepHours: null,
    waistCm: null,
    weightKg: 72,
    ...overrides,
  }
}

function barsOf(
  points: MarkedTrendPoint[],
  period: TrendPeriod,
  metric: EventMetricKey = "sick",
  key: EventSeriesKey = metric,
) {
  return getEventBars(points, getEventMetric(metric), key, period, TODAY)
}

describe("occurrenceLevel", () => {
  it("counts alcohol from 1, not none or unrecorded", () => {
    expect(occurrenceLevel(point(TODAY, { alcohol: 0 }), "alcohol")).toBeNull()
    expect(occurrenceLevel(point(TODAY), "alcohol")).toBeNull()
    expect(occurrenceLevel(point(TODAY, { alcohol: 2 }), "alcohol")).toBe(2)
  })

  it("takes the day's highest level for all joints and each joint's own", () => {
    const day = point(TODAY, { jointPain: { kneeRight: 2, shoulderLeft: 4 } })

    expect(occurrenceLevel(day, "jointPain")).toBe(4)
    expect(occurrenceLevel(day, "jointPain:kneeRight")).toBe(2)
    expect(occurrenceLevel(day, "jointPain:neck")).toBeNull()
    expect(occurrenceLevel(point(TODAY), "jointPain")).toBeNull()
  })

  it("counts a set flag", () => {
    expect(occurrenceLevel(point(TODAY, { sick: true }), "sick")).toBe(1)
    expect(occurrenceLevel(point(TODAY), "offProtocol")).toBeNull()
  })
})

describe("getEventSeriesKey", () => {
  it("uses the joint only for joint pain", () => {
    expect(getEventSeriesKey("jointPain", "all")).toBe("jointPain")
    expect(getEventSeriesKey("jointPain", "neck")).toBe("jointPain:neck")
    expect(getEventSeriesKey("sick", "neck")).toBe("sick")
  })
})

describe("getLastOccurrence", () => {
  it("is the latest occurrence up to today, or null", () => {
    const points = [
      point("2026-10-01", { sick: true }),
      point("2026-11-02", { sick: true }),
      point("2026-11-10"),
      point("2026-11-20", { sick: true }),
    ]

    expect(getLastOccurrence(points, "sick", TODAY)).toBe("2026-11-02")
    expect(getLastOccurrence(points, "alcohol", TODAY)).toBeNull()
  })
})

describe("getEventBars", () => {
  const longHistory = point("2020-01-01")

  it("draws whole Monday weeks, moving the start back and keeping empty weeks", () => {
    // 14 days start on Saturday Oct 31, whose week starts on Oct 26.
    const data = barsOf(
      [
        longHistory,
        point("2026-10-25", { sick: true }),
        point("2026-10-26", { sick: true }),
        point("2026-10-27"),
        point("2026-11-13", { sick: true }),
      ],
      "14",
    )

    expect(data.unit).toBe("week")
    expect(
      data.bars.map(({ days, end, recordedDays, start }) => [
        start,
        end,
        days,
        recordedDays,
      ]),
    ).toEqual([
      ["2026-10-26", "2026-11-01", 1, 2],
      ["2026-11-02", "2026-11-08", 0, 0],
      ["2026-11-09", "2026-11-15", 1, 1],
    ])
    expect(data).toMatchObject({ days: 2, recordedDays: 3 })
  })

  it("draws weeks up to 182 days and whole calendar months above", () => {
    const weekly = barsOf([point(addDays(TODAY, -181))], "365")
    const monthly = barsOf([point(addDays(TODAY, -182))], "365")

    expect(weekly.unit).toBe("week")
    expect(monthly.unit).toBe("month")
    expect(monthly.bars[0]).toMatchObject({
      end: "2026-05-31",
      recordedDays: 1,
      start: "2026-05-01",
    })
    expect(monthly.bars.at(-1)).toMatchObject({
      end: "2026-11-30",
      start: "2026-11-01",
    })
    expect(barsOf([longHistory], "90").unit).toBe("week")
    // From Nov 14, 2025 to Nov 13, 2026.
    expect(barsOf([longHistory], "365").bars).toHaveLength(13)
  })

  it("covers February and a year boundary by month", () => {
    const ranges = barsOf([longHistory], "365").bars.map((bar) => bar.end)

    expect(ranges.slice(1, 4)).toEqual([
      "2025-12-31",
      "2026-01-31",
      "2026-02-28",
    ])
  })

  it("starts a fixed period at the account's first record, not the first occurrence", () => {
    const points = [
      point("2026-10-28"),
      point("2026-11-12", { offProtocol: true }),
    ]

    expect(barsOf(points, "90", "offProtocol").bars[0].start).toBe("2026-10-26")
    expect(barsOf(points, "all", "offProtocol").bars[0].start).toBe(
      "2026-11-09",
    )
  })

  it("starts All at the first occurrence of the joint shown", () => {
    const points = [
      point("2026-09-01", { jointPain: { neck: 1 } }),
      point("2026-11-03", { jointPain: { kneeRight: 3 } }),
    ]

    expect(barsOf(points, "all", "jointPain").bars[0].start).toBe("2026-08-31")
    expect(
      barsOf(points, "all", "jointPain", "jointPain:kneeRight").bars[0].start,
    ).toBe("2026-11-02")
  })

  it("stacks days by level and counts a day with two joints once, at the highest", () => {
    const data = barsOf(
      [
        point("2026-11-09", { jointPain: { kneeRight: 2, shoulderLeft: 4 } }),
        point("2026-11-10", { jointPain: { kneeRight: 1 } }),
      ],
      "14",
      "jointPain",
    )

    expect(data.bars.at(-1)).toMatchObject({
      days: 2,
      daysByLevel: [1, 0, 0, 1, 0],
      highestLevel: 4,
    })
  })

  it("counts alcohol none as recorded only", () => {
    const data = barsOf(
      [
        point("2026-11-09", { alcohol: 0 }),
        point("2026-11-10", { alcohol: 3 }),
      ],
      "14",
      "alcohol",
    )

    expect(data).toMatchObject({ days: 1, recordedDays: 2 })
    expect(data.bars.at(-1)?.daysByLevel).toEqual([0, 0, 1])
  })

  it("counts changes waiting to sync and says so, and ignores days after today", () => {
    const data = barsOf(
      [
        point("2026-11-12", { pending: true, sick: true }),
        point("2026-11-14", { sick: true }),
      ],
      "14",
    )

    expect(data).toMatchObject({ days: 1, hasPending: true, recordedDays: 1 })
    expect(barsOf([point("2026-11-12")], "14").hasPending).toBe(false)
  })

  it("has empty bars and a zero total without an occurrence in the period", () => {
    const data = barsOf([point("2026-01-05", { sick: true })], "30")

    expect(data.days).toBe(0)
    expect(data.bars.length).toBeGreaterThan(3)
    expect(data.bars.every((bar) => bar.highestLevel === null)).toBe(true)
  })
})

describe("getDaysAxis", () => {
  it("is always 0 to 7 for weeks", () => {
    expect(getDaysAxis(barsOf([point(TODAY, { sick: true })], "14"))).toEqual({
      max: 7,
      ticks: [0, 1, 2, 3, 4, 5, 6, 7],
    })
  })

  it("fits the highest month in whole numbers from 0", () => {
    const month = (days: number) => [
      point("2025-01-01"),
      ...Array.from({ length: days }, (_, index) =>
        point(addDays("2026-08-01", index), { sick: true }),
      ),
    ]

    expect(getDaysAxis(barsOf(month(0), "365"))).toEqual({
      max: 1,
      ticks: [0, 1],
    })
    expect(getDaysAxis(barsOf(month(3), "365"))).toEqual({
      max: 3,
      ticks: [0, 1, 2, 3],
    })
    expect(getDaysAxis(barsOf(month(21), "365"))).toEqual({
      max: 30,
      ticks: [0, 10, 20, 30],
    })
  })
})

describe("Home's weekly card", () => {
  it("counts the same days as the bar of the same week", () => {
    const points = [
      point("2026-11-08", { alcohol: 3, sick: true }),
      point("2026-11-09", { alcohol: 1, jointPain: { neck: 2 }, sick: true }),
      point("2026-11-10", { alcohol: 0, jointPain: { neck: 5 } }),
      point("2026-11-12", { alcohol: 2, offProtocol: true }),
    ]
    const { eventDays } = WeekSummary.forRange(
      points as unknown as Measurement[],
      getWeekRange(TODAY),
      { currentDate: TODAY, heightCm: null, isCurrentWeek: true },
    )
    const lastBar = (metric: EventMetricKey, key: EventSeriesKey = metric) =>
      barsOf(points, "14", metric, key).bars.at(-1)

    expect(eventDays.alcohol).toBe(lastBar("alcohol")?.days)
    expect(eventDays.offProtocol).toBe(lastBar("offProtocol")?.days)
    expect(eventDays.sick).toBe(lastBar("sick")?.days)
    expect(lastBar("jointPain", "jointPain:neck")).toMatchObject(
      eventDays.jointPain.neck ?? {},
    )
    expect(eventDays).toEqual({
      alcohol: 2,
      jointPain: { neck: { days: 2, highestLevel: 5 } },
      offProtocol: 1,
      sick: 1,
    })
  })
})

describe("getEventBarsFrom", () => {
  it("starts where it is told, so series share an axis, with the same bars as the period alone", () => {
    const points = [
      point("2026-10-01"),
      point("2026-11-03", { sick: true }),
      point("2026-11-10", { sick: true }),
    ]
    const own = barsOf(points, "all")
    const shared = getEventBarsFrom(
      points,
      getEventMetric("sick"),
      "sick",
      "2026-10-01",
      TODAY,
    )

    expect(own.bars[0].start).toBe("2026-11-02")
    expect(shared.bars[0].start).toBe("2026-09-28")
    expect(shared.bars.slice(-own.bars.length)).toEqual(own.bars)
    expect(shared.days).toBe(own.days)
  })
})
