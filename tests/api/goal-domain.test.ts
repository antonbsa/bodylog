import { describe, expect, it } from "vitest"

import { addDays, daysBetween } from "../../domain/date"
import {
  effectiveDeadline,
  expectedValue,
  goalDirection,
  keptStartReference,
  goalMetricStatus,
  sevenDayAverage,
  startReference,
  validateGoalAgainstStart,
  validateGoalInput,
} from "../../domain/goal"
import type { Goal, GoalInput } from "../../contracts/goals"

const TODAY = "2026-12-10"

function record(
  date: string,
  weightKg: number,
  extra: {
    bodyFatPercentage?: number | null
    musclePercentage?: number | null
    waistCm?: number | null
  } = {},
) {
  return { date, weightKg, ...extra }
}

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

function rejection(input: unknown) {
  const result = validateGoalInput(input, TODAY)

  if (result.ok) {
    throw new Error("expected a rejection")
  }

  return result
}

describe("date helpers", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28")
  })

  it("counts whole days between dates, negative when going back", () => {
    expect(daysBetween("2026-01-01", "2026-01-15")).toBe(14)
    expect(daysBetween("2026-01-15", "2026-01-01")).toBe(-14)
  })
})

describe("sevenDayAverage", () => {
  it("averages the calendar window ending on the date, per metric", () => {
    const records = [
      record("2026-12-04", 80, { waistCm: 90 }),
      record("2026-12-05", 79, { bodyFatPercentage: 20 }),
      record("2026-12-10", 78),
    ]

    expect(sevenDayAverage(records, TODAY)).toEqual({
      weightKg: 79,
      bodyFatPercentage: 20,
      musclePercentage: null,
      waistCm: 90,
    })
  })

  it("excludes dates before the window and after the end date", () => {
    const records = [
      record("2026-12-02", 100),
      record("2026-12-04", 80),
      record("2026-12-11", 60),
    ]

    expect(sevenDayAverage(records, TODAY).weightKg).toBe(80)
  })

  it("is null per metric when the window has no value, and rounds to two decimals", () => {
    const records = [record("2026-12-09", 80), record("2026-12-10", 80.01)]
    const average = sevenDayAverage(records, TODAY)

    expect(average.weightKg).toBe(80.01)
    expect(sevenDayAverage([], TODAY).weightKg).toBeNull()
    expect(
      sevenDayAverage([record("2026-11-01", 80)], TODAY).weightKg,
    ).toBeNull()
  })
})

describe("startReference", () => {
  it("uses the 7-day average when the window has values", () => {
    const records = [record("2026-12-08", 80), record("2026-12-10", 81)]

    expect(startReference(records, TODAY).weightKg).toBe(80.5)
  })

  it("falls back per metric to the latest value on or before the date", () => {
    const records = [
      record("2026-10-01", 85, { waistCm: 95 }),
      record("2026-11-01", 84, { bodyFatPercentage: 22, waistCm: null }),
    ]

    expect(startReference(records, TODAY)).toEqual({
      weightKg: 84,
      bodyFatPercentage: 22,
      musclePercentage: null,
      waistCm: 95,
    })
  })

  it("takes a secondary metric's first value after the date when none came before", () => {
    const records = [
      record("2026-11-01", 84),
      record("2026-12-20", 70, { musclePercentage: 40 }),
      record("2026-12-27", 69, { musclePercentage: 41 }),
    ]

    expect(startReference(records, TODAY)).toMatchObject({
      weightKg: 84,
      musclePercentage: 40,
    })
  })

  it("never takes the weight from after the date", () => {
    expect(
      startReference([record("2026-12-20", 70)], TODAY).weightKg,
    ).toBeNull()
  })

  it("is null everywhere without records", () => {
    expect(startReference([], TODAY)).toEqual({
      weightKg: null,
      bodyFatPercentage: null,
      musclePercentage: null,
      waistCm: null,
    })
  })
})

