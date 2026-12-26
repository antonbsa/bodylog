import { describe, expect, it } from "vitest"

import type { Measurement } from "../../contracts/measurements"
import { getWeekRange } from "../../domain/week-range"
import { WeekSummary } from "../../domain/week-summary"

const HEIGHT_CM = 168

describe("WeekSummary", () => {
  it("averages each joint's pain over the days that have a level, leaving out joints without one", () => {
    const summary = WeekSummary.forRange(
      [
        measurement({
          date: "2026-06-08",
          weightKg: 70,
          jointPain: { kneeRight: 2, neck: 4 },
        }),
        measurement({
          date: "2026-06-09",
          weightKg: 70,
          jointPain: { kneeRight: 3 },
        }),
        measurement({ date: "2026-06-10", weightKg: 70 }),
      ],
      getWeekRange("2026-06-10"),
      { currentDate: "2026-06-10", heightCm: HEIGHT_CM, isCurrentWeek: true },
    )

    expect(summary.averages.jointPain).toEqual({ kneeRight: 2.5, neck: 4 })
  })

  it("counts the days of each event metric in the week, with each joint's highest level", () => {
    const summary = WeekSummary.forRange(
      [
        measurement({ date: "2026-06-07", weightKg: 70, alcohol: 3 }),
        measurement({
          date: "2026-06-08",
          weightKg: 70,
          alcohol: 2,
          jointPain: { kneeRight: 2, neck: 4 },
          sick: true,
        }),
        measurement({
          date: "2026-06-09",
          weightKg: 70,
          alcohol: 0,
          jointPain: { kneeRight: 3 },
          offProtocol: true,
          sick: true,
        }),
        measurement({ date: "2026-06-10", weightKg: 70, alcohol: 1 }),
      ],
      getWeekRange("2026-06-10"),
      { currentDate: "2026-06-10", heightCm: HEIGHT_CM, isCurrentWeek: true },
    )

    expect(summary.eventDays).toEqual({
      alcohol: 2,
      jointPain: {
        kneeRight: { days: 2, highestLevel: 3 },
        neck: { days: 1, highestLevel: 4 },
      },
      offProtocol: 1,
      sick: 2,
    })
  })

  it('counts 0 alcohol days when every day says "none"', () => {
    const summary = WeekSummary.forRange(
      [
        measurement({ date: "2026-06-08", weightKg: 70, alcohol: 0 }),
        measurement({ date: "2026-06-09", weightKg: 70, alcohol: 0 }),
      ],
      getWeekRange("2026-06-10"),
      { currentDate: "2026-06-10", heightCm: HEIGHT_CM, isCurrentWeek: true },
    )

    expect(summary.eventDays).toEqual({
      alcohol: 0,
      jointPain: {},
      offProtocol: 0,
      sick: 0,
    })
  })

  it("has no joint averages when no day holds joint pain", () => {
    const summary = WeekSummary.forRange(
      [measurement({ date: "2026-06-08", weightKg: 70 })],
      getWeekRange("2026-06-10"),
      { currentDate: "2026-06-10", heightCm: HEIGHT_CM, isCurrentWeek: true },
    )

    expect(summary.averages.jointPain).toEqual({})
  })

  it("ignores missing days and missing values per metric when averaging", () => {
    const measurements = [
      measurement({
        date: "2026-06-08",
        weightKg: 70,
        bodyFatPercentage: 10,
        musclePercentage: 40,
      }),
      measurement({
        date: "2026-06-10",
        weightKg: 74,
        bodyFatPercentage: null,
        musclePercentage: null,
      }),
    ]
    const range = getWeekRange("2026-06-10")

    const summary = WeekSummary.forRange(measurements, range, {
      currentDate: "2026-06-10",
      heightCm: HEIGHT_CM,
      isCurrentWeek: true,
    })

    expect(summary.measurementCount).toBe(2)
    expect(summary.isPartialWeek).toBe(true)
    expect(summary.averages).toMatchObject({
      weightKg: 72,
      bmi: 25.51,
      bodyFatPercentage: 10,
      bodyFatKg: 7,
      musclePercentage: 40,
      muscleKg: 28,
      restingMetabolismKcal: null,
    })
  })

  it("averages waist, sleep and disposition ignoring missing values", () => {
    const summary = WeekSummary.forRange(
      [
        measurement({
          date: "2026-06-08",
          weightKg: 70,
          waistCm: 80,
          sleepHours: 7,
          disposition: 4,
        }),
        measurement({
          date: "2026-06-09",
          weightKg: 70,
          waistCm: 81,
          sleepHours: 8,
          disposition: 3,
        }),
        measurement({ date: "2026-06-10", weightKg: 70 }),
      ],
      getWeekRange("2026-06-10"),
      {
        currentDate: "2026-06-10",
        heightCm: HEIGHT_CM,
        isCurrentWeek: true,
      },
    )

    expect(summary.averages).toMatchObject({
      waistCm: 80.5,
      sleepHours: 7.5,
      disposition: 3.5,
    })
  })

  it("averages energy and alcohol ignoring missing values, and still averages a record flagged off-protocol", () => {
    const summary = WeekSummary.forRange(
      [
        measurement({
          date: "2026-06-08",
          weightKg: 70,
          energy: 4,
          alcohol: 1,
        }),
        measurement({
          date: "2026-06-09",
          weightKg: 72,
          energy: 3,
          alcohol: 2,
          offProtocol: true,
          sick: true,
        }),
        measurement({ date: "2026-06-10", weightKg: 71 }),
      ],
      getWeekRange("2026-06-10"),
      {
        currentDate: "2026-06-10",
        heightCm: HEIGHT_CM,
        isCurrentWeek: true,
      },
    )

    expect(summary.measurementCount).toBe(3)
    expect(summary.averages).toMatchObject({
      weightKg: 71,
      energy: 3.5,
      alcohol: 1.5,
    })
    expect(summary.averages).not.toHaveProperty("offProtocol")
    expect(summary.averages).not.toHaveProperty("sick")
  })

  it("averages resting metabolism ignoring missing values and rounding to 2 decimals", () => {
    const summary = WeekSummary.forRange(
      [
        measurement({
          date: "2026-06-08",
          weightKg: 70,
          restingMetabolismKcal: 1500,
        }),
        measurement({
          date: "2026-06-09",
          weightKg: 70,
          restingMetabolismKcal: 1501,
        }),
        measurement({
          date: "2026-06-10",
          weightKg: 70,
          restingMetabolismKcal: 1501,
        }),
        measurement({ date: "2026-06-11", weightKg: 70 }),
      ],
      getWeekRange("2026-06-10"),
      {
        currentDate: "2026-06-11",
        heightCm: HEIGHT_CM,
        isCurrentWeek: true,
      },
    )

    expect(summary.averages.restingMetabolismKcal).toBe(1500.67)
  })

  it("returns null for new metrics nobody recorded, never zero", () => {
    const summary = WeekSummary.forRange(
      [measurement({ date: "2026-06-08", weightKg: 70 })],
      getWeekRange("2026-06-08"),
      {
        currentDate: "2026-06-10",
        heightCm: HEIGHT_CM,
        isCurrentWeek: true,
      },
    )

    expect(summary.averages.waistCm).toBeNull()
    expect(summary.averages.sleepHours).toBeNull()
    expect(summary.averages.disposition).toBeNull()
  })

  it("returns the recorded dates in order and the count for the week", () => {
    const summary = WeekSummary.forRange(
      [
        measurement({ date: "2026-06-10", weightKg: 70 }),
        measurement({ date: "2026-06-07", weightKg: 70 }),
        measurement({ date: "2026-06-08", weightKg: 70 }),
      ],
      getWeekRange("2026-06-10"),
      {
        currentDate: "2026-06-10",
        heightCm: HEIGHT_CM,
        isCurrentWeek: true,
      },
    )

    expect(summary.recordedDates).toEqual(["2026-06-08", "2026-06-10"])
    expect(summary.measurementCount).toBe(2)
  })

  it("returns null averages when the week has no measurements", () => {
    const range = getWeekRange("2026-06-15")

    const summary = WeekSummary.forRange([], range, {
      currentDate: "2026-06-15",
      heightCm: HEIGHT_CM,
      isCurrentWeek: true,
    })

    expect(summary.measurementCount).toBe(0)
    expect(summary.averages.weightKg).toBeNull()
  })
})

function measurement(input: {
  bodyFatPercentage?: number | null
  date: string
  musclePercentage?: number | null
  restingMetabolismKcal?: number | null
  waistCm?: number | null
  sleepHours?: number | null
  disposition?: number | null
  energy?: number | null
  alcohol?: number | null
  jointPain?: Measurement["jointPain"]
  offProtocol?: true | null
  sick?: true | null
  weightKg: number
}): Measurement {
  return {
    id: `measurement-${input.date}`,
    date: input.date,
    weightKg: input.weightKg,
    bodyFatPercentage: input.bodyFatPercentage ?? null,
    musclePercentage: input.musclePercentage ?? null,
    restingMetabolismKcal: input.restingMetabolismKcal ?? null,
    waistCm: input.waistCm ?? null,
    sleepHours: input.sleepHours ?? null,
    disposition: input.disposition ?? null,
    energy: input.energy ?? null,
    alcohol: input.alcohol ?? null,
    offProtocol: input.offProtocol ?? null,
    sick: input.sick ?? null,
    jointPain: input.jointPain ?? {},
    notes: null,
    createdAt: "2026-06-10T12:00:00.000Z",
    updatedAt: "2026-06-10T12:00:00.000Z",
  }
}
