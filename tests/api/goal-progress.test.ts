import { describe, expect, it } from "vitest"

import type { Goal } from "../../contracts/goals"
import { goalProgress } from "../../domain/goal-progress"

const TODAY = "2026-12-10"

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

describe("goalProgress", () => {
  it("computes the averages without a goal and leaves the rest empty", () => {
    const progress = goalProgress(
      [
        { date: "2026-12-09", weightKg: 80, bodyFatPercentage: 20 },
        { date: "2026-12-10", weightKg: 78 },
      ],
      null,
      TODAY,
    )

    expect(progress.weight).toEqual({
      metric: "weight",
      current: 79,
      target: null,
      status: null,
      remaining: null,
      expected: null,
    })
    expect(progress.secondary).toEqual([])
  })

  it("has no current value or status when the window is empty", () => {
    const progress = goalProgress(
      [{ date: "2026-11-01", weightKg: 80 }],
      goal(),
      TODAY,
    )

    expect(progress.weight).toMatchObject({
      current: null,
      target: 70,
      status: null,
      remaining: null,
      expected: null,
    })
  })

  it("reports status, remaining and expected for a targeted metric", () => {
    const progress = goalProgress(
      [{ date: TODAY, weightKg: 75 }],
      goal({ deadline: "2027-01-01", startDate: "2026-12-01" }),
      TODAY,
    )

    expect(progress.weight.status).toBe("ahead")
    expect(progress.weight.remaining).toBe(5)
    expect(progress.weight.expected).not.toBeNull()
  })

  it("lists only secondary metrics with a target, in body fat, muscle, waist order", () => {
    const records = [
      {
        date: TODAY,
        weightKg: 80,
        bodyFatPercentage: 22,
        musclePercentage: 40,
        waistCm: 90,
      },
    ]

    expect(
      goalProgress(records, goal({ targetWaistCm: 85 }), TODAY).secondary.map(
        (row) => row.metric,
      ),
    ).toEqual(["waist"])
    expect(
      goalProgress(
        records,
        goal({
          targetWaistCm: 85,
          targetMusclePercentage: 45,
          targetBodyFatPercentage: 18,
        }),
        TODAY,
      ).secondary.map((row) => row.metric),
    ).toEqual(["bodyFat", "muscle", "waist"])
  })

  it("hides the remaining distance once the target is reached", () => {
    const progress = goalProgress(
      [{ date: TODAY, weightKg: 69 }],
      goal(),
      TODAY,
    )

    expect(progress.weight.status).toBe("reached")
    expect(progress.weight.remaining).toBeNull()
  })

  it("hides the remaining distance for a Manter band, in or out", () => {
    const maintain = goal({ type: "maintain", toleranceKg: 1 })
    const inBand = goalProgress(
      [{ date: TODAY, weightKg: 70.5 }],
      maintain,
      TODAY,
    )
    const outOfBand = goalProgress(
      [{ date: TODAY, weightKg: 75 }],
      maintain,
      TODAY,
    )

    expect(inBand.weight).toMatchObject({ status: "in_band", remaining: null })
    expect(outOfBand.weight).toMatchObject({
      status: "out_of_band",
      remaining: null,
    })
  })

  it("keeps the remaining distance for distance_only", () => {
    const progress = goalProgress(
      [{ date: TODAY, weightKg: 75 }],
      goal({ type: "maintain", toleranceKg: null }),
      TODAY,
    )

    expect(progress.weight).toMatchObject({
      status: "distance_only",
      remaining: 5,
      expected: null,
    })
  })

  it("averages the 7 days ending on the date, ignoring later and older records", () => {
    const progress = goalProgress(
      [
        { date: "2026-12-03", weightKg: 100 },
        { date: "2026-12-04", weightKg: 80 },
        { date: TODAY, weightKg: 78 },
        { date: "2026-12-11", weightKg: 50 },
      ],
      null,
      TODAY,
    )

    expect(progress.weight.current).toBe(79)
  })
})
