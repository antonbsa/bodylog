import { describe, expect, it } from "vitest"

import { getGoalLine } from "../../apps/web/src/routes/trends/lib/goal-line"
import type { Goal } from "../../contracts/goals"

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: "g1",
    type: "lose",
    targetWeightKg: 70,
    toleranceKg: null,
    deadline: null,
    weeklyRateKg: null,
    targetBodyFatPercentage: null,
    targetMusclePercentage: null,
    targetWaistCm: null,
    startWeightKg: 80,
    startBodyFatPercentage: null,
    startMusclePercentage: null,
    startWaistCm: null,
    startDate: "2026-01-01",
    endDate: null,
    ...overrides,
  }
}

describe("getGoalLine", () => {
  it("draws a deadline goal from its start point to the target, then horizontal", () => {
    const line = getGoalLine(
      [goal({ deadline: "2026-01-11" })],
      "weightKg",
      "%",
      "2026-01-01",
      "2026-01-20",
    )

    expect(line).toEqual([
      {
        goalId: "g1",
        points: [
          { date: "2026-01-01", value: 80 },
          { date: "2026-01-11", value: 70 },
          { date: "2026-01-20", value: 70 },
        ],
      },
    ])
  })

  it("ends a weekly-rate goal at the date its rate implies", () => {
    // 10 kg at 2 kg a week: 35 days
    const line = getGoalLine(
      [goal({ weeklyRateKg: 2 })],
      "weightKg",
      "%",
      "2025-12-25",
      "2026-02-15",
    )

    expect(line[0].points).toEqual([
      { date: "2026-01-01", value: 80 },
      { date: "2026-02-05", value: 70 },
      { date: "2026-02-15", value: 70 },
    ])
  })

  it("starts a pace line mid-way when the window opens after the goal's start", () => {
    const line = getGoalLine(
      [goal({ deadline: "2026-01-11" })],
      "weightKg",
      "%",
      "2026-01-06",
      "2026-01-08",
    )

    expect(line[0].points).toEqual([
      { date: "2026-01-06", value: 75 },
      { date: "2026-01-08", value: 73 },
    ])
  })

  it("holds the target for a goal without a pace and for Manter", () => {
    const noPace = getGoalLine(
      [goal()],
      "weightKg",
      "%",
      "2026-01-01",
      "2026-01-20",
    )
    const maintain = getGoalLine(
      [goal({ type: "maintain", targetWeightKg: 75, toleranceKg: 1 })],
      "weightKg",
      "%",
      "2026-01-01",
      "2026-01-20",
    )

    expect(noPace[0].points).toEqual([
      { date: "2026-01-01", value: 70 },
      { date: "2026-01-20", value: 70 },
    ])
    expect(maintain[0].points).toEqual([
      { date: "2026-01-01", value: 75 },
      { date: "2026-01-20", value: 75 },
    ])
  })

  it("draws a secondary target on the weight goal's date, and holds it without a start value", () => {
    const withStart = goal({
      weeklyRateKg: 2,
      targetBodyFatPercentage: 18,
      startBodyFatPercentage: 25,
    })

    expect(
      getGoalLine(
        [withStart],
        "bodyFatPercentage",
        "%",
        "2026-01-01",
        "2026-03-01",
      )[0].points,
    ).toEqual([
      { date: "2026-01-01", value: 25 },
      { date: "2026-02-05", value: 18 },
      { date: "2026-03-01", value: 18 },
    ])
    expect(
      getGoalLine(
        [goal({ deadline: "2026-01-11", targetWaistCm: 80 })],
        "waistCm",
        "%",
        "2026-01-01",
        "2026-01-20",
      )[0].points,
    ).toEqual([
      { date: "2026-01-01", value: 80 },
      { date: "2026-01-11", value: 80 },
      { date: "2026-01-20", value: 80 },
    ])
  })

  it("holds a secondary limit already met at the start instead of drawing a path to it", () => {
    const met = goal({
      deadline: "2026-01-11",
      targetMusclePercentage: 42,
      startMusclePercentage: 42.76,
    })

    expect(
      getGoalLine(
        [met],
        "musclePercentage",
        "%",
        "2026-01-01",
        "2026-01-20",
      )[0].points.map((point) => point.value),
    ).toEqual([42, 42, 42])
  })

  it("splits at each version boundary and leaves out the days without a goal", () => {
    const line = getGoalLine(
      [
        goal({ id: "old", endDate: "2026-01-05", startDate: "2025-12-01" }),
        goal({
          id: "new",
          startDate: "2026-01-10",
          targetWeightKg: 68,
          endDate: "2026-01-15",
        }),
        goal({ id: "later", startDate: "2026-02-01" }),
      ],
      "weightKg",
      "%",
      "2026-01-01",
      "2026-01-20",
    )

    expect(line).toEqual([
      {
        goalId: "old",
        points: [
          { date: "2026-01-01", value: 70 },
          { date: "2026-01-05", value: 70 },
        ],
      },
      {
        goalId: "new",
        points: [
          { date: "2026-01-10", value: 68 },
          { date: "2026-01-15", value: 68 },
        ],
      },
    ])
  })

  it("draws nothing for a metric without a target, or body fat and muscle in kg", () => {
    const targeted = goal({
      targetBodyFatPercentage: 18,
      startBodyFatPercentage: 25,
    })

    for (const [key, unit] of [
      ["waistCm", "%"],
      ["sleepHours", "%"],
      ["bodyFatPercentage", "mass"],
    ] as const) {
      expect(
        getGoalLine([targeted], key, unit, "2026-01-01", "2026-01-20"),
      ).toEqual([])
    }
  })

  it("leaves out a goal in force for a single day of the window, which has no line to draw", () => {
    expect(
      getGoalLine(
        [goal({ startDate: "2026-01-20" })],
        "weightKg",
        "%",
        "2026-01-01",
        "2026-01-20",
      ),
    ).toEqual([])
  })
})