describe("validateGoalInput", () => {
  const lose: GoalInput = { type: "lose", targetWeightKg: 72 }

  it("accepts a goal with no pace and normalizes unset fields to null", () => {
    expect(validateGoalInput(lose, TODAY)).toEqual({
      ok: true,
      value: {
        type: "lose",
        targetWeightKg: 72,
        toleranceKg: null,
        deadline: null,
        weeklyRateKg: null,
        targetBodyFatPercentage: null,
        targetMusclePercentage: null,
        targetWaistCm: null,
      },
    })
  })

  it("rejects an unknown type and a missing or non-numeric target weight", () => {
    expect(rejection({ type: "bulk", targetWeightKg: 72 }).field).toBe("type")
    expect(rejection({ type: "lose" }).field).toBe("targetWeightKg")
    expect(rejection({ type: "lose", targetWeightKg: "72" }).field).toBe(
      "targetWeightKg",
    )
    expect(rejection(null).field).toBe("type")
  })

  it("checks the weight and secondary targets against the measurement limits", () => {
    expect(rejection({ ...lose, targetWeightKg: 19.9 })).toMatchObject({
      code: "GOAL_TARGET_WEIGHT_OUT_OF_RANGE",
      field: "targetWeightKg",
      params: { max: 300, min: 20 },
    })
    expect(rejection({ ...lose, targetWeightKg: 300.1 }).field).toBe(
      "targetWeightKg",
    )
    expect(validateGoalInput({ ...lose, targetWeightKg: 20 }, TODAY).ok).toBe(
      true,
    )
    expect(rejection({ ...lose, targetBodyFatPercentage: 0.5 })).toMatchObject({
      code: "GOAL_SECONDARY_TARGET_OUT_OF_RANGE",
      field: "targetBodyFatPercentage",
      params: { metric: "bodyFat", max: 80, min: 1 },
    })
    expect(rejection({ ...lose, targetMusclePercentage: 81 }).field).toBe(
      "targetMusclePercentage",
    )
    expect(rejection({ ...lose, targetWaistCm: 251 }).field).toBe(
      "targetWaistCm",
    )
    expect(
      validateGoalInput(
        { ...lose, targetWaistCm: 30, targetBodyFatPercentage: 1 },
        TODAY,
      ).ok,
    ).toBe(true)
  })

  it("requires a future deadline: today is rejected, tomorrow accepted", () => {
    expect(rejection({ ...lose, deadline: TODAY }).code).toBe(
      "GOAL_DEADLINE_NOT_FUTURE",
    )
    expect(rejection({ ...lose, deadline: "2026-12-09" })).toMatchObject({
      code: "GOAL_DEADLINE_NOT_FUTURE",
      field: "deadline",
    })
    expect(rejection({ ...lose, deadline: "2026-13-01" })).toMatchObject({
      code: "GOAL_DEADLINE_INVALID",
      field: "deadline",
    })
    expect(
      validateGoalInput({ ...lose, deadline: "2026-12-11" }, TODAY),
    ).toMatchObject({ ok: true, value: { deadline: "2026-12-11" } })
  })

  it("accepts the saved deadline once past, as long as the goal starts before it", () => {
    const saved = { ...lose, deadline: "2026-12-05", startDate: "2026-11-20" }

    expect(
      validateGoalInput(saved, TODAY, null, {
        deadline: "2026-12-05",
        startDate: "2026-11-20",
      }),
    ).toMatchObject({
      ok: true,
      value: { deadline: "2026-12-05" },
    })
    expect(
      validateGoalInput(saved, TODAY, null, {
        deadline: "2026-12-06",
        startDate: "2026-11-20",
      }),
    ).toMatchObject({
      field: "deadline",
      code: "GOAL_DEADLINE_NOT_FUTURE",
    })
    expect(
      validateGoalInput({ ...saved, startDate: "2026-12-05" }, TODAY, null, {
        deadline: "2026-12-05",
        startDate: "2026-11-20",
      }),
    ).toMatchObject({
      field: "startDate",
      code: "GOAL_START_AFTER_DEADLINE",
    })
  })

  it("requires a weekly rate above zero", () => {
    expect(rejection({ ...lose, weeklyRateKg: 0 })).toMatchObject({
      code: "GOAL_WEEKLY_RATE_INVALID",
      field: "weeklyRateKg",
    })
    expect(rejection({ ...lose, weeklyRateKg: -0.5 })).toMatchObject({
      code: "GOAL_WEEKLY_RATE_INVALID",
      field: "weeklyRateKg",
    })
    expect(rejection({ ...lose, weeklyRateKg: 0.009 })).toMatchObject({
      code: "GOAL_WEEKLY_RATE_TOO_SMALL",
      params: { min: 0.01 },
    })
    expect(rejection({ ...lose, weeklyRateKg: 1e-10 }).field).toBe(
      "weeklyRateKg",
    )
    expect(
      validateGoalInput({ ...lose, weeklyRateKg: 0.01 }, TODAY),
    ).toMatchObject({ ok: true, value: { weeklyRateKg: 0.01 } })
  })

  it("rejects a deadline and a rate together", () => {
    expect(
      rejection({ ...lose, deadline: "2027-01-01", weeklyRateKg: 0.5 }).code,
    ).toBe("GOAL_DEADLINE_AND_RATE_BOTH_SET")
  })

  it("requires a tolerance above zero for Manter and forbids pace", () => {
    const maintain = { type: "maintain", targetWeightKg: 75 }

    expect(rejection(maintain).code).toBe("GOAL_TOLERANCE_INVALID")
    expect(rejection({ ...maintain, toleranceKg: 0 }).field).toBe("toleranceKg")
    expect(
      rejection({ ...maintain, toleranceKg: 1, deadline: "2027-01-01" }),
    ).toMatchObject({ code: "GOAL_MAINTAIN_HAS_PACE", field: "deadline" })
    expect(
      rejection({ ...maintain, toleranceKg: 1, weeklyRateKg: 0.5 }),
    ).toMatchObject({ code: "GOAL_MAINTAIN_HAS_PACE", field: "deadline" })
    expect(
      validateGoalInput({ ...maintain, toleranceKg: 1 }, TODAY),
    ).toMatchObject({ ok: true, value: { toleranceKg: 1 } })
  })

  it("accepts a start date up to today and keeps it, leaving an absent one unset", () => {
    expect(
      validateGoalInput({ ...lose, startDate: "2026-11-20" }, TODAY),
    ).toMatchObject({ ok: true, value: { startDate: "2026-11-20" } })
    expect(
      validateGoalInput({ ...lose, startDate: TODAY }, TODAY),
    ).toMatchObject({ ok: true, value: { startDate: TODAY } })
    expect(validateGoalInput(lose, TODAY)).not.toHaveProperty("value.startDate")
  })

  it("accepts the saved start before the earliest start, and no other day before it", () => {
    const bound = { date: "2026-11-10", reason: "first_weight" } as const
    const saved = { deadline: null, startDate: "2026-11-01" }

    expect(
      validateGoalInput(
        { ...lose, startDate: "2026-11-01" },
        TODAY,
        bound,
        saved,
      ),
    ).toMatchObject({ ok: true, value: { startDate: "2026-11-01" } })
    expect(
      validateGoalInput(
        { ...lose, startDate: "2026-11-02" },
        TODAY,
        bound,
        saved,
      ),
    ).toMatchObject({ ok: false, field: "startDate" })
  })

  it("falls back to the stored start for a metric whose records were deleted", () => {
    const saved = goal({ startWeightKg: 84, startWaistCm: 90 })

    expect(
      keptStartReference(
        {
          weightKg: null,
          bodyFatPercentage: 20,
          musclePercentage: null,
          waistCm: 88,
        },
        saved,
      ),
    ).toEqual({
      weightKg: 84,
      bodyFatPercentage: 20,
      musclePercentage: null,
      waistCm: 88,
    })
  })

  it("rejects a malformed, future or too early start date", () => {
    expect(rejection({ ...lose, startDate: "2026-02-30" })).toMatchObject({
      field: "startDate",
      code: "GOAL_START_DATE_INVALID",
    })
    expect(rejection({ ...lose, startDate: "2026-12-11" })).toMatchObject({
      field: "startDate",
      code: "GOAL_START_DATE_IN_FUTURE",
    })
    expect(
      validateGoalInput({ ...lose, startDate: "2026-11-09" }, TODAY, {
        date: "2026-11-10",
        reason: "previous_goal",
      }),
    ).toMatchObject({
      ok: false,
      field: "startDate",
      code: "GOAL_START_BEFORE_PREVIOUS_GOAL_END",
      params: { date: "2026-11-09" },
    })
    expect(
      validateGoalInput({ ...lose, startDate: "2026-11-10" }, TODAY, {
        date: "2026-11-10",
        reason: "previous_goal",
      }).ok,
    ).toBe(true)
    expect(
      validateGoalInput({ ...lose, startDate: "2026-11-09" }, TODAY, {
        date: "2026-11-10",
        reason: "first_weight",
      }),
    ).toMatchObject({
      ok: false,
      field: "startDate",
      code: "GOAL_START_BEFORE_FIRST_WEIGHT",
      params: { date: "2026-11-10" },
    })
  })

  it("drops a tolerance sent with Perder or Ganhar", () => {
    expect(validateGoalInput({ ...lose, toleranceKg: 2 }, TODAY)).toMatchObject(
      { ok: true, value: { toleranceKg: null } },
    )
  })
})

