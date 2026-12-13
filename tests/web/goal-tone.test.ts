import { describe, expect, it } from "vitest"

import { getChipTone, getStatusTone } from "../../apps/web/src/lib/goal-tone"
import {
  getVariationChip,
  type WeeklyMetric,
} from "../../apps/web/src/lib/dashboard-summary"
import type { Goal, GoalStatusKind } from "../../contracts/goals"

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: "g1",
    type: "lose",
    targetWeightKg: 72,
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
    startDate: "2026-06-10",
    endDate: null,
    ...overrides,
  }
}

function tone(
  key: WeeklyMetric["key"],
  current: number | null,
  previous: number | null,
  g: Goal | null | undefined,
) {
  return getChipTone(
    key,
    getVariationChip("pt-BR", current, previous, "kg"),
    { current, previous },
    g,
  )
}

describe("getChipTone", () => {
  it("is neutral without a goal", () => {
    expect(tone("weightKg", 79, 80, null)).toBe("neutral")
    expect(tone("weightKg", 79, 80, undefined)).toBe("neutral")
  })

  it("is neutral for metrics a goal never targets", () => {
    expect(tone("sleepHours", 7, 6, goal())).toBe("neutral")
    expect(tone("disposition", 7, 6, goal())).toBe("neutral")
  })

  it("is neutral for a secondary metric without a target", () => {
    expect(tone("bodyFatPercentage", 19, 20, goal())).toBe("neutral")
  })

  it("is neutral for Estável and Sem comparação", () => {
    expect(tone("weightKg", 80, 80, goal())).toBe("neutral")
    expect(tone("weightKg", 80, null, goal())).toBe("neutral")
    expect(tone("weightKg", null, 80, goal())).toBe("neutral")
  })

  it("marks weight moving toward or away for Perder", () => {
    expect(tone("weightKg", 79, 80, goal())).toBe("toward")
    expect(tone("weightKg", 81, 80, goal())).toBe("away")
  })

  it("inverts the weight direction for Ganhar", () => {
    const gain = goal({ type: "gain", targetWeightKg: 85 })

    expect(tone("weightKg", 81, 80, gain)).toBe("toward")
    expect(tone("weightKg", 79, 80, gain)).toBe("away")
  })

  it("takes a secondary direction from its start and target", () => {
    const down = goal({
      startBodyFatPercentage: 25,
      targetBodyFatPercentage: 18,
    })
    const up = goal({
      startMusclePercentage: 38,
      targetMusclePercentage: 42,
    })

    expect(tone("bodyFatPercentage", 24, 25, down)).toBe("toward")
    expect(tone("bodyFatPercentage", 26, 25, down)).toBe("away")
    expect(tone("musclePercentage", 39, 38, up)).toBe("toward")
    expect(tone("musclePercentage", 37, 38, up)).toBe("away")
  })

  it("compares the distance to the target for Manter weight", () => {
    const maintain = goal({
      type: "maintain",
      targetWeightKg: 75,
      toleranceKg: 1,
    })

    expect(tone("weightKg", 76, 78, maintain)).toBe("toward")
    expect(tone("weightKg", 74.5, 75.5, maintain)).toBe("neutral")
    expect(tone("weightKg", 78, 76, maintain)).toBe("away")
    expect(tone("weightKg", 74, 76, maintain)).toBe("neutral")
    expect(tone("weightKg", 74, 77, maintain)).toBe("toward")
  })

  it("tones a Manter secondary by the side of its limit, whatever its start", () => {
    // Starts past the limit's side: a ceiling above the start, a floor below it
    const maintain = goal({
      type: "maintain",
      targetWeightKg: 75,
      targetWaistCm: 85,
      startWaistCm: 80,
      targetMusclePercentage: 42,
      startMusclePercentage: 42.76,
    })

    expect(tone("waistCm", 81, 80, maintain)).toBe("away")
    expect(tone("waistCm", 79, 80, maintain)).toBe("toward")
    expect(tone("musclePercentage", 42.5, 42.7, maintain)).toBe("away")
    expect(tone("musclePercentage", 42.9, 42.7, maintain)).toBe("toward")
  })
})

describe("getStatusTone", () => {
  it.each<[GoalStatusKind, string]>([
    ["ahead", "toward"],
    ["on_pace", "toward"],
    ["reached", "toward"],
    ["in_band", "toward"],
    ["behind", "away"],
    ["out_of_band", "away"],
    ["deadline_passed", "neutral"],
    ["distance_only", "neutral"],
  ])("maps %s to %s", (status, expected) => {
    expect(getStatusTone(status)).toBe(expected)
  })
})