describe("validateGoalAgainstStart", () => {
  const start = {
    weightKg: 80,
    bodyFatPercentage: 22,
    musclePercentage: null,
    waistCm: 90,
  }

  it("rejects creating a goal without any weight record", () => {
    const result = validateGoalAgainstStart(
      { type: "lose", targetWeightKg: 70 },
      { ...start, weightKg: null },
    )

    expect(result).toMatchObject({
      ok: false,
      code: "GOAL_NO_WEIGHT_RECORD",
    })
  })

  it("requires Perder below and Ganhar above the start weight", () => {
    expect(
      validateGoalAgainstStart({ type: "lose", targetWeightKg: 80 }, start).ok,
    ).toBe(false)
    expect(
      validateGoalAgainstStart({ type: "lose", targetWeightKg: 79.9 }, start)
        .ok,
    ).toBe(true)
    expect(
      validateGoalAgainstStart({ type: "gain", targetWeightKg: 80 }, start).ok,
    ).toBe(false)
    expect(
      validateGoalAgainstStart({ type: "gain", targetWeightKg: 80.1 }, start)
        .ok,
    ).toBe(true)
    expect(
      validateGoalAgainstStart({ type: "lose", targetWeightKg: 85 }, start),
    ).toMatchObject({
      code: "GOAL_LOSE_TARGET_NOT_BELOW_CURRENT",
      params: { current: 80 },
    })
    expect(
      validateGoalAgainstStart(
        { type: "gain", targetWeightKg: 70 },
        { ...start, weightKg: 72.66 },
      ),
    ).toMatchObject({
      code: "GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT",
      params: { current: 72.66 },
    })
  })

  it("lets Manter sit on either side of the start weight", () => {
    expect(
      validateGoalAgainstStart(
        { type: "maintain", targetWeightKg: 80, toleranceKg: 1 },
        start,
      ).ok,
    ).toBe(true)
  })

  it("rejects a secondary target equal to its start value", () => {
    expect(
      validateGoalAgainstStart(
        { type: "lose", targetWeightKg: 70, targetBodyFatPercentage: 22 },
        start,
      ),
    ).toMatchObject({
      code: "GOAL_SECONDARY_TARGET_EQUALS_CURRENT",
      field: "targetBodyFatPercentage",
      ok: false,
      params: { current: 22, metric: "bodyFat" },
    })
    expect(
      validateGoalAgainstStart(
        { type: "lose", targetWeightKg: 70, targetBodyFatPercentage: 22.5 },
        start,
      ).ok,
    ).toBe(true)
  })

  it("accepts a secondary target whose metric has no record", () => {
    expect(
      validateGoalAgainstStart(
        { type: "lose", targetWeightKg: 70, targetMusclePercentage: 40 },
        start,
      ).ok,
    ).toBe(true)
  })
})

describe("expected line", () => {
  it("is linear from the start to the target at the deadline", () => {
    const g = goal({ deadline: "2026-01-11" })

    expect(expectedValue(g, "weight", "2026-01-01")).toBe(80)
    expect(expectedValue(g, "weight", "2026-01-06")).toBe(75)
    expect(expectedValue(g, "weight", "2026-01-11")).toBe(70)
    expect(expectedValue(g, "weight", "2026-02-01")).toBe(70)
  })

  it("follows start minus rate times elapsed weeks for a rate goal, down or up", () => {
    const lose = goal({ weeklyRateKg: 0.5 })
    const gain = goal({ type: "gain", targetWeightKg: 90, weeklyRateKg: 0.5 })

    expect(expectedValue(lose, "weight", "2026-01-15")).toBe(79)
    expect(expectedValue(gain, "weight", "2026-01-15")).toBe(81)
    expect(expectedValue(lose, "weight", "2030-01-01")).toBe(70)
  })

  it("implies a deadline from the rate and lets secondary targets inherit it", () => {
    const g = goal({
      weeklyRateKg: 1,
      startBodyFatPercentage: 20,
      targetBodyFatPercentage: 18,
    })

    expect(effectiveDeadline(g)).toBe("2026-03-12")
    expect(expectedValue(g, "bodyFat", "2026-03-12")).toBe(18)
    expect(expectedValue(g, "bodyFat", "2026-01-01")).toBe(20)
  })

  it("is null with no pace, for Manter and for a metric without a target", () => {
    expect(expectedValue(goal(), "weight", "2026-01-15")).toBeNull()
    expect(effectiveDeadline(goal())).toBeNull()
    expect(
      expectedValue(
        goal({ type: "maintain", toleranceKg: 1, deadline: null }),
        "weight",
        "2026-01-15",
      ),
    ).toBeNull()
    expect(
      expectedValue(goal({ deadline: "2026-01-11" }), "waist", "2026-01-06"),
    ).toBeNull()
  })
})

describe("directions", () => {
  it("takes the weight direction from the type", () => {
    expect(goalDirection(goal(), "weight")).toBe("down")
    expect(goalDirection(goal({ type: "gain" }), "weight")).toBe("up")
    expect(goalDirection(goal({ type: "maintain" }), "weight")).toBeNull()
    expect(goalDirection(goal(), "waist")).toBeNull()
  })

  it.each(["lose", "gain", "maintain"] as const)(
    "gives a %s secondary the side of its limit, whatever its start or without one",
    (type) => {
      const g = goal({
        type,
        targetBodyFatPercentage: 16.5,
        startBodyFatPercentage: 16.15,
        targetMusclePercentage: 42,
        startMusclePercentage: 42.76,
        targetWaistCm: 78,
      })

      expect(goalDirection(g, "bodyFat")).toBe("down")
      expect(goalDirection(g, "muscle")).toBe("up")
      expect(goalDirection(g, "waist")).toBe("down")
    },
  )
})

describe("goalMetricStatus", () => {
  // Expected on 2026-01-06 is 75 kg
  const paced = goal({ deadline: "2026-01-11" })
  const day = "2026-01-06"

  it("treats exactly the margin as on pace and just outside as ahead or behind for Perder", () => {
    expect(goalMetricStatus(paced, "weight", 75.3, day)?.status).toBe("on_pace")
    expect(goalMetricStatus(paced, "weight", 74.7, day)?.status).toBe("on_pace")
    expect(goalMetricStatus(paced, "weight", 75.31, day)?.status).toBe("behind")
    expect(goalMetricStatus(paced, "weight", 74.69, day)?.status).toBe("ahead")
  })

  it("flips ahead and behind for Ganhar", () => {
    const gain = goal({
      type: "gain",
      targetWeightKg: 90,
      startWeightKg: 80,
      deadline: "2026-01-11",
    })

    expect(goalMetricStatus(gain, "weight", 85.31, day)?.status).toBe("ahead")
    expect(goalMetricStatus(gain, "weight", 84.69, day)?.status).toBe("behind")
    expect(goalMetricStatus(gain, "weight", 85.3, day)?.status).toBe("on_pace")
  })

  it("reports the expected value and the remaining distance", () => {
    expect(goalMetricStatus(paced, "weight", 76, day)).toEqual({
      status: "behind",
      remaining: 6,
      expected: 75,
    })
  })

  it("uses the waist margin of 0.5 cm and the secondary direction", () => {
    const g = goal({
      deadline: "2026-01-11",
      startWaistCm: 90,
      targetWaistCm: 80,
    })

    expect(goalMetricStatus(g, "waist", 85.5, day)?.status).toBe("on_pace")
    expect(goalMetricStatus(g, "waist", 85.6, day)?.status).toBe("behind")
    expect(goalMetricStatus(g, "waist", 84.4, day)?.status).toBe("ahead")
  })

  it("is reached at and past the target, before anything else", () => {
    const late = goal({ deadline: "2026-01-11" })

    expect(goalMetricStatus(late, "weight", 70, "2026-02-01")?.status).toBe(
      "reached",
    )
    expect(goalMetricStatus(late, "weight", 69, day)).toMatchObject({
      status: "reached",
      remaining: 0,
    })
    expect(
      goalMetricStatus(
        goal({ type: "gain", targetWeightKg: 90 }),
        "weight",
        90,
        day,
      )?.status,
    ).toBe("reached")
    expect(goalMetricStatus(late, "weight", 70.01, day)?.status).not.toBe(
      "reached",
    )
  })

  it("reads deadline passed with the remaining distance after the deadline", () => {
    expect(goalMetricStatus(paced, "weight", 72, "2026-01-12")).toEqual({
      status: "deadline_passed",
      remaining: 2,
      expected: null,
    })
    expect(
      goalMetricStatus(paced, "weight", 72, "2026-01-11")?.status,
    ).not.toBe("deadline_passed")
  })

  it("gives only the distance when there is no pace", () => {
    expect(goalMetricStatus(goal(), "weight", 78.5, day)).toEqual({
      status: "distance_only",
      remaining: 8.5,
      expected: null,
    })
  })

  it("is null for a metric without a target", () => {
    expect(goalMetricStatus(goal(), "waist", 90, day)).toBeNull()
  })

  it("reads the Manter band with inclusive edges and distance only for secondaries", () => {
    const maintain = goal({
      type: "maintain",
      targetWeightKg: 75,
      toleranceKg: 1,
      targetWaistCm: 85,
      startWaistCm: 88,
    })

    expect(goalMetricStatus(maintain, "weight", 76, day)?.status).toBe(
      "in_band",
    )
    expect(goalMetricStatus(maintain, "weight", 74, day)?.status).toBe(
      "in_band",
    )
    expect(goalMetricStatus(maintain, "weight", 76.01, day)).toMatchObject({
      status: "out_of_band",
      remaining: 1.01,
    })
    expect(goalMetricStatus(maintain, "weight", 73.99, day)?.status).toBe(
      "out_of_band",
    )
  })

  it("reads a Manter secondary as a ceiling for body fat and waist and a floor for muscle, whatever its start", () => {
    const maintain = (extra: Partial<Goal>) =>
      goal({ type: "maintain", targetWeightKg: 75, toleranceKg: 1, ...extra })
    // Starts on the far side of the target: still a limit, not a destination
    const ceiling = maintain({ targetWaistCm: 85, startWaistCm: 80 })
    const floor = maintain({
      targetMusclePercentage: 42,
      startMusclePercentage: 42.76,
    })

    expect(goalMetricStatus(ceiling, "waist", 85.5, day)?.status).toBe(
      "in_band",
    )
    expect(goalMetricStatus(ceiling, "waist", 70, day)?.status).toBe("in_band")
    expect(goalMetricStatus(ceiling, "waist", 86, day)).toEqual({
      status: "distance_only",
      remaining: 1,
      expected: null,
    })
    expect(goalMetricStatus(floor, "muscle", 41.7, day)?.status).toBe("in_band")
    expect(goalMetricStatus(floor, "muscle", 45, day)?.status).toBe("in_band")
    expect(goalMetricStatus(floor, "muscle", 41.69, day)?.status).toBe(
      "distance_only",
    )
    expect(
      goalMetricStatus(
        maintain({ targetBodyFatPercentage: 18 }),
        "bodyFat",
        18.4,
        day,
      )?.status,
    ).toBe("distance_only")
    expect(
      goalMetricStatus(
        maintain({ targetBodyFatPercentage: 18, startBodyFatPercentage: 16 }),
        "bodyFat",
        16.15,
        day,
      )?.status,
    ).toBe("in_band")
  })
})

describe("Perder and Ganhar secondary limits", () => {
  const day = "2026-01-06"
  // Muscle is a floor and waist a ceiling, already met at the start
  const met = goal({
    deadline: "2026-01-11",
    targetMusclePercentage: 42,
    startMusclePercentage: 42.76,
    targetWaistCm: 85,
    startWaistCm: 84,
  })

  it("reads a limit already met at the start as reached while it holds", () => {
    expect(goalMetricStatus(met, "muscle", 42.6, day)).toEqual({
      status: "reached",
      remaining: 0,
      expected: null,
    })
    expect(goalMetricStatus(met, "muscle", 42, day)?.status).toBe("reached")
    expect(goalMetricStatus(met, "waist", 84.5, day)?.status).toBe("reached")
  })

  it("has no pace for a limit met at the start, only the distance once crossed, even past the deadline", () => {
    expect(expectedValue(met, "muscle", day)).toBeNull()
    expect(goalMetricStatus(met, "muscle", 41.9, day)).toEqual({
      status: "distance_only",
      remaining: 0.1,
      expected: null,
    })
    expect(goalMetricStatus(met, "waist", 86, "2026-02-01")).toEqual({
      status: "distance_only",
      remaining: 1,
      expected: null,
    })
  })

  it("keeps the pace toward a limit not yet met at the start", () => {
    const g = goal({
      type: "gain",
      targetWeightKg: 90,
      deadline: "2026-01-11",
      targetBodyFatPercentage: 18,
      startBodyFatPercentage: 20,
    })

    expect(expectedValue(g, "bodyFat", day)).toBe(19)
    expect(goalMetricStatus(g, "bodyFat", 19.2, day)?.status).toBe("on_pace")
    expect(goalMetricStatus(g, "bodyFat", 19.5, day)?.status).toBe("behind")
    expect(goalMetricStatus(g, "bodyFat", 17.9, day)?.status).toBe("reached")
  })
})
